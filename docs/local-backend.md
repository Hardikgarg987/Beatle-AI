# Local backend setup

The [interactive demo](../README.md#run-the-demo-locally) needs only the frontend. Use the backend to work on the debate pipeline or test the API.

## Start without cloud credentials

From the repository root, create a Python 3.11 virtual environment.

```sh
cd backend
python -m venv .venv
```

Activate it with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` in Bash. Then run the offline tests and start one local worker.

```sh
python -m pip install --require-hashes --only-binary=:all: -r requirements.txt
python -m unittest test_limits test_privacy
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open [the health endpoint](http://127.0.0.1:8000/health) and check for `"status":"ready"`. This confirms the API is running. It does not contact a model.

## Optional cloud inference

1. Copy [the environment template](../backend/.env.example) to `backend/.env`. Keep it local.
2. Verify model availability, quotas and billing in your own accounts. A single debate may send the prompt and conversation history to multiple providers. Use non-sensitive test data.
3. For the [default roles](../backend/config.py), set `BEATLE_PROVIDERS=gemini,groq` and supply `GEMINI_KEY_1` and `GROQ_KEY_1`. Gemini handles intent, critique and judging. Groq handles drafting and revision. The optional Ollama integration uses Ollama Cloud.
4. Leave `BEATLE_PERSIST=false`. Restart FastAPI, run `npm run dev` from `frontend/` in another terminal and choose **Live**. The development proxy defaults to the loopback address above.

Keep the backend bound to loopback. The local exception to token checks is intended for development on your own machine. Read the [hosted service safeguards](../backend/README.md) before changing access or storage settings.

See the [invite-only trial guide](live-trial.md) for the separate hosted limits and setup.
