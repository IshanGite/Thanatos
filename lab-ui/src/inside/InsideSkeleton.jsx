import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function InsideSkeleton() {
  return (
    <div role="status" aria-label="Loading the control room" className="grid gap-6">
      <Skeleton className="h-[260px]" /><Skeleton className="h-12" /><Skeleton className="h-[520px]" />
    </div>
  );
}
