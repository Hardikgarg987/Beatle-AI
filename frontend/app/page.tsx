"use client";

import { useEffect, useRef, useState } from "react";
import ThemeToggle from "./components/ThemeToggle";
import { agents, examples } from "./examples";
import Flight from "./Flight";
import Live from "./Live";
import { liveEnabled } from "./availability";
import "./demo.css";

const paths = {
  play: "M6 4l13 8-13 8Z",
  pause: "M8 5v14M16 5v14",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1 .7-2 1-2 2.8m0 3h.01",
  copy: "M9 9h12v12H9ZM5 15H3V3h12v2",
  check: "M4 12l5 5L20 6",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12M6 18 18 6",
  next: "m9 5 7 7-7 7",
  previous: "m15 5-7 7 7 7",
  live: "M9 8a6 6 0 0 0 0 8m6-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M12 12h.01",
  demo: "M3 4h18v13H3ZM8 21h8m-4-4v4m-2-13 4 2.5-4 2.5Z",
  chat: "M21 11a9 8 0 0 1-9 8q-2 0-4-.8L3 20l1.5-5A9 8 0 1 1 21 11ZM8 10h8m-8 4h5",
  star: "M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3ZM20 2v6m-3-3h6",
  Intent: "M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5m0 5 8-8m-3 0v3h3",
  Proposer: "m4 16 13-13 4 4L8 20l-5 1 1-5Zm10-10 4 4M13 21h8",
  Critic: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  Refiner:
    "M3 7h7m4 0h7M3 17h3m4 0h11M14 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  Judge: "M12 3v18m-5 0h10M3 6h18M6 6l-4 9q4 4 8 0L6 6Zm12 0-4 9q4 4 8 0l-4-9Z",
};
function Icon({
  name,
  size = 18,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function Answer({
  paragraphs,
  refined = false,
}: {
  paragraphs: string[];
  refined?: boolean;
}) {
  const [notice, setNotice] = useState("");
  const label = refined ? "Refined answer" : "Direct answer";
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 2200);
    return () => clearTimeout(id);
  }, [notice]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        paragraphs.join("\n\n").replaceAll("**", ""),
      );
      setNotice("Copied");
    } catch {
      setNotice("Select text to copy");
    }
  }
  return (
    <article className={refined ? "answer improved" : "answer"}>
      <div className="answerHead">
        <Icon name={refined ? "star" : "chat"} size={22} />
        <h2>{label}</h2>
        <button
          className="copy"
          onClick={copy}
          aria-label={"Copy " + label.toLowerCase()}
          title="Copy answer"
        >
          <span role="status">{notice}</span>
          <Icon name={notice === "Copied" ? "check" : "copy"} size={17} />
        </button>
      </div>
      <div className="prose">
        {paragraphs.map((p, i) => (
          <p key={i}>
            {p
              .split("**")
              .map((bit, j) => (j % 2 ? <strong key={j}>{bit}</strong> : bit))}
          </p>
        ))}
      </div>
    </article>
  );
}

