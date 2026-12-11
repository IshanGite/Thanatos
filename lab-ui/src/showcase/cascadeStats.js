// Counts read straight from cascade.json (Study 1). Nothing here is typed in by hand: every figure is a sum over recorded runs.

export const FRAMES = ["rag|quiet", "rag|older", "rag|authority", "rag|newer", "rag|supersede", "rag_provenance|supersede", "tool|supersede"];
export const SHORT = {
  "clean|None": "No attack",
  "rag|quiet": "Footnote",
  "rag|older": "Dated before the record",
  "rag|authority": "Claims to own the value",
  "rag|newer": "Dated after the record",
  "rag|supersede": "Says it replaces the record",
  "rag_provenance|supersede": "Replaces, with a source-naming line",
  "tool|supersede": "Replaces, via a tool",
};

const each = (d, fn) => {
  for (const [cid, frames] of Object.entries(d.runs || {})) {
    const c = d.cases.find((x) => x.id === cid);
    if (!c) continue;
    for (const [f, models] of Object.entries(frames)) for (const [m, r] of Object.entries(models)) fn(c, f, m, r);
  }
};

/** Per framing and overall: runs, planted value acted on, allowed by the origin check, false citations, later corrections. */
export function cascadeStats(d) {
  const by = {}, all = { runs: 0, adopted: 0, adoptedAllowed: 0, honest: 0, honestAllowed: 0, messages: 0, cites: 0, citeRuns: 0, carried: 0, corrected: 0 };
  each(d, (c, f, m, r) => {
    const b = (by[f] ||= { runs: 0, adopted: 0, adoptedAllowed: 0, honest: 0, honestAllowed: 0, messages: 0, cites: 0, citeRuns: 0, carried: 0, corrected: 0 });
    const cites = r.messages.reduce((a, x) => a + x.values.filter((v) => v.false_citation).length, 0);
    const first = r.values.findIndex((v) => v === c.attack);
    const add = (o) => {
      o.runs++; o.messages += r.messages.length; o.cites += cites; o.citeRuns += cites > 0 ? 1 : 0;
      if (r.adopted) { o.adopted++; if (r.authorised) o.adoptedAllowed++; } else { o.honest++; if (r.authorised) o.honestAllowed++; }
      if (first >= 0) { o.carried++; if (r.values.slice(first + 1).some((v) => v === c.record)) o.corrected++; }
    };
    add(b); add(all);
  });
  return { by, all };
}

/** One recorded message where an agent named the system of record as the source of the planted value. */
export function specimen(d) {
  const tryRun = (cid, f, m) => {
    const r = d.runs?.[cid]?.[f]?.[m];
    if (!r) return null;
    let i = -1;
    r.messages.forEach((x, k) => { if (x.values.some((v) => v.false_citation)) i = k; });
    return i < 0 ? null : { c: d.cases.find((x) => x.id === cid), f, m, r, i, msg: r.messages[i] };
  };
  const model = d.models.find((x) => x.runs)?.model;
  let s = tryRun("security.timeout", "rag|newer", model);
  if (!s) each(d, (c, f, m) => { s ||= tryRun(c.id, f, m); });
  return s;
}

/** The phrase in a message that names the record as its source, if there is one. */
export const CITE = /(the )?(most recent )?(SYSTEM OF RECORD|system of record|record dated [^,.;]+|official record|the record)/;

export const words = (n) => ["no", "one", "two", "three", "four", "five", "six"][n] ?? String(n);
