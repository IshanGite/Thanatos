import React, { Suspense, lazy, useEffect, useState } from "react";
import { Shell } from "../components/kit.jsx";
import { useInView } from "../lib/store.jsx";
import { InsideSkeleton } from "../inside/InsideSkeleton.jsx";

const Inside = lazy(() => import("../inside/Inside.jsx"));

/** "See inside": the seven roles as one playable campaign, then the real-SEC-data claim graph. Loaded only when it is about to be seen. */
export default function InsideSection() {
  const [ref, near] = useInView("900px 0px 900px 0px", true);
  const [go, setGo] = useState(false);
  useEffect(() => { if (near) setGo(true); }, [near]);
  return (
    <Shell id="inside" className="readable" title="See inside." lede="Watch the machinery work, step by step, then see the same idea on a real company's books.">
      <div ref={ref} className="min-h-[900px]">{go ? <Suspense fallback={<InsideSkeleton />}><Inside /></Suspense> : <InsideSkeleton />}</div>
    </Shell>
  );
}