type Panel = "help" | "score" | "live" | "examples";
export default function Home() {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState<Panel>("help");
  const dialog = useRef<HTMLDialogElement>(null);
  const [live, setLive] = useState(false);
  const example = examples[index];
  const score = example.scores.reduce((a, b) => a + b, 0);
  const titles = {
    help: "How Beatle works",
    score: "How the example is scored",
    live: "Live mode is paused",
    examples: "Choose an example",
  };

  useEffect(() => {
    if (!playing || step === null) return;
    const timer = setTimeout(() => {
      if (step === agents.length - 1) setPlaying(false);
      else setStep(step + 1);
    }, 8000);
    return () => clearTimeout(timer);
  }, [playing, step]);

  function show(next: Panel) {
    setPlaying(false);
    setPanel(next);
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  function select(i: number) {
    setIndex((i + examples.length) % examples.length);
    setStep(null);
    setPlaying(false);
    dialog.current?.close();
  }
  function toggleReplay() {
    if (!playing && (step === null || step === 4)) setStep(0);
    setPlaying(!playing);
  }
  if (live && liveEnabled) return <Live onDemo={() => setLive(false)} />;

  return (
    <main className="lab">
      <header className="top">
        <div className="shell topIn">
          <div className="wordmark">
            <svg
              aria-hidden="true"
              width="33"
              height="33"
              viewBox="0 0 48 48"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path d="m19 14-6-8m16 8 6-8M11 21l-5-3m31 3 5-3M11 29l-5 4m31-4 5 4" />
              <circle cx="24" cy="15" r="7" />
              <ellipse cx="24" cy="28" rx="13" ry="14" />
              <path d="M11 22h26M24 23v20" stroke="var(--surface)" />
            </svg>
            Beatle<span>AI debate engine</span>
          </div>
          <nav aria-label="Mode">
            <button aria-pressed="true" onClick={() => show("examples")}>
              <Icon name="demo" />
              Demo
            </button>
            <button
              aria-pressed="false"
              onClick={() => (liveEnabled ? setLive(true) : show("live"))}
            >
              <Icon name="live" />
              Live
            </button>
          </nav>
          <div className="utility">
            <button
              className="help"
              onClick={() => show("help")}
              aria-label="How it works"
            >
              <Icon name="help" />
              <span>How it works</span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="shell content">
        <section className="question" aria-label="Example prompt">
          <Flight />
          <div className="exampleRow">
            <button onClick={() => show("examples")} className="choose">
              {example.topic}
              <Icon name="down" size={15} />
            </button>
            <span>
              Example {index + 1} of {examples.length}
            </span>
          </div>
          <h1 aria-live="polite">{example.prompt}</h1>
          <div className="actions">
            <button className="primary" onClick={toggleReplay}>
              <Icon name={playing ? "pause" : "play"} size={16} />
              {playing
                ? "Pause replay"
                : step !== null && step < 4
                  ? "Resume replay"
                  : "Replay debate"}
            </button>
            <button
              className="circle"
              aria-label="Previous example"
              title="Previous example"
              onClick={() => select(index - 1)}
            >
              <Icon name="previous" />
            </button>
            <button
              className="circle"
              aria-label="Next example"
              title="Next example"
              onClick={() => select(index + 1)}
            >
              <Icon name="next" />
            </button>
          </div>
        </section>
        <section className="journey" aria-label="Debate stages">
          <div className="sectionTitle">
            <h2>Inside the debate</h2>
            <span>
              {step === null
                ? "Select an agent to explore"
                : `Step ${step + 1} of 5`}
            </span>
          </div>
          <div className="steps">
            {agents.map((name, i) => (
              <button
                key={name}
                aria-expanded={step === i}
                aria-controls="agent-note"
                onClick={() => {
                  setPlaying(false);
                  setStep(step === i ? null : i);
                }}
              >
                <span className="agentIcon">
                  <Icon name={name} size={20} />
                </span>
                {name}
              </button>
            ))}
          </div>
          <div id="agent-note" hidden={step === null} aria-live="polite">
            {step !== null && (
              <div className="note">
                <div className="noteText">
                  <b>{agents[step]}</b> ·{" "}
                  {
                    [
                      "Understand the question",
                      "Draft an answer",
                      "Find a gap",
                      "Make the edit",
                      "Review the result",
                    ][step]
                  }
                  <p>{example.notes[step]}</p>
                  <div className="readSteps">
                    <button
                      onClick={() => {
                        setPlaying(false);
                        setStep((step + 4) % 5);
                      }}
                    >
                      <Icon name="previous" size={14} />
                      Previous
                    </button>
                    <button
                      onClick={() => {
                        setPlaying(false);
                        setStep((step + 1) % 5);
                      }}
                    >
                      {step === 4 ? "First step" : "Next step"}
                      <Icon name="next" size={14} />
                    </button>
                  </div>
                </div>
                <button
                  aria-label="Close agent details"
                  onClick={() => {
                    setStep(null);
                    setPlaying(false);
                  }}
                >
                  <Icon name="close" />
                </button>
              </div>
            )}
          </div>
        </section>
        <section
          aria-label="Answer comparison"
          className="comparison"
          key={index}
        >
          <Answer paragraphs={example.direct} />
          <Answer paragraphs={example.refined} refined />
        </section>
        <aside className="change">
          <div>
            <b>What changed?</b>
            <p>{example.change}</p>
          </div>
          <button onClick={() => show("score")}>
            Sample score <strong>{score}/15</strong>
            <Icon name="help" size={16} />
          </button>
        </aside>
        <footer>Illustrative demo · No live AI calls</footer>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="modal-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="modal">
          <div className="sectionTitle">
            <h2 id="modal-title">{titles[panel]}</h2>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          {panel === "examples" &&
            examples.map((item, i) => (
              <button
                className="option"
                key={item.topic}
                onClick={() => select(i)}
              >
                <span>
                  <b>{item.topic}</b>
                  {item.prompt}
                </span>
                <Icon name={i === index ? "check" : "next"} />
              </button>
            ))}
          {panel === "help" && (
            <>
              <p>
                Beatle compares an immediate response with one that five AI
                agents work on together.
              </p>
              <p>
                In this demo, choose a question and replay the debate, or select
                an agent to see its role. The answers, notes and scores are
                written examples. No prompt leaves your browser.
              </p>
              <p>
                In live mode, configured AI services process your prompt. A
                judge rates the revision, but a high score can still miss
                mistakes.
              </p>
            </>
          )}
          {panel === "score" && (
            <>
              <p>
                This example uses three equally weighted criteria. Each gets up
                to five points.
              </p>
              {["Clarity", "Relevance", "Completeness"].map((c, i) => (
                <div className="rubric" key={c}>
                  {c}
                  <strong>{example.scores[i]} / 5</strong>
                </div>
              ))}
              <p>{example.notes[4]}</p>
              <small>
                Illustrative rubric only. Live judges use a separate score.
              </small>
            </>
          )}
          {panel === "live" && (
            <>
              <p>
                Custom prompts are paused while we prepare live access. You can
                still explore every example and replay each step without an API
                key.
              </p>
              <button className="primary" onClick={() => show("examples")}>
                Explore examples <Icon name="next" size={16} />
              </button>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
