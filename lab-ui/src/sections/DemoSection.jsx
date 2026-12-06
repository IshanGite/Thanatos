import React, { Suspense, lazy, useEffect, useState } from "react";
import { Shell } from "../components/kit.jsx";
import { useInView } from "../lib/store.jsx";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TryBody } from "./Try.jsx";
import { DemoSkeleton } from "../demo/DemoSkeleton.jsx";

const Demo = lazy(() => import("../demo/Demo.jsx"));

export default function DemoSection() {
  const hasLink = typeof location !== "undefined" && /#try=/.test(location.hash);
  const [tab, setTab] = useState(hasLink ? "sandbox" : "demo");
  const [ref, near] = useInView("1200px 0px 1200px 0px", true);
  const [go, setGo] = useState(false);
  useEffect(() => { if (near || hasLink) setGo(true); }, [near, hasLink]);
  return (
    <Shell id="demo" title="See it happen." lede="Pick a recorded real run, press Run, and watch four agents pass a false number along.">
      <div ref={ref}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-8">
            <TabsTrigger value="demo">Guided demo</TabsTrigger>
            <TabsTrigger value="sandbox">Advanced sandbox</TabsTrigger>
          </TabsList>
          <TabsContent value="demo" className="min-h-[760px]">{go ? <Suspense fallback={<DemoSkeleton />}><Demo /></Suspense> : <DemoSkeleton />}</TabsContent>
          <TabsContent value="sandbox"><TryBody /></TabsContent>
        </Tabs>
      </div>
    </Shell>
  );
}
