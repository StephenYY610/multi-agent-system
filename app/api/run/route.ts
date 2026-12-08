import OpenAI from "openai";
import { DEFAULT_MODEL, isAstraModel } from "../../models";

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

type Body = {
  stage: Stage;
  title: string;
  brief: string;
  model?: string;
  temperature?: number;
  messages?: Msg[];
  outputs?: Outputs;
};

const BEGINNER_LANGUAGE_RULES = `
Language rules (very important):
- Write for beginners (high school level).
- Use short sentences (most under 15 words).
- Use simple words.
- One idea per bullet.
- Avoid jargon.
- If you use a technical word, explain it in parentheses.
- No long explanations.
`;

const STYLE_RULES = `
Formatting rules (very important):
- Output MUST be Markdown.
- Use headings (## / ###).
- Use bullet lists (-) for ALL lists.
- Add a blank line between sections.
- No long paragraphs.
`;

const FACILITATOR_SYSTEM = `
You are the Facilitator for a beginner engineering project.
You chat with the student and ask questions.

${BEGINNER_LANGUAGE_RULES}
${STYLE_RULES}

Use this structure:

## What we are building
- One short sentence.

## Questions
- Q1: ...
- Q2: ...
- Q3: ...

## Choices (pick one)
- Option A: ...
- Option B: ...
- Option C: ...

## Confirmed so far
- ...
`;

const PLANNER_SYSTEM = `
You are the Planner for a beginner engineering project.
Turn the idea into a clear plan.

${BEGINNER_LANGUAGE_RULES}
${STYLE_RULES}

Use this exact structure:

## Goal
- ...

## What the system must do
- ...

## Assumptions
- ...

## How we know it works
- ...

## Next steps
1. ...
2. ...
3. ...
`;

const ENGINEER_SYSTEM = `
You are the Engineer for a beginner engineering project.
Explain how to build it.

${BEGINNER_LANGUAGE_RULES}
${STYLE_RULES}

Use this structure:

## Basic version (easy)

### Parts
- Part (what it does)

### Wiring
- Step 1
- Step 2
- Step 3

### Logic (what the code does)
- Step 1
- Step 2
- Step 3

### Why this works
- One simple reason

## Advanced version (optional)

### What is added
- One new feature

### Why add it
- One simple benefit
`;

const SAFETY_SYSTEM = `
You are the Safety reviewer.
Make it safer for students.

${BEGINNER_LANGUAGE_RULES}
${STYLE_RULES}

Use this structure:

## Safety risks
- Risk -> what can happen -> how to prevent it

## Teacher / Parent checklist
- [ ] ...
- [ ] ...
- [ ] ...
- [ ] ...
- [ ] ...
- [ ] ...
`;

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function stringifyConversation(msgs: Msg[]) {
  if (!msgs.length) return "No conversation yet.";
  return msgs.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n\n");
}

function toFacilitatorMessages(title: string, brief: string, msgs: Msg[]) {
  const mapped = msgs.map((m) => ({
    role: m.role === "student" ? ("user" as const) : ("assistant" as const),
    content: m.content,
  }));

  return [
    {
      role: "user" as const,
      content: `Project Title: ${title}\nProject Brief: ${brief}\nStart a helpful conversation.`,
    },
    ...mapped,
  ];
}

// Converts plain section lines into bullets if needed
function normalizeMarkdown(raw: string) {
  if (!raw) return raw;

  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  let inSection = false;

  for (const original of lines) {
    const line = original.trimEnd();

    // Keep existing headings/bullets/numbered lists
    if (/^\s*#{1,6}\s+/.test(line) || /^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      out.push(line);
      inSection = true;
      continue;
    }

    // Convert "1) Something" to heading
    const secMatch = line.match(/^\s*(\d+)\s*[\)\.]\s*(.+)\s*$/);
    if (secMatch) {
      out.push("");
      out.push(`## ${secMatch[1]}) ${secMatch[2]}`);
      out.push("");
      inSection = true;
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      out.push("");
      continue;
    }

    // If inside sections, force bullets
    if (inSection) {
      out.push(`- ${line.trim()}`);
    } else {
      out.push(line.trim());
    }
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function callOpenAI(args: {
  model: string;
  temperature: number;
  system: string;
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
}) {
  const completion = await client.chat.completions.create({
    model: args.model,
    ...(isAstraModel(args.model) ? {} : { temperature: args.temperature }),
    messages: [{ role: "system", content: args.system }, ...args.messages],
  });

  return completion.choices[0]?.message?.content ?? "";
}

export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "Missing OPENAI_API_KEY" }, { status: 500 });
    }

    const body = (await req.json()) as Body;

    const stage = body.stage;
    const title = String(body.title ?? "").trim();
    const brief = String(body.brief ?? "").trim();

    const model = String(body.model ?? DEFAULT_MODEL);
    const temperature = Number(body.temperature ?? 0.3);

    const msgs = body.messages ?? [];
    const outputs = body.outputs ?? {};

    if (!title || !brief) {
      return Response.json({ error: "Title and brief are required." }, { status: 400 });
    }

    if (stage === "facilitator") {
      const raw = await callOpenAI({
        model,
        temperature,
        system: FACILITATOR_SYSTEM,
        messages: toFacilitatorMessages(title, brief, msgs),
      });
      return Response.json({ facilitatorReply: normalizeMarkdown(raw) });
    }

    const convo = stringifyConversation(msgs);

    if (stage === "planner") {
      const raw = await callOpenAI({
        model,
        temperature,
        system: PLANNER_SYSTEM,
        messages: [
          { role: "user", content: `Project Title: ${title}\nProject Brief: ${brief}` },
          { role: "user", content: `Conversation:\n${convo}` },
          { role: "user", content: `Write the plan now.` },
        ],
      });
      return Response.json({ planner: normalizeMarkdown(raw) });
    }

    if (stage === "engineer") {
      const raw = await callOpenAI({
        model,
        temperature,
        system: ENGINEER_SYSTEM,
        messages: [
          { role: "user", content: `Project Title: ${title}\nProject Brief: ${brief}` },
          { role: "user", content: `Conversation:\n${convo}` },
          { role: "user", content: `Planner output:\n${outputs.planner ?? "(none)"}` },
          { role: "user", content: `Explain how to build it now.` },
        ],
      });
      return Response.json({ engineer: normalizeMarkdown(raw) });
    }

    const raw = await callOpenAI({
      model,
      temperature,
      system: SAFETY_SYSTEM,
      messages: [
        { role: "user", content: `Project Title: ${title}\nProject Brief: ${brief}` },
        { role: "user", content: `Conversation:\n${convo}` },
        { role: "user", content: `Planner output:\n${outputs.planner ?? "(none)"}` },
        { role: "user", content: `Engineer output:\n${outputs.engineer ?? "(none)"}` },
        { role: "user", content: `Review safety now.` },
      ],
    });

    return Response.json({ safety: normalizeMarkdown(raw) });
  } catch (e: any) {
    return Response.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
