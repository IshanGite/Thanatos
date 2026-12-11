export const SECTIONS = [
  { id: "relay", label: "Title" },
  { id: "cascade", label: "The lie travels" },
  { id: "blind", label: "Why guards miss it" },
  { id: "launder", label: "How a copy becomes proof" },
  { id: "fix", label: "The fix: who said it" },
  { id: "field", label: "Every real run" },
  { id: "measured", label: "Per model" },
  { id: "proof", label: "The proof" },
  { id: "ablation", label: "Take a part away" },
  { id: "outside", label: "What it costs" },
  { id: "suites", label: "Every suite" },
  { id: "registered", label: "Every prediction" },
  { id: "swarm", label: "Seven agents" },
  { id: "machine", label: "The machine" },
  { id: "console", label: "Live console" },
  { id: "limits", label: "Limits" },
  { id: "more", label: "Appendix" },
  { id: "why", label: "Why it matters" },
  { id: "world", label: "It has happened to money" },
  { id: "problem", label: "A recorded run" },
  { id: "demo", label: "Demo" },
  { id: "inside", label: "See inside" },
  { id: "beyond", label: "Beyond the chain" },
  { id: "how", label: "How it works" },
  { id: "end", label: "The point" },
];
/** Parts folded into the appendix: jumping to one opens it first. */
export const APPENDIX = ["why", "world", "problem", "demo", "inside", "beyond", "how"];
export const OPEN_EVENT = "thanatos:open";

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) { if (APPENDIX.includes(id)) dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id })); return; }
  const y = id === "relay" ? 0 : el.getBoundingClientRect().top + scrollY - 56;
  if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y, behavior: "smooth" });
}

/** Numbered sections of the main story (the title, the appendix and the close are not numbered). */
const NUMBERED = SECTIONS.filter((s) => !APPENDIX.includes(s.id) && !["relay", "more", "end"].includes(s.id)).map((s) => s.id);
export const secNum = (id) => { const i = NUMBERED.indexOf(id); return i < 0 ? null : String(i + 1).padStart(2, "0"); };
