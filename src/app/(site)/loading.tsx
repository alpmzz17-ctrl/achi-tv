import { Skeleton } from "@/components/ui/feedback";
import { BrandLogo } from "@/components/brand";

export default function Loading() {
  return (
    <div className="container-page space-y-8 py-12" aria-busy="true">
      <div className="flex justify-center">
        <BrandLogo size="lg" className="animate-pulse" />
      </div>
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-[var(--radius-lg)] border border-line">
            <Skeleton className="aspect-video w-full rounded-none" />
            <div className="space-y-2 p-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
