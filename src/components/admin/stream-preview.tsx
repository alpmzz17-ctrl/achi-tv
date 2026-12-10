"use client";

import { useEffect, useRef, useState } from "react";
import { MonitorPlay } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { useAdminT } from "./admin-i18n";

type Preview = { player: "hls" | "iframe"; url: string; providerName: string };

/**
 * Admin playback test: plays the source exactly as the public player would receive it
 * (YouTube / Twitch / distributor iframe, or HLS through hls.js / native HLS).
 */
export function StreamPreview({ id }: { id: string }) {
  const { at } = useAdminT();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<string>("");
  const video = useRef<HTMLVideoElement>(null);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      setPreview((await api<Preview>(`/api/admin/streams/${id}/preview`)).data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!preview || preview.player !== "hls" || !video.current) return;
    const el = video.current;
    let destroy = () => {};
    (async () => {
      if (el.canPlayType("application/vnd.apple.mpegurl") && !(window as { MediaSource?: unknown }).MediaSource) {
        el.src = preview.url;
        return;
      }
      const { default: Hls } = await import("hls.js");
      const hls = new Hls();
      hls.loadSource(preview.url);
      hls.attachMedia(el);
      hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && setState(`error: ${d.details}`));
      destroy = () => hls.destroy();
    })();
    return () => destroy();
  }, [preview]);

  return (
    <div className="space-y-3" data-testid="stream-preview">
      <Button size="sm" variant="secondary" loading={busy} onClick={() => void load()}>
        <MonitorPlay className="size-3.5" /> {at("Test playback")}
      </Button>
      {error ? <p className="rounded-md bg-danger/10 p-2 text-xs text-danger">{error}</p> : null}
      {preview ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-black">
          {preview.player === "iframe" ? (
            <iframe
              src={preview.url}
              title={preview.providerName}
              className="absolute inset-0 h-full w-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <video
              ref={video}
              className="absolute inset-0 h-full w-full"
              controls
              muted
              autoPlay
              playsInline
              onPlaying={() => setState("playing")}
              onWaiting={() => setState("buffering")}
              onError={() => setState("error")}
            />
          )}
        </div>
      ) : null}
      {state ? <p className="text-xs text-muted" data-testid="stream-preview-state">{state}</p> : null}
    </div>
  );
}
