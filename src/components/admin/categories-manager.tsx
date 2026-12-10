"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { SportIcon, SPORT_ICON_KEYS } from "@/components/sport-icon";
import { api } from "@/lib/api-client";
import { ConfirmButton, ImageField, Pill, useMutation } from "./kit";

type Names = { uz: string; tr: string; en: string; ru?: string };
type Category = { id: string; slug: string; names: Names; icon: string; accent: string | null; imageId: string | null; imageUrl: string | null; sortOrder: number; isActive: boolean; counts: { events: number; competitions: number; teams: number; athletes: number } };

export function CategoriesManager({ categories }: { categories: Category[] }) {
  const [order, setOrder] = useState(categories);
  const [dirty, setDirty] = useState(false);
  const { run, busy } = useMutation();
  useEffect(() => {
    setOrder(categories);
    setDirty(false);
  }, [categories]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
    setDirty(true);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">The order here is the order of sport chips and navigation on the site, the Mini App and the bot.</p>
        <div className="flex gap-2">
          {dirty ? (
            <Button variant="secondary" loading={busy} onClick={() => void run(() => api("/api/admin/categories/reorder", { method: "POST", json: { ids: order.map((c) => c.id) } }), "Order saved")}>
              Save order
            </Button>
          ) : null}
          <CategoryForm>
            <Plus className="size-4" /> New category
          </CategoryForm>
        </div>
      </div>
      <ul className="surface divide-y divide-line">
        {order.map((c, i) => {
          const used = c.counts.events + c.counts.competitions + c.counts.teams + c.counts.athletes;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex flex-col">
                <button type="button" className="text-muted hover:text-fg disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.names.en} up`}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" className="text-muted hover:text-fg disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move ${c.names.en} down`}>
                  <ArrowDown className="size-4" />
                </button>
              </div>
              <span className="flex size-10 items-center justify-center rounded-[var(--radius-md)]" style={{ background: `${c.accent ?? "#2f7bff"}26`, color: c.accent ?? "#2f7bff" }}>
                <SportIcon icon={c.icon} className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white">
                  {c.names.en} <span className="font-normal text-muted">· {c.names.uz} · {c.names.tr}{c.names.ru ? ` · ${c.names.ru}` : ""}</span>
                </p>
                <p className="text-xs text-subtle">
                  /{c.slug} · {c.counts.events} events · {c.counts.competitions} competitions · {c.counts.teams} teams · {c.counts.athletes} athletes
                </p>
              </div>
              {!c.isActive ? <Pill>hidden</Pill> : null}
              <CategoryForm initial={c}>
                <Pencil className="size-3.5" /> Edit
              </CategoryForm>
              <ConfirmButton
                title="Delete category?"
                body={used ? "This category is in use. Hide it instead, or move its events, competitions, teams and athletes first." : `“${c.names.en}” will be deleted.`}
                confirmLabel="Delete"
                disabled={used > 0}
                onConfirm={() => run(() => api(`/api/admin/categories/${c.id}`, { method: "DELETE" }), "Category deleted")}
              >
                Delete
              </ConfirmButton>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function CategoryForm({ initial, children }: { initial?: Category; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const blank = { slug: "", names: { uz: "", tr: "", en: "", ru: "" } as Names, icon: "trophy", accent: "#2f7bff", imageId: null as string | null, imageUrl: null as string | null, sortOrder: 0, isActive: true };
  const [v, setV] = useState(initial ? { ...initial, accent: initial.accent ?? "#2f7bff" } : blank);
  const { run, busy, errors } = useMutation();
  const save = async () => {
    const body = { slug: v.slug, names: v.names, icon: v.icon, accent: v.accent || null, imageId: v.imageId, sortOrder: v.sortOrder, isActive: v.isActive };
    const r = await run(() => (initial ? api(`/api/admin/categories/${initial.id}`, { method: "PUT", json: body }) : api("/api/admin/categories", { method: "POST", json: body })), "Category saved");
    if (r) setOpen(false);
  };
  return (
    <>
      <Button size="sm" variant={initial ? "ghost" : "primary"} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={initial ? `Edit ${initial.names.en}` : "New sport category"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {(["uz", "tr", "en", "ru"] as const).map((l) => (
            <Field key={l} label={`Name (${l})`} htmlFor={`cat-${l}`} error={errors[`names.${l}`]}>
              <Input id={`cat-${l}`} value={v.names[l] ?? ""} onChange={(e) => setV({ ...v, names: { ...v.names, [l]: e.target.value } })} />
            </Field>
          ))}
          <Field label="Slug" htmlFor="cat-slug" error={errors.slug} hint="Used in /sport/…">
            <Input id="cat-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} />
          </Field>
          <Field label="Icon" htmlFor="cat-icon">
            <Select id="cat-icon" value={v.icon} onChange={(e) => setV({ ...v, icon: e.target.value })}>
              {[...new Set([...SPORT_ICON_KEYS, "trophy", v.icon])].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Accent colour" htmlFor="cat-accent" error={errors.accent}>
            <div className="flex gap-2">
              <input type="color" value={v.accent ?? "#2f7bff"} onChange={(e) => setV({ ...v, accent: e.target.value })} className="h-10 w-12 cursor-pointer rounded border border-line-strong bg-transparent" aria-label="Pick accent colour" />
              <Input id="cat-accent" value={v.accent ?? ""} onChange={(e) => setV({ ...v, accent: e.target.value })} />
            </div>
          </Field>
          <div className="sm:col-span-3">
            <ImageField label="Category image" value={{ id: v.imageId, url: v.imageUrl }} onChange={(img) => setV({ ...v, imageId: img.id, imageUrl: img.url })} />
          </div>
          <div className="sm:col-span-3">
            <Switch checked={v.isActive} onChange={(on) => setV({ ...v, isActive: on })} label="Visible" description="Hidden categories disappear from navigation; their events stay accessible by link." />
          </div>
        </div>
      </Modal>
    </>
  );
}
