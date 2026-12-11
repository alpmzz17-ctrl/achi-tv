"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/providers";
import { api, ApiClientError, fieldErrors } from "@/lib/api-client";
import { ImageField, Panel, Pill } from "./kit";
import { EntityPicker } from "./entity-picker";
import { EVENT_STATUSES, type EventStatus } from "@/lib/status";
import { useAdminT } from "./admin-i18n";
import { OFFICIAL_PLATFORMS, platformById } from "@/lib/official-platforms";

type Side = "HOME" | "AWAY" | "PARTICIPANT";
type Participant = { side: Side; order: number; team: { id: string; name: string } | null; athlete: { id: string; name: string } | null; displayName: string; score: string };
type StreamRow = { sourceId: string; label: string };

export type EventFormInitial = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  sportId: string;
  competitionId: string;
  image: { id: string | null; url: string | null };
  startDate: string;
  startTime: string;
  timezone: string;
  durationMinutes: number | null;
  venue: string;
  round: string;
  status: EventStatus;
  autoStatus: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  featuredOrder: number;
  mode: "teams" | "athletes";
  participants: Participant[];
  streams: StreamRow[];
  watchLinks: { platform: string; url: string }[];
};

const TIMEZONES = ["Asia/Tashkent", "Asia/Almaty", "Asia/Dubai", "Europe/Istanbul", "Europe/Moscow", "Europe/London", "Europe/Berlin", "Europe/Madrid", "America/New_York", "America/Los_Angeles", "UTC"];

