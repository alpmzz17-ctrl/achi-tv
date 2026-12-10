import { Activity, CircleSlash, KeyRound, MonitorPlay, Radio } from "lucide-react";
import { cn } from "@/lib/cn";
import type { EventCardDTO } from "@/lib/types";

type AvailabilityText = {
  event: {
    liveData: string;
    liveDataOn: string;
    liveDataOff: string;
    video: string;
    videoAvailable: string;
    videoPending: string;
    videoNone: string;
    videoPendingHint: string;
    videoWaiting: string;
    videoWaitingHint: string;
  };
};

/**
 * What ACHİ TV can honestly offer for one event: whether scores come from a connected data
 * provider, and whether an authorized video exists, is waiting for credentials/licensing, or
 * does not exist. Never implies a broadcast that is not there.
 */
export function EventAvailability({ event, t, attribution, className }: { event: Pick<EventCardDTO, "video" | "liveData">; t: AvailabilityText; attribution?: string | null; className?: string }) {
  const video =
    event.video === "AVAILABLE"
      ? { icon: <MonitorPlay className="size-4 text-success" />, label: t.event.videoAvailable, tone: "text-white" }
      : event.video === "WAITING"
        ? { icon: <Radio className="size-4 text-accent-300" />, label: t.event.videoWaiting, tone: "text-fg/85" }
        : event.video === "PENDING"
        ? { icon: <KeyRound className="size-4 text-warning" />, label: t.event.videoPending, tone: "text-fg/85" }
        : { icon: <CircleSlash className="size-4 text-muted" />, label: t.event.videoNone, tone: "text-muted" };
  return (
    <dl className={cn("space-y-2.5 text-sm", className)} data-testid="event-availability">
      <div className="flex items-start gap-3">
        <Activity className={cn("mt-0.5 size-4 shrink-0", event.liveData ? "text-success" : "text-muted")} />
        <div className="min-w-0">
          <dt className="text-xs text-muted">{t.event.liveData}</dt>
          <dd className={cn("font-semibold", event.liveData ? "text-white" : "text-muted")}>
            {event.liveData ? t.event.liveDataOn : t.event.liveDataOff}
            {event.liveData && attribution ? <span className="font-normal text-subtle"> · {attribution}</span> : null}
          </dd>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{video.icon}</span>
        <div className="min-w-0">
          <dt className="text-xs text-muted">{t.event.video}</dt>
          <dd className={cn("font-semibold", video.tone)}>{video.label}</dd>
          {event.video === "PENDING" || event.video === "WAITING" ? <p className="mt-0.5 text-xs leading-relaxed text-subtle">{event.video === "PENDING" ? t.event.videoPendingHint : t.event.videoWaitingHint}</p> : null}
        </div>
      </div>
    </dl>
  );
}
