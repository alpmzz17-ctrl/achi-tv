"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { ConfirmButton, ImageField, Pill, SearchFilter, Table, Td, useMutation, useUrlFilters } from "./kit";
import { useAdminT } from "./admin-i18n";
import { msg } from "@/lib/i18n/admin";

export type CatalogKind = "competitions" | "teams" | "athletes";
export type CatalogRow = { id: string; slug: string; name: string; shortName: string | null; country: string | null; season: string | null; sportId: string; sportName: string; imageId: string | null; imageUrl: string | null; isActive: boolean; usage: number };

const LABEL: Record<CatalogKind, string> = { competitions: msg("Competitions"), teams: msg("Teams"), athletes: msg("Athletes") };
const TEXT: Record<CatalogKind, { search: string; add: string; empty: string; edit: string; unfollow: string }> = {
  competitions: { search: msg("Search competitions…"), add: msg("New competition"), empty: msg("No competitions yet."), edit: msg("New competition"), unfollow: msg("Events keep the name “{name}” as plain text, but followers lose this competition from their favorites.") },
  teams: { search: msg("Search teams…"), add: msg("New team"), empty: msg("No teams yet."), edit: msg("New team"), unfollow: msg("Events keep the name “{name}” as plain text, but followers lose this team from their favorites.") },
  athletes: { search: msg("Search athletes…"), add: msg("New athlete"), empty: msg("No athletes yet."), edit: msg("New athlete"), unfollow: msg("Events keep the name “{name}” as plain text, but followers lose this athlete from their favorites.") },
};

export function CatalogTabs({ kind }: { kind: CatalogKind }) {
  const { at } = useAdminT();
  return (
    <div className="mb-4 flex gap-1 border-b border-line" role="tablist">
      {(Object.keys(LABEL) as CatalogKind[]).map((k) => (
        <Link key={k} href={`/admin/catalog?kind=${k}`} role="tab" aria-selected={k === kind} className={cn("-mb-px border-b-2 px-4 py-2 text-sm font-semibold", k === kind ? "border-accent text-white" : "border-transparent text-muted hover:text-fg")}>
          {at(LABEL[k])}
        </Link>
      ))}
    </div>
  );
}

export function CatalogManager({ kind, rows, sports }: { kind: CatalogKind; rows: CatalogRow[]; sports: { id: string; name: string }[] }) {
  const { params, set } = useUrlFilters();
  const { run } = useMutation();
  const { at, t } = useAdminT();
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchFilter placeholder={at(TEXT[kind].search)} />
        <Select value={params.get("sportId") ?? ""} onChange={(e) => set({ sportId: e.target.value })} className="w-44" aria-label={t.common.sport}>
          <option value="">{t.common.allSports}</option>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <CatalogForm kind={kind} sports={sports}>
          <Plus className="size-4" /> {at(TEXT[kind].add)}
        </CatalogForm>
      </div>
      <Table head={[at("Name"), t.common.sport, at("Country"), kind === "competitions" ? t.admin.events : at("Appearances"), ""]} empty={at(TEXT[kind].empty)}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td>
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-700 text-xs font-bold text-muted">
                  {r.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.imageUrl} alt="" className="size-full object-cover" />
                  ) : (
                    (r.shortName ?? r.name).slice(0, 3).toUpperCase()
                  )}
                </span>
                <div>
                  <p className="font-semibold text-white">{r.name}</p>
                  <p className="text-xs text-subtle">
                    /{r.slug}
                    {r.season ? ` · ${r.season}` : ""}
                  </p>
                </div>
                {kind === "competitions" && !r.isActive ? <Pill>{at("inactive")}</Pill> : null}
              </div>
            </Td>
            <Td>{r.sportName}</Td>
            <Td>{r.country ?? "—"}</Td>
            <Td className="tabular-nums">{r.usage}</Td>
            <Td>
              <div className="flex justify-end gap-1.5">
                <CatalogForm kind={kind} sports={sports} initial={r}>
                  <Pencil className="size-3.5" /> {at("Edit")}
                </CatalogForm>
                <ConfirmButton
                  title={at("Delete {name}?", { name: r.name })}
                  body={at(TEXT[kind].unfollow, { name: r.name })}
                  confirmLabel={at("Delete")}
                  onConfirm={() => run(() => api(`/api/admin/catalog/${kind}/${r.id}`, { method: "DELETE" }), at("Deleted"))}
                >
                  {at("Delete")}
                </ConfirmButton>
              </div>
            </Td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function CatalogForm({ kind, sports, initial, children }: { kind: CatalogKind; sports: { id: string; name: string }[]; initial?: CatalogRow; children: React.ReactNode }) {
  const { at, t } = useAdminT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(
    initial ?? { id: "", slug: "", name: "", shortName: null, country: null, season: null, sportId: sports[0]?.id ?? "", sportName: "", imageId: null, imageUrl: null, isActive: true, usage: 0 },
  );
  const { run, busy, errors } = useMutation();
  const save = async () => {
    const common = { name: v.name, slug: v.slug || undefined, country: v.country || null, sportId: v.sportId };
    const body =
      kind === "competitions"
        ? { ...common, shortName: v.shortName || null, season: v.season || null, logoId: v.imageId, isActive: v.isActive }
        : kind === "teams"
          ? { ...common, shortName: v.shortName || null, logoId: v.imageId }
          : { ...common, photoId: v.imageId };
    const r = await run(() => (initial ? api(`/api/admin/catalog/${kind}/${initial.id}`, { method: "PUT", json: body }) : api(`/api/admin/catalog/${kind}`, { method: "POST", json: body })), at("Saved"));
    if (r) setOpen(false);
  };
  return (
    <>
      <Button size="sm" variant={initial ? "ghost" : "primary"} onClick={() => setOpen(true)} className={initial ? "" : "h-10"}>
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={initial ? at("Edit {name}", { name: initial.name }) : at(TEXT[kind].edit)}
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={at("Name")} htmlFor="cat-name" error={errors.name} className="sm:col-span-2">
            <Input id="cat-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field label={t.common.sport} htmlFor="cat-sport" error={errors.sportId}>
            <Select id="cat-sport" value={v.sportId} onChange={(e) => setV({ ...v, sportId: e.target.value })}>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={at("Country")} htmlFor="cat-country">
            <Input id="cat-country" value={v.country ?? ""} onChange={(e) => setV({ ...v, country: e.target.value })} />
          </Field>
          {kind !== "athletes" ? (
            <Field label={at("Short name")} htmlFor="cat-short" hint={at("Shown on compact cards")}>
              <Input id="cat-short" value={v.shortName ?? ""} onChange={(e) => setV({ ...v, shortName: e.target.value })} maxLength={40} />
            </Field>
          ) : null}
          {kind === "competitions" ? (
            <Field label={at("Season")} htmlFor="cat-season">
              <Input id="cat-season" value={v.season ?? ""} onChange={(e) => setV({ ...v, season: e.target.value })} placeholder="2026/27" />
            </Field>
          ) : null}
          <Field label={at("Slug")} htmlFor="cat-slug" hint={at("Empty = generated from the name")} error={errors.slug}>
            <Input id="cat-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} />
          </Field>
          <div className="sm:col-span-2">
            <ImageField label={kind === "athletes" ? at("Photo") : at("Logo")} value={{ id: v.imageId, url: v.imageUrl }} onChange={(img) => setV({ ...v, imageId: img.id, imageUrl: img.url })} />
          </div>
          {kind === "competitions" ? (
            <div className="sm:col-span-2">
              <Switch checked={v.isActive} onChange={(on) => setV({ ...v, isActive: on })} label={at("Active")} />
            </div>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
