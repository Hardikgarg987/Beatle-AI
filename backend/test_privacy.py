import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

from fastapi import HTTPException

from db.supabase_client import make_client
import main
from pipeline import orchestrator as pipeline
from pipeline.models import CritiqueModel, IntentModel, JudgeModel
from pipeline.utils import api_clients


async def direct(*args, **kwargs):
    yield "direct result"


class PrivacyTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        main.starts.clear()
        self.enterContext(patch.object(api_clients, "available", return_value=("groq",)))
        for module, response in (
            (pipeline.intent_extractor, IntentModel()),
            (pipeline.proposer, "draft"),
            (pipeline.critic, CritiqueModel()),
            (pipeline.refiner, "revised"),
            (pipeline.judge, JudgeModel(score=0.95, passed=True)),
        ):
            self.enterContext(patch.object(module, "run", AsyncMock(return_value=response)))
        self.enterContext(patch.object(api_clients, "generate_stream", direct))
        self.enterContext(patch.dict(os.environ, {"BEATLE_HISTORY_TOKEN": ""}))

    async def run_sample(self, db):
        with patch.object(main, "supabase", db), patch.object(pipeline, "supabase", db):
            result = await main.api_run(main.RunRequest(prompt="synthetic"), "test")
            stream = await main.api_stream(result.session_id, "test")
            events = [event async for event in stream.body_iterator]
            self.assertIn("direct_done", [e["event"] for e in events])
            self.assertEqual(events[-1]["event"], "done")
            self.assertIn("revised", events[-1]["data"])
            self.assertNotIn(result.session_id, main.active_streams)
            return result.session_id

    async def test_default_run_does_not_log(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertIsNone(make_client())
        before = set(Path("pipeline_logs").glob("*"))
        await self.run_sample(None)
        self.assertEqual(before, set(Path("pipeline_logs").glob("*")))

    async def test_optional_round_storage(self):
        db = Mock()
        key = await self.run_sample(db)
        rows = [call.args[0] for call in db.table.return_value.insert.call_args_list]
        self.assertEqual(rows[0]["id"], key)
        self.assertEqual(rows[1]["session_id"], key)

    async def test_history_requires_storage_and_operator_token(self):
        db = Mock()
        with patch.object(main, "supabase", db):
            with self.assertRaises(HTTPException) as err:
                await main.api_history("")
            self.assertEqual(err.exception.status_code, 404)
            os.environ["BEATLE_HISTORY_TOKEN"] = "T" * 32
            with self.assertRaises(HTTPException) as err:
                await main.api_history("Bearer wrong")
            self.assertEqual(err.exception.status_code, 403)
            db.table.assert_not_called()
            await main.api_history("Bearer " + "T" * 32)
            db.table.assert_called_once_with("sessions")

    async def test_no_false_feedback_success(self):
        key = str(main.uuid.uuid4())
        main.owners[key] = ("test", main.monotonic()+60)
        for db in (None, Mock()):
            if db is not None:
                db.table.side_effect = RuntimeError("private detail")
            with patch.object(main, "supabase", db), self.assertRaises(HTTPException) as err:
                await main.api_feedback(main.FeedbackRequest(session_id=key, panel="direct", rating="up"), "test")
            self.assertEqual(err.exception.status_code, 503)
            self.assertNotIn("private detail", err.exception.detail)
