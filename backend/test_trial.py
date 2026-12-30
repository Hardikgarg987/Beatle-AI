"""Offline trial tests. No real database or model credentials."""
import asyncio
import hashlib
import os
import unittest
from unittest.mock import patch, AsyncMock

import httpx
import test_limits
from db import trial
from pipeline.utils import api_clients as api

CODE = "synthetic-invite" * 3


class Trial(test_limits.BackendCase):
    async def asyncSetUp(self):
        await super().asyncSetUp()
        self.enterContext(patch.dict(os.environ, {
            "BEATLE_TRIAL": "true", "BEATLE_INVITE_HASHES": hashlib.sha256(CODE.encode()).hexdigest(),
            "BEATLE_QUOTA_URL": "https://test.supabase.co", "BEATLE_QUOTA_KEY": "sb_secret_mock"
        }))
        self.client.headers["x-beatle-invite"] = CODE
        self.reply = 0
        self.rpc = []

        def serve(request):
            self.rpc.append(request)
            return httpx.Response(200, json=self.reply)

        client = httpx.AsyncClient
        self.enterContext(patch.object(httpx, "AsyncClient",
            lambda **kw: client(transport=httpx.MockTransport(serve), **kw)))

    async def test_admission(self):
        async def run(**kw):
            return await self.client.post("/api/run", json={"prompt": "synthetic question"}, **kw)
        self.assertEqual((await run(headers={"x-beatle-invite": "x"*40})).status_code, 403)
        for extra in [{"prompt": "x"*301}, {"conversation_history":[{"role":"user","content":"x"}]}]:
            result = await self.client.post("/api/run", json={"prompt":"ok", **extra})
            self.assertEqual(result.status_code, 422)
        self.assertFalse(self.rpc)
        for reply, status in [(False,503), ("0",503), (-1,403), (123,429)]:
            self.reply = reply
            result = await run()
            self.assertEqual(result.status_code, status)
            self.assertNotIn(b"synthetic", self.rpc[-1].content)
        self.assertEqual(result.headers["retry-after"], "123")
        with patch.dict(os.environ, {"BEATLE_QUOTA_KEY": ""}):
            self.assertEqual((await run()).status_code, 503)
        with patch.object(httpx,"AsyncClient",side_effect=httpx.ConnectError("offline")):
            self.assertEqual((await run()).status_code, 503)
        self.assertFalse(api.recent)

    async def test_trial_pipeline(self):
        responses = iter(["direct", "{}", "draft", "{}", "revision", '{"score":0.4,"passed":false}'])
        async def fake(provider, prompt):
            self.assertEqual(provider, "groq")
            self.assertLessEqual(api.budget.get().output, 640)
            yield next(responses)
        with patch.object(api, "_stream", fake):
            start = await self.client.post("/api/run", json={"prompt":"trial", "agent_providers":{"critic":"gemini"}})
            self.assertEqual(start.status_code, 200)
            busy = await self.client.post("/api/run", json={"prompt":"trial"})
            self.assertEqual(busy.status_code,429)
            self.assertEqual(len(self.rpc),1)
            result = await self.client.get("/api/stream/"+start.json()["session_id"])
            self.assertIn("event: done",result.text)
            self.assertEqual(len(api.recent),6)
            self.assertFalse(trial.active.get())

    async def test_pacing(self):
        b = api.TrialBudget()
        with patch.object(api, "monotonic", side_effect=[1,2,63]), patch.object(asyncio,"sleep",new_callable=AsyncMock) as wait:
            await b.schedule("a"*4000,"proposer")
            await b.schedule("b"*3000,"critic")
            wait.assert_awaited_once_with(60)
        b.reconcile(321)
        self.assertEqual(b.entries[-1][1],321)
        with self.assertRaises(api.BudgetExceeded):
            await b.schedule("z"*8000,"judge")
        b.entries = [(0,500)]*6
        with self.assertRaises(api.BudgetExceeded):
            await b.schedule("x","judge")
        b.entries = [(0,7000)]*3
        with self.assertRaises(api.BudgetExceeded):
            await b.schedule("x","judge")
