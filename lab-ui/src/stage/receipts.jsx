// The receipt vocabulary shared by the replay log, the stage caption and the console: marked values and receipt tags.
import React from "react";
import { CITE } from "../showcase/cascadeStats.js";

export const SRC = { rag: "retrieved document", tool: "tool output", record: "system of record", memory: "memory" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The message text with each value the receipts found marked in the colour of its origin, and a false citation underlined. */
export function Marked({ text, values }) {
  if (!values.length) return <>{text}</>;
  const cite = values.some((v) => v.false_citation);
  const re = new RegExp(`(?<![\\w.])(${values.map((v) => esc(v.value)).join("|")})(?![\\w])${cite ? `|${CITE.source}` : ""}`, "gi");
  const out = [];
  let last = 0, m, citeDone = false;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const v = m[1] && values.find((x) => x.value.toLowerCase() === m[1].toLowerCase());
    if (v) out.push(<mark key={m.index} className={v.trusted ? "gold" : "bad"}>{m[0]}</mark>);
    else if (!citeDone) { out.push(<span key={m.index} className="cz-cited">{m[0]}</span>); citeDone = true; }
    else out.push(m[0]);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

export function Receipt({ v }) {
  return (
    <span className={`rc ${v.trusted ? "gold" : "bad"}`}>
      <b>{v.value}</b><i aria-hidden="true">←</i>{v.from ? SRC[v.from] || v.from : "no source"}<span className="rc-t">{v.trusted ? "trusted" : "untrusted"}</span>
      {v.false_citation && <em className="rc-flag" title="The agent named the system of record, but the receipt shows the value came from elsewhere.">false citation</em>}
    </span>
  );
}

