# Beatle frontend

Use Node.js 22. Run these commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install locked dependencies |
| `npm run dev` | Start the local development server |
| `npm run lint -- --max-warnings=0` | Run the same lint check as CI |
| `npm run build` | Build for production |
| `npm start` | Serve the production build on port 3000 |

Open [localhost:3000](http://localhost:3000). Edit [examples.ts](app/examples.ts) to change the sample answers, role notes and scores. Keep each example’s notes in the order defined by the agents array.

## Browser checks

Start the production build with `NEXT_PUBLIC_BEATLE_LIVE` unset. In another terminal, use a Python 3.11 virtual environment from this directory.

```sh
python -m pip install playwright==1.61.0
python -m playwright install chromium --only-shell
python tests/demo.py
```

The test checks navigation, replay, theme persistence, mobile widths and demo isolation. The [release workflow](../.github/workflows/release.yml) also checks that production routes reject live requests.

## Live mode

Development enables the [proxy](app/api/proxy.ts) for a [local backend](../docs/local-backend.md). Production requires an explicit build-time opt-in through [availability.ts](app/availability.ts). Keep the public demo on the default settings.

Use server-only variables `BEATLE_BACKEND_URL` and `BEATLE_PROXY_TOKEN` for a hosted backend. Never put secrets in public variables or commit environment files.
