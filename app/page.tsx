"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ASTRA_MODELS, DEFAULT_MODEL, isAstraModel } from "./models";

type Stage = "facilitator" | "planner" | "engineer" | "safety";

type Msg = {
  role: "student" | "facilitator";
  content: string;
};

type Outputs = {
  planner?: string;
  engineer?: string;
  safety?: string;
};

type ApiResponse = {
  facilitatorReply?: string;
  planner?: string;
  engineer?: string;
  safety?: string;
  error?: string;
};

const stages = [
  { id: "facilitator", name: "Facilitator" },
  { id: "planner", name: "Planner" },
  { id: "engineer", name: "Engineer" },
  { id: "safety", name: "Safety" },
] as const;

function MarkdownBlock({ text }: { text: string }) {
  return <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>;
}

function Mark() {
  return <span className="mark" aria-hidden="true"><i /><i /><i /></span>;
}

export default function Home() {
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");

  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [customModel, setCustomModel] = useState("");
  const model = selectedModel === "custom" ? customModel.trim() : selectedModel;
  const isAstra = isAstraModel(model);
  const [temperature, setTemperature] = useState(0.3);

  const [stage, setStage] = useState<Stage>("facilitator");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [outputs, setOutputs] = useState<Outputs>({});

  const [studentMsg, setStudentMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const stageIndex = stages.findIndex((item) => item.id === stage);

  function resetAll() {
    setStage("facilitator");
    setMessages([]);
    setOutputs({});
    setStudentMsg("");
  }

  async function callStage(targetStage: Stage, nextMessages?: Msg[]) {
    setLoading(true);

    const r = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stage: targetStage,
        title,
        brief,
        model,
        temperature,
        messages: nextMessages ?? messages,
        outputs,
      }),
    });

    const data = (await r.json()) as ApiResponse;
    setLoading(false);

    if (data.error) {
      alert(data.error);
      return;
    }

    if (targetStage === "facilitator" && data.facilitatorReply) {
      setMessages((prev) => [...prev, { role: "facilitator", content: data.facilitatorReply! }]);
      return;
    }

    if (targetStage === "planner") setOutputs((p) => ({ ...p, planner: data.planner ?? p.planner }));
    if (targetStage === "engineer") setOutputs((p) => ({ ...p, engineer: data.engineer ?? p.engineer }));
    if (targetStage === "safety") setOutputs((p) => ({ ...p, safety: data.safety ?? p.safety }));
  }

  async function sendAndGetFacilitatorReply() {
    const msg = studentMsg.trim();
    if (!msg || !model) return;

    const studentMessage: Msg = { role: "student", content: msg };
    const nextMessages = [...messages, studentMessage];

    setMessages(nextMessages);
    setStudentMsg("");

    await callStage("facilitator", nextMessages);
  }

  async function goNext() {
    const next: Stage =
      stage === "facilitator"
        ? "planner"
        : stage === "planner"
        ? "engineer"
        : stage === "engineer"
        ? "safety"
        : "safety";

    setStage(next);
    await callStage(next);
  }

  const nextStage = stages[stageIndex + 1];

  return (
    <main className="studio">
      <header className="masthead">
        <a className="brand" href="#top"><Mark />Multi-Agent Engineering</a>
        <nav aria-label="Workspace navigation">
          <a href="#project">Project</a>
          <a href="#conversation">Conversation</a>
          {Object.values(outputs).some(Boolean) && <a href="#reports">Reports</a>}
        </nav>
      </header>

      <section className="hero" id="top" aria-labelledby="studio-title">
        <div className="hero-copy">
          <h1 id="studio-title">Smart home<br /><em>design studio.</em></h1>
          <p>Develop your smart home concept with a facilitator, planner, engineer, and safety reviewer.</p>
        </div>
        <div className="drawing" aria-hidden="true" />
      </section>

      <ol className="workflow" aria-label="Design stages">
        {stages.map((item, i) => (
          <li key={item.id} aria-current={stage === item.id ? "step" : undefined} className={i < stageIndex ? "completed" : ""}>
            <span className="stage-dot" aria-hidden="true">{i < stageIndex ? "✓" : ""}</span>{item.name}
          </li>
        ))}
      </ol>

      <div className="workspace">
        <section className="panel settings" id="project" aria-labelledby="project-heading">
          <h2 id="project-heading">Project brief</h2>
          <div className="field">
            <label htmlFor="project-title">Project title</label>
            <input id="project-title" placeholder="Name your project" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="brief">Design brief</label>
            <textarea id="brief" placeholder="What should your device do, and who will use it?" rows={4} value={brief} onChange={(e) => setBrief(e.target.value)} />
          </div>
          <div className="model-settings">
            <div className="field">
              <label htmlFor="model">Model</label>
              <select id="model" value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}>
                <option value={DEFAULT_MODEL}>GPT-5.1</option>
                {ASTRA_MODELS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                <option value="custom">Custom model…</option>
              </select>
              {selectedModel === "custom" && <input aria-label="Custom model ID" placeholder="Enter model ID" value={customModel} onChange={(e) => setCustomModel(e.target.value)} />}
            </div>
            <div className="field">
              <label htmlFor="temperature">Temperature <output htmlFor="temperature">{isAstra ? "Default" : temperature.toFixed(1)}</output></label>
              <input id="temperature" type="range" min={0} max={1} step={0.1} disabled={isAstra} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} aria-describedby="temperature-hint" />
              <small id="temperature-hint">{isAstra ? "Astra uses its model default." : "Lower values give simpler responses."}</small>
            </div>
          </div>
        </section>

        <section className="panel conversation" id="conversation" aria-labelledby="conversation-heading">
          <div className="panel-head">
            <h2 id="conversation-heading">Conversation</h2>
            <span className="agent-name">Facilitator</span>
          </div>
          <div className="thread" role="log" aria-label="Conversation messages">
            {messages.length ? messages.map((m, i) => (
              <article key={i} className={`message ${m.role}`}>
                <h3>{m.role === "student" ? "Student" : "Facilitator"}</h3>
                <MarkdownBlock text={m.content} />
              </article>
            )) : (
              <div className="empty-chat">
                <span className="chat-glyph" aria-hidden="true">···</span>
                <h3>Start with your idea.</h3>
                <p>Describe a problem in your home or ask the facilitator a design question.</p>
              </div>
            )}
          </div>
          <div className="composer">
            <textarea aria-label="Message to facilitator" placeholder="Message the facilitator…" rows={2} disabled={loading} value={studentMsg} onChange={(e) => setStudentMsg(e.target.value)} />
            <button className="send" onClick={sendAndGetFacilitatorReply} disabled={loading || !model || !studentMsg.trim()}>Send</button>
          </div>
          <div className="actions">
            <button className="reset" onClick={resetAll} disabled={loading}>Reset</button>
            <button className="next" onClick={goNext} disabled={loading || !model || !nextStage}>
              {loading ? "Working…" : nextStage ? `Next: ${nextStage.name}` : "Done"}
            </button>
          </div>
        </section>
      </div>

      {Object.values(outputs).some(Boolean) && (
        <section id="reports" aria-label="Design reports">
          {stages.map(({ id, name }) => {
            const report = id === "facilitator" ? undefined : outputs[id];
            return report ? <article key={id} className="panel report"><h2>{name}</h2><MarkdownBlock text={report} /></article> : null;
          })}
        </section>
      )}
    </main>
  );
}
