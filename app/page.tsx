"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ReportReader, type Outputs, type ReportId } from "./report-reader";
import { ASTRA_MODELS, DEFAULT_MODEL, isAstraModel } from "./models";

type Stage = "facilitator" | ReportId;

type Msg = {
  role: "student" | "facilitator";
  content: string;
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
  const [activeReport, setActiveReport] = useState<ReportId>("planner");
  const [error, setError] = useState("");

  const [studentMsg, setStudentMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const stageIndex = stages.findIndex((item) => item.id === stage);

  function resetAll() {
    setStage("facilitator");
    setMessages([]);
    setOutputs({});
    setActiveReport("planner");
    setError("");
    setStudentMsg("");
  }

  async function callStage(targetStage: Stage, nextMessages?: Msg[]) {
    setLoading(true);

    setError("");
    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: targetStage, title, brief, model, temperature, messages: nextMessages ?? messages, outputs }),
      });
      const data = (await response.json()) as ApiResponse;
      if (!response.ok || data.error) throw new Error(data.error || "The request failed. Please try again.");

      if (targetStage === "facilitator") {
        const reply = data.facilitatorReply;
        if (reply) setMessages((prev) => [...prev, { role: "facilitator", content: reply }]);
      } else {
        const report = data[targetStage];
        if (!report?.trim()) throw new Error("The report was empty. Please try again.");
        setOutputs((prev) => ({ ...prev, [targetStage]: report }));
        setActiveReport(targetStage);
        setStage(targetStage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request failed. Please try again.");
    } finally {
      setLoading(false);
    }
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

  const nextStage = stages[stageIndex + 1];

  return (
    <main id="top" className="studio">
      <header className="masthead">
        <a className="brand" href="#top"><Mark />Multi-Agent Engineering</a>
        <nav aria-label="Workspace navigation">
          <a href="#project">Project</a>
          <a href="#conversation">Conversation</a>
          {Object.values(outputs).some(Boolean) && <a href="#reports">Reports</a>}
        </nav>
      </header>

      <section className="hero" aria-labelledby="studio-title">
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
        <section className="settings" id="project" aria-labelledby="project-heading">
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

        <section className="conversation" id="conversation" aria-labelledby="conversation-heading">
          <div className="conversation-head">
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
                <h3>Start with your idea.</h3>
                <p>Describe a problem in your home or ask the facilitator a design question.</p>
              </div>
            )}
          </div>
          <div className="composer">
            <textarea aria-label="Message to facilitator" placeholder="Message the facilitator…" rows={2} disabled={loading} value={studentMsg} onChange={(e) => setStudentMsg(e.target.value)} />
            <button className="send" onClick={sendAndGetFacilitatorReply} disabled={loading || !model || !studentMsg.trim()}>Send</button>
          </div>
          {error && <p className="request-error" role="alert">{error}</p>}
          <div className="actions">
            <button className="reset" onClick={resetAll} disabled={loading}>Reset</button>
            {outputs[activeReport] && <a className="read-link" href="#reports">Read report</a>}
            <button className="next" onClick={() => nextStage && callStage(nextStage.id)} disabled={loading || !model || !nextStage}>
              {loading ? "Working…" : nextStage ? `Next: ${nextStage.name}` : "Done"}
            </button>
          </div>
        </section>
      </div>

      <ReportReader outputs={outputs} active={activeReport} onSelect={setActiveReport} />
    </main>
  );
}
