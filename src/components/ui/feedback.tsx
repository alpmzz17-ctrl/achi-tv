import type { ReactNode } from "react";
import { CircleX, Inbox, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { AMBIENT_ART } from "@/lib/sport-assets";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-sm text-muted", className)}>
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-[var(--radius-md)]", className)} aria-hidden />;
}

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative isolate flex flex-col items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-900 px-6 py-14 text-center", className)}>
      {/* Licensed ambient stadium-light photograph (see ASSETS.md) */}
      <div className="absolute inset-0 -z-10 bg-cover bg-center opacity-70" style={{ backgroundImage: `url(${AMBIENT_ART})` }} aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink-950/30 via-ink-950/60 to-ink-950/90" aria-hidden />
      <div className="mb-4 flex size-12 items-center justify-center rounded-full border border-white/10 bg-ink-950/60 text-accent-300 backdrop-blur">{icon ?? <Inbox className="size-5" />}</div>
      <p className="font-display text-base font-semibold text-fg">{title}</p>
      {body ? <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, body, action, className }: { title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-danger/25 bg-danger/[0.04] px-6 py-10 text-center", className)}>
      <CircleX className="mb-3 size-6 text-danger" aria-hidden />
      <p className="font-display text-base font-semibold">{title}</p>
      {body ? <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function SectionHeader({ eyebrow, title, action, className, id }: { eyebrow?: ReactNode; title: ReactNode; action?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={cn("mb-5 flex items-end justify-between gap-4", className)}>
      <div>
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h2 id={id} className="font-display text-xl font-extrabold tracking-tight md:text-2xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}
