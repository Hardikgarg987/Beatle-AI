# Beatle

Compare a direct AI answer with a revision produced by five agent roles. Follow the critique, inspect the edits and decide which answer you prefer.

**[Try the interactive demo](https://beatle.vercel.app)** · [Run locally](#run-the-demo-locally) · [Architecture](#how-it-works) · [MIT license](LICENSE)

![Beatle in light mode comparing two explanations of blue skies and red sunsets](docs/comparison.png)

## Try a debate

Choose **Programming** and select **Critic**. The first answer recommends a Python set for fast lookups. The critic asks what happens if the application also needs an ordered history. Select **Next step** to see why the revision recommends using both a set and a list.

The [three built-in examples](frontend/app/examples.ts) cover science, programming and writing. You can replay each debate, select individual roles and inspect the sample score. The examples and scores are illustrative. The hosted demo works without an account or API key and makes no model calls. Live submissions are paused.

<details>
<summary>See the Python critique in dark mode</summary>

![The Critic identifies a missing requirement in the Python example. The revised answer uses a list for history and a set for membership.](docs/critique.png)

</details>

## Run the demo locally

Use Node.js 22 and npm. The frontend runs independently of the Python service.

```sh
git clone https://github.com/Hardikgarg987/Beatle-AI.git
cd Beatle-AI/frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and stay in **Demo**. For the production experience with live requests disabled, stop the dev server, run `npm run build` and then `npm start`.

## How it works

```mermaid
flowchart TD
    UI[Next.js interface] -->|Demo| Examples[Bundled examples and scores]
    UI -->|Optional live mode| Proxy[Next.js server routes]
    Proxy --> API[FastAPI session]
    API --> Direct[Direct answer]
    Direct --> Intent[Intent · define criteria]
    Intent --> Proposer[Proposer · write a fresh draft]
    Proposer --> Critic[Critic · identify gaps]
    Critic --> Refiner[Refiner · revise]
    Refiner --> Judge[Judge · evaluate]
    Judge -->|Another round| Critic
    Judge -->|Finish| Result[Refined answer and score]
```

In live mode the [API](backend/main.py) streams a direct response first. The [debate pipeline](backend/pipeline/orchestrator.py) then starts a separate draft from the same prompt and conversation context. The browser receives progress and answer chunks through server-sent events.

The [default configuration](backend/config.py) allows up to two critique rounds. The judge can stop the loop early when the answer passes. Its score reflects the model’s assessment against the rubric. Check factual claims independently.

## Development

| Task | Guide |
| --- | --- |
| Change examples, run browser tests or build the frontend | [Frontend guide](frontend/README.md) |
| Run FastAPI and configure optional providers | [Local backend setup](docs/local-backend.md) |
| Review quotas, storage and operator access | [Backend safeguards](backend/README.md) |
| Check dependencies, containers and deployments | [Release checks](docs/release-checks.md) |

Vercel hosts the demo. This repository contains the source and runs [release checks](https://github.com/Hardikgarg987/Beatle-AI/actions/workflows/release.yml). The [demo monitor](.github/workflows/monitor.yml) checks the public site daily. Production deployments and private backend checks run separately.
