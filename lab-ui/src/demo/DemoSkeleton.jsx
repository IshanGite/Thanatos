import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function DemoSkeleton() {
  return (
    <div role="status" aria-live="polite" className="grid gap-4" aria-label="Loading recorded runs">
      <Skeleton className="h-[148px]" />
      <div className="grid gap-3 md:grid-cols-4"><Skeleton className="h-[300px]" /><Skeleton className="h-[300px]" /><Skeleton className="h-[300px]" /><Skeleton className="h-[300px]" /></div>
      <Skeleton className="h-[52px]" />
    </div>
  );
}
