"use client";

import { useState } from "react";
import { ExternalLink, RefreshCw, ShieldCheck, ImageDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Spinner } from "@/components/ui/feedback";
import { EntityImage } from "@/components/entity-image";
import { api, ApiClientError } from "@/lib/api-client";
import { msg } from "@/lib/i18n/admin";
import { Pill, Table, Td, SearchFilter, When, useMutation, useUrlFilters } from "./kit";
import { useAdminT } from "./admin-i18n";
import { ASSET_KIND_LABEL } from "./asset-kinds";

export type AssetRow = {
  id: string;
  kind: "SPORT_IMAGE" | "COMPETITION_LOGO" | "TEAM_CREST" | "ATHLETE_PHOTO";
  entityId: string;
  entityName: string;
  sportSlug: string;
  origin: string;
  provider: string | null;
  providerId: string | null;
  url: string | null;
  localPath: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  rights: Rights;
  rightsOverride: Rights | null;
  effectiveRights: Rights;
  permissionRef: string | null;
  notes: string | null;
  httpStatus: number | null;
  ok: boolean;
  checkedAt: string | null;
};
type Rights = "OWNED" | "LICENSED" | "OPEN_LICENSE" | "TRADEMARK_UNCLEARED" | "UNKNOWN" | "BLOCKED";

const KIND_LABEL = ASSET_KIND_LABEL;
const RIGHTS_LABEL: Record<Rights, string> = {
  OWNED: msg("Owned"),
  LICENSED: msg("Licensed (permission on file)"),
  OPEN_LICENSE: msg("Open licence"),
  TRADEMARK_UNCLEARED: msg("Official mark, permission not on file"),
  UNKNOWN: msg("Unknown"),
  BLOCKED: msg("Blocked"),
};
const RIGHTS_TONE = { OWNED: "success", LICENSED: "success", OPEN_LICENSE: "success", TRADEMARK_UNCLEARED: "warning", UNKNOWN: "neutral", BLOCKED: "danger" } as const;
const FILTERS = {
  all: msg("All assets"),
  ok: msg("Loads correctly"),
  broken: msg("Broken"),
  placeholder: msg("Placeholder (no image)"),
  uncleared: msg("Permission not on file"),
  open: msg("Licensed or open licence"),
  blocked: msg("Blocked"),
} as const;

export function AssetFilters() {
  const { params, set } = useUrlFilters();
  const { at } = useAdminT();
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <SearchFilter placeholder={at("Search by name…")} />
      <Select value={params.get("kind") ?? ""} onChange={(e) => set({ kind: e.target.value })} className="w-48" aria-label={at("Type")}>
        <option value="">{at("All types")}</option>
        {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
          <option key={k} value={k}>
            {at(KIND_LABEL[k])}
          </option>
        ))}
      </Select>
      <Select value={params.get("filter") ?? ""} onChange={(e) => set({ filter: e.target.value })} className="w-56" aria-label={at("Status")}>
        {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
          <option key={k} value={k === "all" ? "" : k}>
            {at(FILTERS[k])}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function RecheckButton() {
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  return (
    <Button variant="secondary" loading={busy} onClick={() => run(() => api("/api/admin/assets/audit", { method: "POST" }), at("Registry rebuilt and every image re-checked"))}>
      <RefreshCw className="size-4" /> {at("Re-check all")}
    </Button>
  );
}

function State({ r }: { r: AssetRow }) {
  const { at } = useAdminT();
  if (r.effectiveRights === "BLOCKED") return <Pill tone="danger">{at("Blocked")}</Pill>;
  if (!r.url) return <Pill>{at("Placeholder")}</Pill>;
  if (r.ok) return <Pill tone="success">{at("Loads")}</Pill>;
  return <Pill tone="danger">{at("Broken ({status})", { status: r.httpStatus ?? "—" })}</Pill>;
}

function Source({ r }: { r: AssetRow }) {
  const { at } = useAdminT();
  const safe = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : undefined);
  return (
    <div className="max-w-64 space-y-0.5 break-words text-xs">
      <p className="text-fg/90">
        {safe(r.sourceUrl) ? (
          <a href={safe(r.sourceUrl)} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent-300 hover:underline">
            {r.sourceName ?? at("Source")} <ExternalLink className="size-3" />
          </a>
        ) : (
          (r.sourceName ?? "—")
        )}
      </p>
      {r.provider ? <p className="font-mono text-subtle">{`${r.provider}:${r.providerId ?? "—"}`}</p> : null}
      {r.author ? <p className="text-muted">{at("Author: {name}", { name: r.author })}</p> : null}
      {r.license ? (
        <p className="text-muted">
          {safe(r.licenseUrl) ? (
            <a href={safe(r.licenseUrl)} target="_blank" rel="noreferrer noopener" className="hover:underline">
              {r.license}
            </a>
          ) : (
            r.license
          )}
        </p>
      ) : null}
      {r.localPath ? <p className="break-all font-mono text-subtle">{r.localPath}</p> : null}
      {r.permissionRef ? <p className="text-success">{at("Permission: {ref}", { ref: r.permissionRef })}</p> : null}
    </div>
  );
}

