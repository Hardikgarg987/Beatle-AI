import asyncio
import json
import os
import unittest
from unittest.mock import patch

import httpx
import main
from pipeline.utils import api_clients as api

TOKEN = "test-" * 8


class BackendCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.dict(os.environ, {
            "BEATLE_PROXY_TOKEN": TOKEN, "BEATLE_PROVIDERS": "gemini,groq",
            "GEMINI_KEY_1": "fake", "GROQ_KEY_1": "fake", "BEATLE_PERSIST": "false"
        }))
        self.enterContext(patch.object(main, "supabase", None))
        self.enterContext(patch("pipeline.orchestrator.supabase", None))
        main.starts.clear()
        main.owners.clear()
        api.recent.clear()
        api.cooldown.clear()
        self.client = await self.enterAsyncContext(httpx.AsyncClient(
            transport=httpx.ASGITransport(app=main.app), base_url="http://mock",
            headers={"x-beatle-token": TOKEN}))

    async def asyncTearDown(self):
        for key in list(main.active_streams):
            main.discard(key)
        main.starts.clear()
        await asyncio.sleep(0)


class Limits(BackendCase):
    async def test_payload_and_access(self):
        for payload in ({"prompt": "  "}, {"prompt": "A"*2001},
                        {"prompt": "x", "agent_providers": {"judge": "unknown"}},
                        {"prompt": "x", "conversation_history": [{"role":"system","content":"abc"}]}):
            self.assertEqual((await self.client.post("/api/run", json=payload)).status_code, 422)
        response = await self.client.post("/api/run", content=b"x"*33000)
        self.assertEqual(response.status_code, 413)
        response = await self.client.post("/api/run", headers={"x-beatle-token": "bad"}, json={"prompt":"a"})
        self.assertEqual(response.status_code, 403)
        os.environ["BEATLE_PROVIDERS"] = ""
        self.assertEqual((await self.client.post("/api/run", json={"prompt":"x"})).status_code, 503)

    async def start(self):
        response = await self.client.post("/api/run", json={"prompt":"synthetic"})
        self.assertEqual(response.status_code, 200)
        return "/api/stream/" + response.json()["session_id"]

    async def test_cancel_ownership_concurrency_and_hourly_limit(self):
        async def wait(*args):
            await asyncio.sleep(60)
        with patch.object(main, "_run_pipeline_task", wait):
            a, b = await self.start(), await self.start()
            self.assertEqual((await self.client.post("/api/run", json={"prompt":"x"})).status_code, 429)
            self.assertEqual((await self.client.delete(a, headers={"x-beatle-visitor":"other"})).status_code, 404)
            self.assertEqual((await self.client.delete(a)).status_code, 200)
            self.assertEqual((await self.client.delete(b)).status_code, 200)
            await self.client.delete(await self.start())
            self.assertEqual((await self.client.post("/api/run", json={"prompt":"x"})).status_code, 429)
            self.assertFalse(main.active_streams)

    async def test_orphan_and_timeout(self):
        async def wait(*args):
            await asyncio.sleep(60)
        with patch.object(main, "_run_pipeline_task", wait), patch.object(main, "CONNECT_SECONDS", .05):
            await self.start()
            await asyncio.sleep(.1)
            self.assertFalse(main.active_streams)
            with patch.object(main, "RUN_SECONDS", .01):
                result = await self.client.get(await self.start())
                self.assertIn("pipeline_error", result.text)
                self.assertFalse(main.active_streams)

    async def test_real_orchestration_with_scripted_providers(self):
        responses = iter(["direct", "{}", "draft", "{}", "revised", '{"score":0.9,"passed":true}'])
        async def fake(provider, prompt):
            yield next(responses)
        with patch.object(api, "_stream", fake):
            events = await self.client.get(await self.start())
            self.assertIn("event: done", events.text)
            self.assertIn("revised", events.text)
            self.assertEqual(len(api.recent), 6)
            self.assertFalse(main.active_streams)

    async def test_fallback_only_before_first_chunk(self):
        async def fake(provider, prompt):
            if provider == "groq":
                if prompt == "partial":
                    yield "started"
                raise httpx.ReadTimeout("synthetic")
            yield "ok"
        with patch.object(api, "_stream", fake):
            self.assertEqual(await api.generate("proposer", "fails"), "ok")
            with self.assertRaises(RuntimeError):
                await api.generate("proposer", "partial")
            self.assertEqual([p for _, p in api.recent], ["groq","gemini","groq"])

    async def test_caps_and_disable(self):
        for _ in range(8):
            api.reserve("groq")
        with self.assertRaises(api.BudgetExceeded):
            api.reserve("groq")
        api.recent.extend([(api.monotonic()-90,"groq")]*52)
        with self.assertRaises(api.BudgetExceeded):
            api.reserve("gemini")
        self.assertNotIn("ollama", api.available())

    async def test_wire_formats(self):
        client = httpx.AsyncClient
        def serve(req):
            if req.url.host == "api.groq.com":
                return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"a"}}]}\n\ndata: [DONE]\n')
            if req.url.host == "ollama.com":
                return httpx.Response(200, text='{"response":"a","done":true}\n')
            return httpx.Response(200, text='data: {"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"a"}]}}]}\n')
        with patch.dict(os.environ, {"OLLAMA_KEY_1":"fake"}), patch.object(httpx, "AsyncClient",
                lambda **kw: client(transport=httpx.MockTransport(serve), **kw)):
            for provider in api.KEYS:
                self.assertEqual([t async for t in api._stream(provider, "x")], ["a"])

    async def test_private_check(self):
        responses = iter(["direct", "{}", "draft", "{}", "revised", '{"score":0.9,"passed":true}'])
        async def fake(provider, prompt):
            yield next(responses)
        with patch.object(api, "_stream", fake), patch.dict(os.environ, {"BEATLE_PROVIDERS": ""}):
            await main.private_check("sample")
            self.assertEqual(main.check_result["status"], "passed")
            self.assertEqual(main.check_result["providers"], ["gemini", "groq"])
            self.assertFalse(api.available())
            self.assertNotIn("revised", json.dumps(main.check_result))
