"use client";

import { useMemo, useState } from "react";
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

function MarkdownBlock({ text }: { text: string }) {
  return (
    <div
      className={[
        "mt-3 text-zinc-800 dark:text-zinc-200",
        "leading-7",
        // Force bullets to show
        "[&>ul]:list-disc [&>ul]:pl-6 [&>ul]:my-4",
        "[&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:my-4",
        "[&>ul>li]:my-2 [&>ol>li]:my-2",
        // Spacing for text and headings
        "[&>p]:my-3",
        "[&>h2]:mt-6 [&>h2]:mb-2 [&>h2]:text-xl [&>h2]:font-extrabold",
        "[&>h3]:mt-5 [&>h3]:mb-2 [&>h3]:text-lg [&>h3]:font-bold",
        // Code block readability
        "[&>pre]:my-4 [&>pre]:rounded-xl [&>pre]:p-4 [&>pre]:overflow-auto",
        "[&>pre]:bg-zinc-950 [&>pre]:text-zinc-100",
        "[&>code]:px-1 [&>code]:py-0.5 [&>code]:rounded-md",
        "[&>code]:bg-zinc-100 [&>code]:text-zinc-900",
        "dark:[&>code]:bg-white/10 dark:[&>code]:text-zinc-50",
        // Strong text
        "[&_strong]:font-extrabold",
      ].join(" ")}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}

function Card({ title, text }: { title: string; text?: string }) {
  if (!text) return null;
  return (
    <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm dark:border-white/15 dark:bg-black">
      <h2 className="text-lg font-extrabold text-black dark:text-zinc-50">{title}</h2>
      <MarkdownBlock text={text} />
    </section>
  );
}

export default function Home() {
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState(
    "Type here"
  );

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

  const stageTitle = useMemo(() => {
    if (stage === "facilitator") return "🗣️ Facilitator (Live Chat)";
    if (stage === "planner") return "🧭 Planner";
    if (stage === "engineer") return "🔧 Engineer";
    return "⚠️ Safety";
  }, [stage]);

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

  return (
    <div className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <main className="mx-auto w-full max-w-4xl px-5 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-black dark:text-zinc-50">
            Multi-Agent Engineering for Smart Home Designs
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Chat with the Facilitator in real time. Then generate Planner / Engineer / Safety.
          </p>
        </div>

        <div className="mt-8 grid gap-4 rounded-2xl border border-black/10 bg-white p-5 shadow-sm dark:border-white/15 dark:bg-black">
          <div className="grid gap-2">
            <label className="text-sm font-extrabold text-black dark:text-zinc-50">Project Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-black outline-none focus:ring-2 focus:ring-black/10 dark:border-white/15 dark:text-zinc-50 dark:focus:ring-white/10"
            />
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-extrabold text-black dark:text-zinc-50">Project Brief</label>
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              rows={5}
              className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-black outline-none focus:ring-2 focus:ring-black/10 dark:border-white/15 dark:text-zinc-50 dark:focus:ring-white/10"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <label htmlFor="model" className="text-sm font-extrabold text-black dark:text-zinc-50">Model</label>
              <select
                id="model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="rounded-xl border border-black/10 bg-white px-3 py-2 text-black dark:border-white/15 dark:bg-black dark:text-zinc-50"
              >
                <option value={DEFAULT_MODEL}>GPT-5.1</option>
                {ASTRA_MODELS.map(({ id, label }) => (
                  <option key={id} value={id}>{label}</option>
                ))}
                <option value="custom">Custom model…</option>
              </select>
              {selectedModel === "custom" && (
                <input
                  aria-label="Custom model ID"
                  placeholder="Enter model ID"
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-black dark:border-white/15 dark:text-zinc-50"
                />
              )}
            </div>

            <div className="grid gap-2">
              <label className="text-sm font-extrabold text-black dark:text-zinc-50">
                Temperature: {isAstra ? "Model default" : temperature}
              </label>
              <input
                disabled={isAstra}
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isAstra ? "Astra uses its default temperature." : "Lower = simpler"}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              onClick={resetAll}
              className="inline-flex h-11 items-center justify-center rounded-full border border-black/10 bg-transparent px-5 font-semibold text-black transition hover:bg-black/5 dark:border-white/15 dark:text-zinc-50 dark:hover:bg-white/10"
              disabled={loading}
            >
              Reset
            </button>

            <button
              onClick={goNext}
              className="inline-flex h-11 items-center justify-center rounded-full bg-black px-5 font-semibold text-white transition disabled:opacity-60 dark:bg-zinc-50 dark:text-black"
              disabled={loading || !model || stage === "safety"}
            >
              {stage === "facilitator"
                ? "Next: Planner"
                : stage === "planner"
                ? "Next: Engineer"
                : stage === "engineer"
                ? "Next: Safety"
                : "Done"}
            </button>
          </div>

          <div className="rounded-2xl border border-black/10 p-4 dark:border-white/15">
            <div className="text-sm font-extrabold text-black dark:text-zinc-50">{stageTitle}</div>

            <div className="mt-3 space-y-4">
              {messages.length ? (
                messages.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-black/10 bg-white p-4 dark:border-white/15 dark:bg-black"
                  >
                    <div className="text-xs font-extrabold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                      {m.role === "student" ? "Student" : "Facilitator"}
                    </div>
                    <MarkdownBlock text={m.content} />
                  </div>
                ))
              ) : (
                <div className="text-sm text-zinc-600 dark:text-zinc-300">
                  No messages yet. Type a question or answer to start.
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <textarea
                value={studentMsg}
                onChange={(e) => setStudentMsg(e.target.value)}
                placeholder="Type here… (Send = Facilitator replies instantly)"
                rows={2}
                className="flex-1 rounded-xl border border-black/10 bg-transparent px-3 py-2 text-black outline-none focus:ring-2 focus:ring-black/10 dark:border-white/15 dark:text-zinc-50 dark:focus:ring-white/10"
                disabled={loading}
              />
              <button
                onClick={sendAndGetFacilitatorReply}
                className="inline-flex h-11 items-center justify-center rounded-full bg-black px-5 font-semibold text-white transition disabled:opacity-60 dark:bg-zinc-50 dark:text-black"
                disabled={loading || !model}
              >
                {loading ? "..." : "Send"}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4">
          <Card title="🧭 Planner" text={outputs.planner} />
          <Card title="🔧 Engineer" text={outputs.engineer} />
          <Card title="⚠️ Safety" text={outputs.safety} />
        </div>
      </main>
    </div>
  );
}
