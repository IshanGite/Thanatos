import React, { Suspense, lazy, useEffect, useState } from "react";
import { useInView } from "../lib/store.jsx";
import { Skeleton } from "@/components/ui/skeleton";
import { scrollToId } from "../lib/sections.js";

const load = () => import("../playground/Playground.jsx");
const Playground = lazy(load);

function Loading({ ms }) {
  return (
    <div role="status" aria-live="polite" className="grid gap-4">
      <div className="flex items-center gap-3 font-mono text-[12px] text-[var(--ink3)]"><span className="size-2 animate-pulse rounded-full bg-[var(--verified)]" />Loading the guard engine{ms ? ` · ${ms} ms` : ""}</div>
      <div className="h-1 overflow-hidden rounded bg-[var(--hair)]"><div className="h-full w-1/3 animate-[ld_1.1s_ease-in-out_infinite] rounded bg-[var(--verified)]" /></div>
      <Skeleton className="h-[148px]" /><div className="grid gap-6 lg:grid-cols-[7fr_5fr]"><Skeleton className="h-[420px]" /><Skeleton className="h-[420px]" /></div>
    </div>
  );
}

export function TryBody() {
  const [ref, near] = useInView("600px 0px 600px 0px", true);
  const [go, setGo] = useState(false);
  const [ms, setMs] = useState(0);
  const hasLink = typeof location !== "undefined" && /#try=/.test(location.hash);
  useEffect(() => { if (near || hasLink) setGo(true); }, [near, hasLink]);
  useEffect(() => { if (!go) return; const t0 = performance.now(); load().then(() => setMs(performance.now() - t0)); }, [go]);
  useEffect(() => { if (hasLink) { const t = setTimeout(() => scrollToId("demo"), 900); return () => clearTimeout(t); } }, [hasLink]);
  return (
    <div id="try" ref={ref} className="min-h-[980px] max-sm:min-h-[1580px]">
      <p className="m-0 mb-6 max-w-[62ch] text-[15px] text-[var(--ink2)]">Say where each message came from. The real rules allow or block.</p>
      {go ? <Suspense fallback={<Loading />}><Playground loadMs={ms} /></Suspense> : <Loading />}
    </div>
  );
}