export function EventForm({
  initial,
  sports,
  competitions,
  sources,
  canPublish,
}: {
  initial: EventFormInitial;
  sports: { id: string; name: string }[];
  competitions: { id: string; name: string; sportId: string }[];
  sources: { id: string; name: string; providerName: string; kind: string; isEnabled: boolean; licensed: boolean; health: string }[];
  canPublish: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { at, t } = useAdminT();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof EventFormInitial>(k: K, v: EventFormInitial[K]) => setF((s) => ({ ...s, [k]: v }));

  const sportCompetitions = useMemo(() => competitions.filter((c) => c.sportId === f.sportId), [competitions, f.sportId]);
  const tzOptions = TIMEZONES.includes(f.timezone) ? TIMEZONES : [f.timezone, ...TIMEZONES];

  const home = f.participants.find((p) => p.side === "HOME") ?? { side: "HOME" as const, order: 0, team: null, athlete: null, displayName: "", score: "" };
  const away = f.participants.find((p) => p.side === "AWAY") ?? { side: "AWAY" as const, order: 0, team: null, athlete: null, displayName: "", score: "" };
  const solo = f.participants.filter((p) => p.side === "PARTICIPANT");

  const updateSide = (side: "HOME" | "AWAY", patch: Partial<Participant>) => {
    const current = side === "HOME" ? home : away;
    const next = { ...current, ...patch };
    setF((s) => ({ ...s, participants: [...s.participants.filter((p) => p.side !== side), next] }));
  };
  const updateSolo = (i: number, patch: Partial<Participant>) => setF((s) => ({ ...s, participants: [...s.participants.filter((p) => p.side !== "PARTICIPANT"), ...solo.map((p, j) => (j === i ? { ...p, ...patch } : p))] }));
  const addSolo = () => setF((s) => ({ ...s, participants: [...s.participants, { side: "PARTICIPANT", order: solo.length, team: null, athlete: null, displayName: "", score: "" }] }));
  const removeSolo = (i: number) => setF((s) => ({ ...s, participants: [...s.participants.filter((p) => p.side !== "PARTICIPANT"), ...solo.filter((_, j) => j !== i).map((p, j) => ({ ...p, order: j }))] }));

  const moveStream = (i: number, dir: -1 | 1) => {
    const list = [...f.streams];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    set("streams", list);
  };

  const toPayload = () => {
    const participants = (f.mode === "teams" ? [home, away] : solo)
      .filter((p) => p.team || p.athlete || p.displayName.trim())
      .map((p) => ({
        side: p.side,
        order: p.order,
        teamId: f.mode === "teams" ? (p.team?.id ?? null) : null,
        athleteId: f.mode === "athletes" ? (p.athlete?.id ?? null) : null,
        displayName: p.team || p.athlete ? null : p.displayName.trim() || null,
        score: p.score.trim() || null,
      }));
    return {
      title: f.title,
      slug: f.slug.trim() || undefined,
      description: f.description.trim() || null,
      sportId: f.sportId,
      competitionId: f.competitionId || null,
      imageId: f.image.id,
      startDate: f.startDate,
      startTime: f.startTime,
      timezone: f.timezone,
      durationMinutes: f.durationMinutes || null,
      venue: f.venue.trim() || null,
      round: f.round.trim() || null,
      status: f.status,
      autoStatus: f.autoStatus,
      isPublished: f.isPublished,
      isFeatured: f.isFeatured,
      featuredOrder: f.featuredOrder,
      participants,
      streams: f.streams.map((s, i) => ({ sourceId: s.sourceId, priority: i, label: s.label.trim() || null })),
      watchLinks: f.watchLinks.map((w) => ({ platform: w.platform, url: w.url.trim() })),
    };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const r = f.id
        ? await api<{ id: string }>(`/api/admin/events/${f.id}`, { method: "PUT", json: toPayload() })
        : await api<{ id: string }>("/api/admin/events", { method: "POST", json: toPayload() });
      toast("success", f.id ? at("Event saved") : at("Event created"));
      if (!f.id) router.replace(`/admin/events/${r.data.id}`);
      router.refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast("error", err instanceof ApiClientError ? err.message : at("Save failed"));
    } finally {
      setSaving(false);
    }
  };

  const unusedSources = sources.filter((s) => !f.streams.some((r) => r.sourceId === s.id));

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Panel title={at("Details")}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={at("Title")} htmlFor="ev-title" error={errors.title} className="md:col-span-2">
              <Input id="ev-title" value={f.title} onChange={(e) => set("title", e.target.value)} required />
            </Field>
            <Field label={t.common.sport} htmlFor="ev-sport" error={errors.sportId}>
              <Select id="ev-sport" value={f.sportId} onChange={(e) => setF((s) => ({ ...s, sportId: e.target.value, competitionId: "" }))} required>
                <option value="">{at("Select…")}</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.common.competition} htmlFor="ev-comp" error={errors.competitionId}>
              <Select id="ev-comp" value={f.competitionId} onChange={(e) => set("competitionId", e.target.value)}>
                <option value="">{at("None")}</option>
                {sportCompetitions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.event.venue} htmlFor="ev-venue">
              <Input id="ev-venue" value={f.venue} onChange={(e) => set("venue", e.target.value)} />
            </Field>
            <Field label={at("Round / stage")} htmlFor="ev-round">
              <Input id="ev-round" value={f.round} onChange={(e) => set("round", e.target.value)} />
            </Field>
            <Field label={at("Slug")} htmlFor="ev-slug" hint={at("Leave empty to generate from the title.")} error={errors.slug} className="md:col-span-2">
              <Input id="ev-slug" value={f.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} placeholder={at("auto")} />
            </Field>
            <Field label={at("Description")} htmlFor="ev-desc" error={errors.description} className="md:col-span-2">
              <Textarea id="ev-desc" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <div className="md:col-span-2">
              <ImageField label={at("Banner / thumbnail")} value={f.image} onChange={(v) => set("image", v)} />
            </div>
          </div>
        </Panel>

        <Panel
          title={t.event.competitors}
          actions={
            <Select value={f.mode} onChange={(e) => set("mode", e.target.value as "teams" | "athletes")} className="h-8 w-48 text-xs" aria-label={at("Competitor type")}>
              <option value="teams">{at("Team vs team")}</option>
              <option value="athletes">{at("Athletes / individual")}</option>
            </Select>
          }
        >
          {f.mode === "teams" ? (
            <div className="grid gap-4 md:grid-cols-2">
              {(["HOME", "AWAY"] as const).map((side) => {
                const p = side === "HOME" ? home : away;
                return (
                  <div key={side} className="space-y-2 rounded-[var(--radius-md)] border border-line p-3">
                    <p className="eyebrow">{side === "HOME" ? at("Home") : at("Away")}</p>
                    <EntityPicker kind="teams" sportId={f.sportId || undefined} value={p.team} onChange={(v) => updateSide(side, { team: v })} />
                    {!p.team ? <Input value={p.displayName} onChange={(e) => updateSide(side, { displayName: e.target.value })} placeholder={at("…or display name")} /> : null}
                    <Input value={p.score} onChange={(e) => updateSide(side, { score: e.target.value })} placeholder={at("Score (optional)")} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {solo.map((p, i) => (
                <div key={i} className="grid items-start gap-2 md:grid-cols-[1fr_1fr_120px_auto]">
                  <EntityPicker kind="athletes" sportId={f.sportId || undefined} value={p.athlete} onChange={(v) => updateSolo(i, { athlete: v })} />
                  {!p.athlete ? <Input value={p.displayName} onChange={(e) => updateSolo(i, { displayName: e.target.value })} placeholder={at("…or display name")} /> : <span />}
                  <Input value={p.score} onChange={(e) => updateSolo(i, { score: e.target.value })} placeholder={at("Result")} />
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeSolo(i)} aria-label={at("Remove participant")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="secondary" size="sm" onClick={addSolo}>
                <Plus className="size-4" /> {at("Add participant")}
              </Button>
            </div>
          )}
          {errors.participants ? <p className="mt-2 text-xs text-danger">{errors.participants}</p> : null}
        </Panel>

        <Panel title={t.admin.streams}>
          <p className="mb-4 text-xs text-muted">
            {at("Only sources with a currently valid distribution license are playable. Order sets priority: the first source is primary, the rest are backups used for automatic failover.")}
          </p>
          <div className="space-y-2">
            {f.streams.map((s, i) => {
              const src = sources.find((x) => x.id === s.sourceId);
              return (
                <div key={s.sourceId} className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-line p-2.5">
                  <span className="w-16 text-xs font-semibold text-muted">{i === 0 ? t.player.primary : at("Backup {n}", { n: i })}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {src?.name ?? at("Unknown source")} <span className="font-normal text-muted">· {src?.providerName}</span>
                  </span>
                  {src && !src.licensed ? <Pill tone="danger">{at("no valid license")}</Pill> : null}
                  {src && !src.isEnabled ? <Pill tone="warning">{at("disabled")}</Pill> : null}
                  <Input value={s.label} onChange={(e) => set("streams", f.streams.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))} placeholder={at("Label (e.g. Main feed)")} className="h-8 w-44 text-xs" />
                  <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => moveStream(i, -1)} aria-label={at("Move up")}>
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => moveStream(i, 1)} aria-label={at("Move down")}>
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => set("streams", f.streams.filter((_, j) => j !== i))} aria-label={at("Remove stream")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
          {unusedSources.length ? (
            <Select value="" onChange={(e) => e.target.value && set("streams", [...f.streams, { sourceId: e.target.value, label: "" }])} className="mt-3 w-full md:w-96" aria-label={at("Add stream source")}>
              <option value="">{at("+ Add a stream source…")}</option>
              {unusedSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.providerName} ({s.kind}){s.licensed ? "" : ` · ${at("unlicensed")}`}
                </option>
              ))}
            </Select>
          ) : sources.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{at("No stream sources yet. Add one under Streams.")}</p>
          ) : null}
        </Panel>

        <Panel title={at("Official platforms")}>
          <p className="mb-4 text-xs text-muted">
            {at("Viewers are sent to the rights holder's own service and sign in or subscribe there; ACHİ TV does not play these streams. Only each platform's own site is accepted. Without links, UFC events point to UFC Fight Pass automatically.")}
          </p>
          <div className="space-y-2">
            {f.watchLinks.map((w, i) => {
              const p = platformById(w.platform);
              return (
                <div key={w.platform} className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-line p-2.5">
                  <span className="w-44 truncate text-sm font-semibold">{p?.name ?? w.platform}</span>
                  <Pill tone={p?.access === "FREE" ? "success" : "warning"}>{p?.access === "FREE" ? at("free") : at("subscription")}</Pill>
                  <Input value={w.url} onChange={(e) => set("watchLinks", f.watchLinks.map((r, j) => (j === i ? { ...r, url: e.target.value } : r)))} className="h-8 min-w-0 flex-1 text-xs" aria-label={p?.name ?? w.platform} />
                  <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => set("watchLinks", f.watchLinks.filter((_, j) => j !== i))} aria-label={at("Remove link")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
          {errors["watchLinks"] ? <p className="mt-2 text-xs text-danger">{errors["watchLinks"]}</p> : null}
          {OFFICIAL_PLATFORMS.some((p) => !f.watchLinks.some((w) => w.platform === p.id)) ? (
            <Select
              value=""
              onChange={(e) => {
                const p = platformById(e.target.value);
                if (p) set("watchLinks", [...f.watchLinks, { platform: p.id, url: p.defaultUrl }]);
              }}
              className="mt-3 w-full md:w-96"
              aria-label={at("+ Add an official platform…")}
            >
              <option value="">{at("+ Add an official platform…")}</option>
              {OFFICIAL_PLATFORMS.filter((p) => !f.watchLinks.some((w) => w.platform === p.id)).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.operator}
                </option>
              ))}
            </Select>
          ) : null}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title={t.nav.schedule}>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={at("Date")} htmlFor="ev-date" error={errors.startDate}>
                <Input id="ev-date" type="date" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} required />
              </Field>
              <Field label={at("Time")} htmlFor="ev-time" error={errors.startTime}>
                <Input id="ev-time" type="time" value={f.startTime} onChange={(e) => set("startTime", e.target.value)} required />
              </Field>
            </div>
            <Field label={at("Time zone of the entered time")} htmlFor="ev-tz" error={errors.timezone}>
              <Select id="ev-tz" value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={at("Duration (minutes)")} htmlFor="ev-dur" hint={at("Used to finish the event automatically.")}>
              <Input id="ev-dur" type="number" min={1} max={1440} value={f.durationMinutes ?? ""} onChange={(e) => set("durationMinutes", e.target.value ? Number(e.target.value) : null)} />
            </Field>
          </div>
        </Panel>

        <Panel title={at("Status & visibility")}>
          <div className="space-y-4">
            <Field label={at("Status")} htmlFor="ev-status">
              <Select id="ev-status" value={f.status} onChange={(e) => set("status", e.target.value as EventFormInitial["status"])}>
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t.status[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Switch checked={f.autoStatus} onChange={(v) => set("autoStatus", v)} label={at("Automatic status")} description={at("Goes live at the start time and finishes after the duration. Changing the status manually turns this off.")} />
            <Switch checked={f.isPublished} onChange={(v) => set("isPublished", v)} disabled={!canPublish} label={at("Published")} description={canPublish ? at("Visible on the site, in the Mini App and in the bot.") : at("Your role cannot publish.")} />
            <Switch checked={f.isFeatured} onChange={(v) => set("isFeatured", v)} label={at("Featured on the homepage")} />
            {f.isFeatured ? (
              <Field label={at("Featured order")} htmlFor="ev-forder">
                <Input id="ev-forder" type="number" min={0} max={1000} value={f.featuredOrder} onChange={(e) => set("featuredOrder", Number(e.target.value) || 0)} />
              </Field>
            ) : null}
          </div>
        </Panel>

        <div className="sticky bottom-4 flex gap-2">
          <Button type="submit" loading={saving} className="flex-1" size="lg">
            {f.id ? at("Save changes") : at("Create event")}
          </Button>
          <Button type="button" variant="ghost" size="lg" onClick={() => router.push("/admin/events")}>
            {at("Cancel")}
          </Button>
        </div>
      </div>
    </form>
  );
}
