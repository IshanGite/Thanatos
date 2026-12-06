import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Professor mode: a side rail that narrates whatever is on screen. Default OFF; nothing on the page depends on it.
const Ctx = createContext({ on: false, setOn: () => {}, focus: null, setFocus: () => {} });
export const useProf = () => useContext(Ctx);

export function ProfProvider({ children }) {
  const [on, setOn] = useState(false);
  const [focus, setFocus] = useState(null); // { key } set by the section that is currently in view
  useEffect(() => {
    document.body.classList.toggle("prof-on", on);
    const id = setTimeout(() => ScrollTrigger.refresh(), 350);
    return () => clearTimeout(id);
  }, [on]);
  const value = useMemo(() => ({ on, setOn, focus, setFocus }), [on, focus]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Call from a component that owns a visual: while `active`, the rail narrates `key`. */
export function useNarrate(key, active = true) {
  const { setFocus } = useProf();
  useEffect(() => {
    if (!active || !key) return;
    setFocus({ key });
    return () => setFocus((f) => (f && f.key === key ? null : f));
  }, [key, active, setFocus]);
}
