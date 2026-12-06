export const SECTIONS = [
  { id: "relay", label: "The risk" },
  { id: "problem", label: "The problem in one picture" },
  { id: "demo", label: "Demo" },
  { id: "inside", label: "See inside" },
  { id: "beyond", label: "Beyond the chain" },
  { id: "measured", label: "What we measured" },
  { id: "how", label: "How it works" },
  { id: "limits", label: "Limits" },
];
export function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = id === "relay" ? 0 : el.getBoundingClientRect().top + scrollY - 56;
  if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y, behavior: "smooth" });
}
