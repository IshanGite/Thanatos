// A 3D figure as a page element: lazy chunk, paused off screen, still for reduced motion, and the given fallback
// (the plain 2D figure) when WebGL is missing or the chunk fails.
import React, { Suspense, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/store.jsx";
import { useOnScreen } from "../showcase/shared.js";

class Guard extends React.Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}
const hasGL = () => { try { return !!document.createElement("canvas").getContext("webgl2") && !/[?&]flat=1/.test(location.search); } catch { return false; } };

export default function Viewport({ Scene, fallback, className = "", label, ...props }) {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const still = useReducedMotion();
  const [gl, setGl] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => setGl(hasGL()), []);
  useEffect(() => { if (on) setSeen(true); }, [on]);
  return (
    <div ref={ref} className={`vp ${className}`} role={label ? "img" : undefined} aria-label={label}>
      {gl && seen ? <Guard fallback={fallback}><Suspense fallback={null}><Scene running={on} still={still} {...props} /></Suspense></Guard> : fallback}
    </div>
  );
}