function RightsDialog({ r }: { r: AssetRow }) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [rights, setRights] = useState<string>(r.rightsOverride ?? "");
  const [ref, setRef] = useState(r.permissionRef ?? "");
  const [notes, setNotes] = useState(r.notes ?? "");
  const { run, busy, errors } = useMutation();
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <ShieldCheck className="size-3.5" /> {at("Rights")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={at("Rights for {name}", { name: r.entityName })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {at("Cancel")}
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                const ok = await run(
                  () => api(`/api/admin/assets/${r.id}`, { method: "PATCH", json: { rightsOverride: rights || null, permissionRef: ref || null, notes: notes || null } }),
                  at("Saved"),
                );
                if (ok) setOpen(false);
              }}
            >
              {at("Save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            {at("Detected automatically: {rights}", { rights: at(RIGHTS_LABEL[r.rights]) })}. {at("Blocking removes the image everywhere and stops data imports from bringing it back.")}
          </p>
          <Field label={at("Rights decision")} htmlFor={`ar-${r.id}`}>
            <Select id={`ar-${r.id}`} value={rights} onChange={(e) => setRights(e.target.value)}>
              <option value="">{at("Automatic")}</option>
              {(Object.keys(RIGHTS_LABEL) as Rights[]).map((k) => (
                <option key={k} value={k}>
                  {at(RIGHTS_LABEL[k])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={at("Permission reference")} htmlFor={`ap-${r.id}`} hint={at("Contract, licence e-mail or agreement number. Required for Licensed.")} error={errors.permissionRef}>
            <Input id={`ap-${r.id}`} value={ref} onChange={(e) => setRef(e.target.value)} maxLength={500} />
          </Field>
          <Field label={at("Notes")} htmlFor={`an-${r.id}`}>
            <Textarea id={`an-${r.id}`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </Field>
        </div>
      </Modal>
    </>
  );
}

type Candidate = { qid: string; label: string; description: string | null; thumbUrl: string; sourceUrl: string; author: string | null; license: string; matchesSport: boolean };

function WikimediaDialog({ r }: { r: AssetRow }) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(r.entityName);
  const [items, setItems] = useState<Candidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { run, busy } = useMutation();

  const search = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Candidate[]>(`/api/admin/assets/${r.id}/wikimedia?q=${encodeURIComponent(q)}`);
      setItems(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : at("Request failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setOpen(true);
          if (!items) void search();
        }}
      >
        <ImageDown className="size-3.5" /> {at("Find licensed image")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={at("Wikimedia Commons: {name}", { name: r.entityName })} size="lg">
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            {at("Only freely licensed files linked from Wikidata are listed. Check that the description matches this exact person, club or competition before importing; nothing is attached automatically.")}
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <Input value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} aria-label={at("Search")} />
            <Button type="submit" variant="secondary" loading={loading}>
              {at("Search")}
            </Button>
          </form>
          {error ? <p className="text-danger">{error}</p> : null}
          {loading && !items ? <Spinner /> : null}
          {items && !items.length ? <p className="text-muted">{at("No freely licensed image found. The placeholder stays until an official file with permission is uploaded.")}</p> : null}
          <ul className="space-y-3">
            {items?.map((c) => (
              <li key={c.qid} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line p-3">
                <EntityImage src={c.thumbUrl} name={c.label} variant={r.kind === "ATHLETE_PHOTO" ? "photo" : "crest"} className="size-16" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">
                    {c.label} <span className="font-mono text-xs text-subtle">{c.qid}</span> {c.matchesSport ? <Pill tone="success">{at("Sport matches")}</Pill> : <Pill tone="warning">{at("Check sport")}</Pill>}
                  </p>
                  <p className="text-xs text-muted">{c.description ?? "—"}</p>
                  <p className="text-xs text-subtle">
                    {c.license}
                    {c.author ? ` · ${c.author}` : ""} ·{" "}
                    <a href={c.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-accent-300 hover:underline">
                      Commons
                    </a>
                  </p>
                </div>
                <Button
                  size="sm"
                  loading={busy}
                  onClick={async () => {
                    const ok = await run(() => api(`/api/admin/assets/${r.id}/wikimedia`, { method: "POST", json: { qid: c.qid } }), at("Image imported with its licence and author"));
                    if (ok) setOpen(false);
                  }}
                >
                  {at("Import")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </>
  );
}

export function AssetTable({ rows, canRights, canImport }: { rows: AssetRow[]; canRights: boolean; canImport: boolean }) {
  const { at } = useAdminT();
  return (
    <Table head={[at("Entity"), at("Type"), at("Status"), at("Rights"), at("Source and licence"), ""]} empty={at("No assets match. Press Re-check all to build the registry.")}>
      {rows.map((r) => (
        <tr key={r.id}>
          <Td>
            <div className="flex items-center gap-3">
              {r.kind === "SPORT_IMAGE" && r.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.url} alt="" className="h-10 w-16 rounded-[var(--radius-sm)] object-cover" />
              ) : (
                <EntityImage src={r.effectiveRights === "BLOCKED" ? null : r.url} name={r.entityName} variant={r.kind === "ATHLETE_PHOTO" ? "photo" : "crest"} className="size-10" textClassName="text-xs" />
              )}
              <div>
                <p className="font-semibold text-white">{r.entityName}</p>
                <p className="text-xs text-subtle">{r.sportSlug}</p>
              </div>
            </div>
          </Td>
          <Td className="text-xs">{at(KIND_LABEL[r.kind])}</Td>
          <Td>
            <State r={r} />
            <p className="mt-1 whitespace-nowrap text-[11px] text-subtle">
              <When iso={r.checkedAt} />
            </p>
          </Td>
          <Td>
            <Pill tone={RIGHTS_TONE[r.effectiveRights]}>{at(RIGHTS_LABEL[r.effectiveRights])}</Pill>
          </Td>
          <Td>
            <Source r={r} />
          </Td>
          <Td>
            <div className="flex flex-col items-end gap-1">
              {canImport && r.kind !== "SPORT_IMAGE" ? <WikimediaDialog r={r} /> : null}
              {canRights && (r.url || r.rightsOverride) ? <RightsDialog r={r} /> : null}
            </div>
          </Td>
        </tr>
      ))}
    </Table>
  );
}
