// Text that decodes into place when it changes.
import React, { useEffect, useRef, useState } from "react";

const GLYPHS = "0123456789ABCDEF<>/#%$";

export default function Scramble({ text, ms = 420 }) {
  const [shown, setShown] = useState(text);
  const raf = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(text); return; }
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms), done = Math.floor(k * text.length);
      setShown(text.slice(0, done) + [...text.slice(done)].map((c) => (c === " " ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join(""));
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [text, ms]);
  return <>{shown}</>;
}
