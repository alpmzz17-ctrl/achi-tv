"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarClock, CircleSlash, Clock, KeyRound, Radio, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers";
import { HlsPlayer } from "@/components/player/hls-player";
import { EventArtwork } from "@/components/event/artwork";
import { Countdown } from "@/components/event/time";
import { ReminderButton } from "@/components/event/actions";
import { OfficialWatch } from "@/components/event/official-watch";
import type { EventDetailDTO } from "@/lib/types";
import { isOngoing } from "@/lib/status";

function Panel({ event, icon, title, body, children }: { event: EventDetailDTO; icon: React.ReactNode; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="relative isolate aspect-video w-full overflow-hidden rounded-[var(--radius-lg)] border border-line bg-black">
      <EventArtwork event={event} size="hero" className="absolute inset-0 -z-10 opacity-90" priority />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/60 to-black/25" />
      <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-fg/90">{icon}</span>
        <p className="font-display text-lg font-bold text-white md:text-xl">{title}</p>
        {body ? <p className="max-w-md text-sm text-fg/70">{body}</p> : null}
        {children}
      </div>
    </div>
  );
}

/** Player area of the event page: the player when live and licensed, otherwise a clear status panel. */
export function EventStage({ event, preview = false }: { event: EventDetailDTO; preview?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();

  // Pick up the switch to LIVE without a manual reload once kick-off is near.
  useEffect(() => {
    if (event.status !== "SCHEDULED" && event.status !== "POSTPONED") return;
    const tick = () => {
      if (new Date(event.startsAt).getTime() - Date.now() < 15 * 60_000) router.refresh();
    };
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [event.status, event.startsAt, router]);

  // the player only for a verified playable source (hasStream); admins can preview any linked source
  if (((isOngoing(event.status) && event.hasStream) || preview) && event.sources.length) {
    return <HlsPlayer eventId={event.id} sources={event.sources} preview={preview} poster={<EventArtwork event={event} size="hero" className="absolute inset-0 opacity-90" />} />;
  }
  if (isOngoing(event.status)) {
    // no playable source here: point to the rights holder's own platform when one shows the event
    const official = event.officialWatch.length ? <OfficialWatch links={event.officialWatch} compact className="mt-1" /> : null;
    return event.video === "PENDING" ? (
      <Panel event={event} icon={<KeyRound className="size-5" />} title={t.event.videoPending} body={official ? undefined : t.event.videoPendingHint}>
        {official}
      </Panel>
    ) : event.video === "WAITING" ? (
      <Panel event={event} icon={<Radio className="size-5" />} title={t.event.videoWaiting} body={official ? undefined : t.event.videoWaitingHint}>
        {official}
      </Panel>
    ) : (
      <Panel event={event} icon={<ShieldCheck className="size-5" />} title={official ? t.event.officialWatchTitle : t.event.noStream} body={official ? undefined : t.event.noStreamHint}>
        {official}
      </Panel>
    );
  }
  if (event.status === "SCHEDULED") {
    return (
      <Panel event={event} icon={<Clock className="size-5" />} title={t.event.notStarted} body={event.video === "AVAILABLE" || event.video === "WAITING" ? t.event.notStartedHint : t.event.noStreamHint}>
        <Countdown iso={event.startsAt} variant="blocks" className="mt-2" />
        <div className="mt-3">
          <ReminderButton eventId={event.id} />
        </div>
      </Panel>
    );
  }
  if (event.status === "POSTPONED") return <Panel event={event} icon={<CalendarClock className="size-5" />} title={t.event.postponed} />;
  if (event.status === "CANCELLED") return <Panel event={event} icon={<Ban className="size-5" />} title={t.event.cancelled} />;
  return <Panel event={event} icon={<CircleSlash className="size-5" />} title={t.event.finished} />;
}
