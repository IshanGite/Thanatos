export const SECTIONS = [
  { id: "relay", label: "The risk" },
  { id: "brief", label: "In twenty seconds" },
  { id: "swarm", label: "Seven agents" },
  { id: "field", label: "Every real run" },
  { id: "why", label: "Why the world needs this" },
  { id: "world", label: "It has happened to money" },
  { id: "launder", label: "How a lie becomes proof" },
  { id: "blind", label: "Why guards miss it" },
  { id: "fix", label: "The fix: who said it" },
  { id: "proof", label: "The proof" },
  { id: "cascade", label: "The lie travels" },
  { id: "ablation", label: "Take a part away" },
  { id: "outside", label: "What it costs" },
  { id: "suites", label: "Every suite" },
  { id: "machine", label: "The machine" },
  { id: "console", label: "Live console" },
  { id: "measured", label: "What we measured" },
  { id: "limits", label: "Limits" },
  { id: "more", label: "Go deeper" },
  { id: "problem", label: "A recorded run" },
  { id: "demo", label: "Demo" },
  { id: "inside", label: "See inside" },
  { id: "beyond", label: "Beyond the chain" },
  { id: "how", label: "How it works" },
  { id: "end", label: "The point" },
];
/** Parts folded into the appendix: jumping to one opens it first. */
export const APPENDIX = ["problem", "demo", "inside", "beyond", "how"];
export const OPEN_EVENT = "thanatos:open";

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) { if (APPENDIX.includes(id)) dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id })); return; }
  const y = id === "relay" ? 0 : el.getBoundingClientRect().top + scrollY - 56;
  if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y, behavior: "smooth" });
}
