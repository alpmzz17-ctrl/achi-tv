import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown renderer for admin-authored static pages: headings (##, ###), paragraphs,
 * bullet lists, **bold** and [links](https://…). Output is React elements only — no raw HTML.
 */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${keyBase}-b${i++}`}>{m[1]}</strong>);
    else {
      const href = m[3];
      const external = /^https?:/.test(href);
      out.push(
        <a key={`${keyBase}-a${i++}`} href={href} className="text-accent-300 underline underline-offset-2 hover:text-accent-400" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {m[2]}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const nodes: ReactNode[] = [];
  blocks.forEach((block, bi) => {
    const lines = block.split("\n");
    let para: string[] = [];
    let list: string[] = [];
    const flushPara = () => {
      if (para.length) nodes.push(<p key={`p${bi}-${nodes.length}`}>{inline(para.join(" "), `p${bi}-${nodes.length}`)}</p>);
      para = [];
    };
    const flushList = () => {
      if (list.length)
        nodes.push(
          <ul key={`u${bi}-${nodes.length}`}>
            {list.map((li, i) => (
              <li key={i}>{inline(li, `l${bi}-${i}`)}</li>
            ))}
          </ul>,
        );
      list = [];
    };
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (/^###\s+/.test(line)) {
        flushPara();
        flushList();
        nodes.push(<h3 key={`h3${bi}-${nodes.length}`} className="mt-6 font-display font-bold text-white">{line.replace(/^###\s+/, "")}</h3>);
      } else if (/^##\s+/.test(line)) {
        flushPara();
        flushList();
        nodes.push(<h2 key={`h2${bi}-${nodes.length}`}>{line.replace(/^##\s+/, "")}</h2>);
      } else if (/^[-*]\s+/.test(line)) {
        flushPara();
        list.push(line.replace(/^[-*]\s+/, ""));
      } else if (line.trim()) {
        flushList();
        para.push(line.trim());
      }
    }
    flushPara();
    flushList();
  });
  return <div className={className ?? "prose-legal"}>{nodes}</div>;
}
