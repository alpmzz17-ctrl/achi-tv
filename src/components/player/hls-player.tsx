"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import { LoaderCircle, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX, WifiOff } from "lucide-react";
import { useI18n } from "@/components/providers";
import { HealthBadge } from "@/components/ui/badge";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { PlaybackDTO, SourceSummaryDTO } from "@/lib/types";

type State = "idle" | "loading" | "playing" | "paused" | "error" | "unavailable" | "auth" | "embed";
type Level = { index: number; height: number; bitrate: number };

/** Same-source retries (with exponential backoff) before failing over to the next authorized source. */
const MAX_RETRIES = 2;
const RETRY_BASE_MS = 1500;
/** A source that has not produced a frame (or has been stalled) this long counts as failed. */
const STALL_TIMEOUT_MS = 30_000;

/**
 * HLS player. Asks the server for a short-lived authorized URL for the chosen source, plays it
 * with native HLS (Safari/iOS) or hls.js, detects fatal errors and stalls, retries the same source
 * with backoff, then reports the failure and fails over to the next backup source.
 */
export function HlsPlayer({
  eventId,
  sources,
  preview = false,
  poster,
  apiBase,
}: {
  eventId: string;
  sources: SourceSummaryDTO[];
  preview?: boolean;
  poster?: React.ReactNode;
  /** Endpoint prefix for playback / playback-error / view (24/7 channels use /api/channels/<slug>). */
  apiBase?: string;
}) {
  const base = apiBase ?? `/api/events/${eventId}`;
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const viewSent = useRef(false);
  const triedSources = useRef<Set<string>>(new Set());
  const [state, setState] = useState<State>("idle");
  const [sourceId, setSourceId] = useState<string | null>(sources[0]?.id ?? null);
  const [playback, setPlayback] = useState<PlaybackDTO | null>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [levels, setLevels] = useState<Level[]>([]);
  const [level, setLevel] = useState(-1);
  const retries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadRef = useRef<(id: string | null) => Promise<void>>(async () => {});
  const fatalRef = useRef<(code: string, detail?: string) => void>(() => {});

  const destroy = useCallback(() => {
    hlsRef.current?.destroy();
    hlsRef.current = null;
    if (videoRef.current) videoRef.current.onerror = null;
  }, []);

  const clearRetry = () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
  };

  const report = useCallback(
    (code: string, msg?: string) => {
      void api(`${base}/playback-error`, { method: "POST", json: { sourceId, code, message: msg?.slice(0, 480) } }).catch(() => {});
    },
    [base, sourceId],
  );

  const failover = useCallback(() => {
    if (sourceId) triedSources.current.add(sourceId);
    const next = sources.find((s) => !triedSources.current.has(s.id));
    if (next) {
      setSourceId(next.id);
      return true;
    }
    return false;
  }, [sourceId, sources]);

  const load = useCallback(
    async (id: string | null) => {
      const video = videoRef.current;
      if (!video) return;
      clearRetry();
      destroy();
      setState("loading");
      setMessage(null);
      setLevels([]);
      setLevel(-1);

      // Fatal error or stall: retry this source with backoff, then report it and fail over.
      const onFatal = (code: string, detail?: string) => {
        clearRetry();
        destroy();
        if (retries.current < MAX_RETRIES) {
          const delay = RETRY_BASE_MS * 2 ** retries.current;
          retries.current++;
          setState("loading");
          retryTimer.current = setTimeout(() => void loadRef.current(id), delay);
          return;
        }
        retries.current = 0;
        report(code, detail);
        if (!failover()) setState("error");
      };
      fatalRef.current = onFatal;

      let pb: PlaybackDTO;
      try {
        const qs = new URLSearchParams();
        if (id) qs.set("source", id);
        if (preview) qs.set("preview", "1");
        pb = (await api<PlaybackDTO>(`${base}/playback?${qs}`)).data;
        setPlayback(pb);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) return setState("auth");
        setMessage(err instanceof ApiClientError ? err.message : null);
        return setState("unavailable");
      }

      // Licensed provider's own player (official YouTube channel, distributor embed).
      if (pb.player === "iframe") {
        video.removeAttribute("src");
        setState("embed");
        if (!viewSent.current) {
          viewSent.current = true;
          void api(`${base}/view`, { method: "POST", json: { sourceId: id } }).catch(() => {});
        }
        return;
      }

      // hls.js wherever Media Source Extensions work (error details, recovery, quality levels).
      // Native HLS only on iOS/iPadOS (system fullscreen, AirPlay) or where hls.js cannot run.
      const { default: HlsLib } = await import("hls.js");
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      const native = video.canPlayType("application/vnd.apple.mpegurl") !== "";
      if (native && (ios || !HlsLib.isSupported())) {
        video.src = pb.url;
        video.onerror = () => onFatal("NATIVE_ERROR", video.error?.message);
      } else {
        if (!HlsLib.isSupported()) return setState("error");
        const hls = new HlsLib({ lowLatencyMode: true, backBufferLength: 30, maxBufferLength: 30 });
        hlsRef.current = hls;
        let mediaRecoveries = 0;
        // Renditions for manual quality selection ("Auto" = adaptive bitrate).
        hls.on(HlsLib.Events.MANIFEST_PARSED, (_e, data) => {
          const list = data.levels
            .map((l, index) => ({ index, height: l.height ?? 0, bitrate: l.bitrate ?? 0 }))
            .filter((l) => l.height > 0 || l.bitrate > 0)
            .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
          setLevels(list);
        });
        hls.on(HlsLib.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
            mediaRecoveries++;
            hls.recoverMediaError();
            return;
          }
          onFatal(`${data.type}:${data.details}`, data.error?.message);
        });
        hls.loadSource(pb.url);
        hls.attachMedia(video);
      }
      try {
        await video.play();
      } catch {
        // autoplay with sound blocked → start muted
        video.muted = true;
        setMuted(true);
        await video.play().catch(() => setState("paused"));
      }
    },
    [base, destroy, failover, preview, report],
  );

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    if (state !== "idle") void load(sourceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId]);

  // Stall watchdog: connecting or buffering for too long is treated like a fatal error.
  useEffect(() => {
    if (state !== "loading") return;
    const id = setTimeout(() => fatalRef.current("STALL_TIMEOUT", `No playback for ${STALL_TIMEOUT_MS / 1000}s`), STALL_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [state]);

  useEffect(
    () => () => {
      clearRetry();
      destroy();
    },
    [destroy],
  );

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const onPlaying = () => {
    retries.current = 0;
    setState("playing");
    if (!viewSent.current) {
      viewSent.current = true;
      void api(`${base}/view`, { method: "POST", json: { sourceId } }).catch(() => {});
    }
  };

  const start = () => {
    triedSources.current.clear();
    retries.current = 0;
    void load(sourceId);
  };

  const chooseLevel = (value: number) => {
    setLevel(value);
    if (hlsRef.current) hlsRef.current.currentLevel = value; // -1 = adaptive
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (state === "idle") return start();
    if (v.paused) void v.play();
    else v.pause();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const toggleFullscreen = async () => {
    const el = wrapRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) return document.exitFullscreen();
    if (el?.requestFullscreen) return el.requestFullscreen();
    video?.webkitEnterFullscreen?.(); // iOS Safari
  };

  const nudgeControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 2800);
  };

  const current = sources.find((s) => s.id === sourceId);
  const overlay = state !== "playing" && state !== "paused" && state !== "embed";

  return (
    <div className="space-y-3">
      <div
        ref={wrapRef}
        onMouseMove={nudgeControls}
        onTouchStart={nudgeControls}
        className={cn("group relative aspect-video w-full overflow-hidden rounded-[var(--radius-lg)] bg-black", fullscreen && "rounded-none")}
      >
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full bg-black"
          playsInline
          onPlaying={onPlaying}
          onPause={() => state === "playing" && setState("paused")}
          onWaiting={() => setState((s) => (s === "playing" ? "loading" : s))}
          onClick={togglePlay}
          aria-label={current?.label}
        />

        {state === "embed" && playback?.player === "iframe" ? (
          <iframe
            key={playback.url}
            src={playback.url}
            title={current?.label ?? playback.providerName}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : null}

        {overlay ? (
          <div className="absolute inset-0 flex items-center justify-center">
            {state === "idle" ? (
              <>
                <div className="absolute inset-0">{poster}</div>
                <div className="absolute inset-0 bg-black/45" />
                <button onClick={start} className="relative flex size-20 items-center justify-center rounded-full bg-live text-white shadow-[0_10px_40px_-8px_rgb(255_46_67/0.8)] transition-transform hover:scale-105" aria-label={t.player.play}>
                  <Play className="ml-1 size-8 fill-current" />
                </button>
              </>
            ) : state === "loading" ? (
              <div className="flex flex-col items-center gap-3 text-sm text-white/80">
                <LoaderCircle className="size-9 animate-spin text-white" />
                {t.player.loading}
              </div>
            ) : (
              <div className="mx-6 flex max-w-md flex-col items-center gap-2 text-center">
                <WifiOff className="size-8 text-white/60" />
                <p className="font-display text-lg font-bold">{state === "auth" ? t.event.signInToWatch : state === "unavailable" ? t.player.unavailable : t.player.error}</p>
                <p className="text-sm text-white/60">{state === "unavailable" ? (message ?? t.player.unavailableHint) : state === "error" ? t.player.errorHint : null}</p>
                {state === "auth" ? (
                  <a href={`/login?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`} className="mt-3 rounded-[var(--radius-md)] bg-accent px-4 py-2 text-sm font-semibold">
                    {t.nav.signIn}
                  </a>
                ) : (
                  <button onClick={start} className="mt-3 inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">
                    <RotateCcw className="size-4" />
                    {t.player.retry}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}

        {state === "playing" || state === "paused" ? (
          <div className={cn("absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/85 to-transparent px-4 pb-3 pt-10 transition-opacity", controlsVisible || state === "paused" ? "opacity-100" : "opacity-0")}>
            <button onClick={togglePlay} className="text-white" aria-label={state === "playing" ? t.player.pause : t.player.play}>
              {state === "playing" ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
            </button>
            <button onClick={toggleMute} className="text-white" aria-label={muted ? t.player.unmute : t.player.mute}>
              {muted || volume === 0 ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (videoRef.current) {
                  videoRef.current.volume = v;
                  videoRef.current.muted = v === 0;
                  setMuted(v === 0);
                }
              }}
              className="hidden w-24 accent-white sm:block"
              aria-label="Volume"
            />
            <span className="ml-1 inline-flex items-center gap-1.5 rounded bg-live px-2 py-0.5 text-[11px] font-bold tracking-wider">
              <span className="size-1.5 animate-live-pulse rounded-full bg-white" />
              {t.player.live}
            </span>
            <span className="ml-auto hidden truncate text-xs text-white/70 sm:inline">{playback?.providerName}</span>
            {levels.length > 1 ? (
              <select
                value={level}
                onChange={(e) => chooseLevel(Number(e.target.value))}
                className="ml-auto rounded bg-black/60 px-1.5 py-1 text-xs text-white sm:ml-0"
                aria-label={t.player.quality}
              >
                <option value={-1}>{t.player.auto}</option>
                {levels.map((l) => (
                  <option key={l.index} value={l.index}>
                    {l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`}
                  </option>
                ))}
              </select>
            ) : null}
            <button onClick={toggleFullscreen} className="text-white" aria-label={fullscreen ? t.player.exitFullscreen : t.player.fullscreen}>
              {fullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
            </button>
          </div>
        ) : null}
      </div>

      {sources.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t.player.source}>
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted">{t.player.source}</span>
          {sources.map((s, i) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={s.id === sourceId}
              onClick={() => {
                triedSources.current.clear();
                retries.current = 0;
                if (s.id === sourceId) void load(s.id);
                else setSourceId(s.id);
                if (state === "idle") setState("loading");
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                s.id === sourceId ? "border-accent bg-accent/15 text-white" : "border-line text-muted hover:border-line-strong hover:text-fg",
              )}
            >
              {s.label}
              <span className="text-[10px] font-medium text-subtle">{i === 0 ? t.player.primary : t.player.backup}</span>
              <HealthBadge health={s.health} label={t.player.health[s.health]} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
