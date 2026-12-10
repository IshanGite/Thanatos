import React, { Suspense, lazy, useEffect, useState } from "react";
import { Shell } from "../components/kit.jsx";
import { useInView } from "../lib/store.jsx";
import { BeyondSkeleton } from "../beyond/BeyondSkeleton.jsx";

const Beyond = lazy(() => import("../beyond/Beyond.jsx"));

/** "Beyond the chain": a multi-agent desk, an attacker who adapts, a number reader you can type into, and signed labels. Loaded only when about to be seen. */
export default function BeyondSection() {
  const [ref, near] = useInView("900px 0px 900px 0px", true);
  const [go, setGo] = useState(false);
  useEffect(() => { if (near) setGo(true); }, [near]);
  return (
    <Shell id="beyond" className="readable" title="Beyond the chain." lede="Orchestrated desks, adaptive attackers, and signed labels: the same idea, tested further. Everything here is something you can touch.">
      <div ref={ref} className="min-h-[900px]">{go ? <Suspense fallback={<BeyondSkeleton />}><Beyond /></Suspense> : <BeyondSkeleton />}</div>
    </Shell>
  );
}
