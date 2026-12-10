"use client";

import { useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api-client";
import { ConfirmButton, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";

export type ProviderOption = {
  id: "thesportsdb" | "football-data" | "api-sports" | "jolpica" | "openligadb";
  label: string;
  configured: boolean;
  sports: string[];
  minIntervalMinutes: number;
  presets: { ref: string; name: string; sport: string; note?: string }[];
};
export type SportOption = { id: string; slug: string; name: string };
export type FeedValue = {
  id?: string;
  name: string;
  provider: ProviderOption["id"];
  competitionRef: string;
  season: string;
  sportId: string;
  isEnabled: boolean;
  autoPublish: boolean;
  syncIntervalMinutes: number;
  liveIntervalMinutes: number;
  daysBack: number;
  daysAhead: number;
};

const DEFAULT_INTERVALS: Record<ProviderOption["id"], { sync: number; live: number; back: number; ahead: number }> = {
  thesportsdb: { sync: 60, live: 5, back: 7, ahead: 21 },
  "football-data": { sync: 60, live: 3, back: 3, ahead: 14 },
  "api-sports": { sync: 360, live: 30, back: 2, ahead: 7 },
  jolpica: { sync: 360, live: 60, back: 14, ahead: 60 },
  openligadb: { sync: 60, live: 2, back: 7, ahead: 14 },
};

export function FeedFormButton({ providers, sports, initial, children }: { providers: ProviderOption[]; sports: SportOption[]; initial?: FeedValue; children: React.ReactNode }) {
  const first = providers.find((p) => p.configured) ?? providers[0]!;
  const blank: FeedValue = {
    name: "",
    provider: first.id,
    competitionRef: "",
    season: "",
    sportId: sports.find((s) => s.slug === "football")?.id ?? sports[0]?.id ?? "",
    isEnabled: true,
    autoPublish: true,
    syncIntervalMinutes: DEFAULT_INTERVALS[first.id].sync,
    liveIntervalMinutes: DEFAULT_INTERVALS[first.id].live,
    daysBack: DEFAULT_INTERVALS[first.id].back,
    daysAhead: DEFAULT_INTERVALS[first.id].ahead,
  };
  const { at, t } = useAdminT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<FeedValue>(initial ?? blank);
  const { run, busy, errors } = useMutation();
  const provider = providers.find((p) => p.id === v.provider) ?? first;
  const allowedSports = useMemo(() => sports.filter((s) => provider.sports.includes(s.slug)), [provider, sports]);

  const pickProvider = (id: ProviderOption["id"]) => {
    const d = DEFAULT_INTERVALS[id];
    const p = providers.find((x) => x.id === id)!;
    const sport = sports.find((s) => s.id === v.sportId && p.sports.includes(s.slug)) ?? sports.find((s) => p.sports.includes(s.slug));
    setV({ ...v, provider: id, competitionRef: "", name: "", sportId: sport?.id ?? v.sportId, syncIntervalMinutes: d.sync, liveIntervalMinutes: d.live, daysBack: d.back, daysAhead: d.ahead });
  };

  const pickPreset = (ref: string) => {
    const preset = provider.presets.find((p) => p.ref === ref);
    if (!preset) return;
    const sport = sports.find((s) => s.slug === preset.sport);
    setV({ ...v, competitionRef: preset.ref, name: preset.name, sportId: sport?.id ?? v.sportId });
  };

  const save = async () => {
    const body = { ...v, season: v.season.trim() || null, id: undefined };
    const r = await run(() => (v.id ? api(`/api/admin/feeds/${v.id}`, { method: "PUT", json: body }) : api("/api/admin/feeds", { method: "POST", json: body })), v.id ? at("Feed saved") : at("Feed added — the worker will import it on its next run"));
    if (r) {
      setOpen(false);
      if (!v.id) setV(blank);
    }
  };

  const num = (key: keyof FeedValue) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [key]: Number(e.target.value) || 0 });

  return (
    <>
      <Button variant={initial ? "secondary" : "primary"} size={initial ? "sm" : "md"} onClick={() => setOpen(true)}>
        {initial ? null : <Plus className="size-4" />}
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={v.id ? at("Edit data feed") : at("Follow a competition")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {at("Cancel")}
            </Button>
            <Button loading={busy} onClick={save}>
              {at("Save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={at("Data provider")} htmlFor="feed-provider" hint={provider.configured ? undefined : at("Not configured yet — its API key environment variable is missing.")} error={errors.provider}>
              <Select id="feed-provider" value={v.provider} onChange={(e) => pickProvider(e.target.value as ProviderOption["id"])} disabled={Boolean(v.id)}>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {p.configured ? "" : ` (${at("needs API key")})`}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={at("Preset competition")} htmlFor="feed-preset" hint={at("Fills in the provider reference for you.")}>
              <Select id="feed-preset" value={provider.presets.some((p) => p.ref === v.competitionRef) ? v.competitionRef : ""} onChange={(e) => pickPreset(e.target.value)}>
                <option value="">{at("Custom…")}</option>
                {provider.presets.map((p) => (
                  <option key={p.ref} value={p.ref}>
                    {p.name}
                    {p.note ? ` — ${at(p.note)}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={at("Name")} htmlFor="feed-name" error={errors.name}>
              <Input id="feed-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="UEFA Champions League" />
            </Field>
            <Field label={at("Provider reference")} htmlFor="feed-ref" hint={at("League id / competition code at the provider")} error={errors.competitionRef}>
              <Input id="feed-ref" value={v.competitionRef} onChange={(e) => setV({ ...v, competitionRef: e.target.value })} placeholder="4480 / CL / 2" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.common.sport} htmlFor="feed-sport" error={errors.sportId}>
              <Select id="feed-sport" value={v.sportId} onChange={(e) => setV({ ...v, sportId: e.target.value })}>
                {allowedSports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={at("Season (optional)")} htmlFor="feed-season" hint={at("Empty = current season")} error={errors.season}>
              <Input id="feed-season" value={v.season} onChange={(e) => setV({ ...v, season: e.target.value })} placeholder="2026 or 2026-2027" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label={at("Sync every (min)")} htmlFor="feed-int" hint={at("min {n}", { n: provider.minIntervalMinutes })}>
              <Input id="feed-int" type="number" min={1} value={v.syncIntervalMinutes} onChange={num("syncIntervalMinutes")} />
            </Field>
            <Field label={at("While live (min)")} htmlFor="feed-live">
              <Input id="feed-live" type="number" min={1} value={v.liveIntervalMinutes} onChange={num("liveIntervalMinutes")} />
            </Field>
            <Field label={at("Days back")} htmlFor="feed-back">
              <Input id="feed-back" type="number" min={0} max={30} value={v.daysBack} onChange={num("daysBack")} />
            </Field>
            <Field label={at("Days ahead")} htmlFor="feed-ahead">
              <Input id="feed-ahead" type="number" min={0} max={60} value={v.daysAhead} onChange={num("daysAhead")} />
            </Field>
          </div>
          <Switch checked={v.autoPublish} onChange={(on) => setV({ ...v, autoPublish: on })} label={at("Publish imported events automatically")} description={at("Off: imported events wait as drafts until an editor publishes them.")} />
          <Switch checked={v.isEnabled} onChange={(on) => setV({ ...v, isEnabled: on })} label={at("Enabled")} />
          <p className="rounded-[var(--radius-md)] border border-line bg-white/[0.03] p-3 text-xs leading-relaxed text-muted">
            {at("Data feeds import schedules, live status and scores only. A match becomes watchable when you attach a licensed stream source to the imported event.")}
          </p>
        </div>
      </Modal>
    </>
  );
}

export function FeedSyncButton({ id }: { id: string }) {
  const toast = useToast();
  const { at } = useAdminT();
  const { run, busy } = useMutation();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={busy}
      onClick={async () => {
        const r = await run(() => api<{ ok: boolean; fetched: number; created: number; updated: number; error: string | null; skipped?: string; warnings: string[] }>(`/api/admin/feeds/${id}/sync`, { method: "POST" }));
        if (!r) return;
        const s = r.data;
        if (s.ok) toast("success", at("Synced: {fetched} fixtures, {created} new, {updated} updated", { fetched: s.fetched, created: s.created, updated: s.updated }) + (s.warnings.length ? ` · ${at(s.warnings[0]!)}` : ""));
        else toast("error", s.error ?? s.skipped ?? at("Sync failed"));
      }}
    >
      <RefreshCw className="size-3.5" /> {at("Sync now")}
    </Button>
  );
}

export function FeedToggle({ feed, disabled }: { feed: FeedValue & { id: string }; disabled?: boolean }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <Switch
      checked={feed.isEnabled}
      disabled={disabled}
      onChange={(on) => void run(() => api(`/api/admin/feeds/${feed.id}`, { method: "PUT", json: { ...feed, id: undefined, season: feed.season || null, isEnabled: on } }), on ? at("Feed enabled") : at("Feed paused"))}
      label={<span className="sr-only">{at("Enabled")}</span>}
    />
  );
}

export function DeleteFeedButton({ id, name }: { id: string; name: string }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <ConfirmButton title={at("Stop following this competition?")} body={at("“{name}” stops syncing. Events already imported stay, but no longer update.", { name })} confirmLabel={at("Delete feed")} onConfirm={() => run(() => api(`/api/admin/feeds/${id}`, { method: "DELETE" }), at("Feed deleted"))}>
      {at("Delete")}
    </ConfirmButton>
  );
}
