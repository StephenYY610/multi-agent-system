import { memo, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Element, ElementContent, Root } from "hast";

const reports = {
  planner: { name: "Planner", title: "Project plan" },
  engineer: { name: "Engineer", title: "Engineering guide" },
  safety: { name: "Safety", title: "Safety review" },
};

export type ReportId = keyof typeof reports;
export type Outputs = Partial<Record<ReportId, string>>;

function headingText(node: ElementContent): string {
  if (node.type === "text") return node.value;
  if (node.type !== "element") return "";
  if (node.tagName === "img") return String(node.properties.alt ?? "");
  return node.children.map(headingText).join("");
}

// Build the index from the same parsed Markdown that renders the article.
function prepareReport(id: ReportId) {
  return (root: Root) => {
    const blocks = root.children.filter((node): node is ElementContent => node.type !== "doctype");
    const headings = blocks.filter((node): node is Element => node.type === "element" && /^h[1-6]$/.test(node.tagName));
    const levels = headings.map((node) => Number(node.tagName[1]));
    const uniqueLevels = [...new Set(levels)].sort((a, b) => a - b);
    const highest = uniqueLevels[0];
    // A single document title can precede a full set of chapter headings.
    const chapterLevel = levels.filter((level) => level === highest).length === 1 && uniqueLevels.length > 1
      ? uniqueLevels[1]
      : highest;
    const links: Element[] = [];

    headings.forEach((heading, index) => {
      const level = levels[index];
      heading.tagName = `h${Math.min(6, 4 + uniqueLevels.indexOf(level))}`;
      if (level !== chapterLevel) return;
      const label = headingText(heading).trim();
      if (!label) return;
      const anchor = `report-${id}-section-${index + 1}`;
      heading.properties.id = anchor;
      links.push({
        type: "element", tagName: "a", properties: { href: `#${anchor}` },
        children: [{ type: "text", value: label }],
      });
    });

    root.children = [];
    if (links.length > 1) {
      root.children.push({ type: "element", tagName: "nav", properties: {}, children: links });
    }
    root.children.push({
      type: "element", tagName: "div", properties: { className: ["markdown", "report-copy"] }, children: blocks,
    });
  };
}

function Outline({ children }: { children?: ReactNode }) {
  return (
    <aside className="report-outline">
      <nav className="desktop-index" aria-label="In this report">
        <p className="index-label">In this report</p>
        {children}
      </nav>
      <details className="mobile-index">
        <summary>In this report</summary>
        <nav aria-label="In this report">{children}</nav>
      </details>
    </aside>
  );
}

export const ReportReader = memo(function ReportReader({ outputs, active, onSelect }: {
  outputs: Outputs;
  active: ReportId;
  onSelect: (id: ReportId) => void;
}) {
  const text = outputs[active];
  if (!text) return null;
  const available = (Object.keys(reports) as ReportId[]).filter((id) => outputs[id]);

  return (
    <section id="reports" className="reader" aria-labelledby="reports-heading">
      <div className="reader-head">
        <h2 id="reports-heading">Design reports</h2>
        <div className="report-switcher" role="group" aria-label="Choose a report">
          {available.map((id) => (
            <button key={id} type="button" aria-pressed={active === id} aria-controls="report-document" onClick={() => onSelect(id)}>
              {reports[id].name}
            </button>
          ))}
        </div>
      </div>
      <article key={active} id="report-document" className="report-document" aria-labelledby="report-title">
        <h3 id="report-title">{reports[active].title}</h3>
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[prepareReport, active]]} components={{ nav: Outline }}>
          {text}
        </ReactMarkdown>
      </article>
      {available.length > 1 && <a className="return-link" href="#reports">Choose another report</a>}
    </section>
  );
});
