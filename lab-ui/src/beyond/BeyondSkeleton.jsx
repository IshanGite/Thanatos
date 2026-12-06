import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function BeyondSkeleton() {
  return (
    <div role="status" aria-label="Loading Beyond the chain" className="grid gap-6">
      <Skeleton className="h-12" /><Skeleton className="h-[300px]" /><Skeleton className="h-12" /><Skeleton className="h-[260px]" />
    </div>
  );
}
