"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { ConfirmButton, ImageField, Panel, Pill, When, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";
import { pickLocalized } from "@/lib/i18n/config";

type L = { uz: string; tr: string; en: string; ru?: string };
const LOCALES = [
  ["uz", "Oʻzbekcha"],
  ["tr", "Türkçe"],
  ["en", "English"],
  ["ru", "Русский"],
] as const;

// ───────────── hero ─────────────

export function HeroEditor({ hero, events }: { hero: { mode: "auto" | "event"; eventId: string | null }; events: { id: string; title: string }[] }) {
  const [v, setV] = useState(hero);
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  return (
    <Panel title={at("Homepage hero")}>
      <div className="grid gap-4">
        <Field label={at("Mode")} htmlFor="hero-mode" hint={at("Automatic shows the featured live event, then the next featured or upcoming event.")}>
          <Select id="hero-mode" value={v.mode} onChange={(e) => setV({ ...v, mode: e.target.value as "auto" | "event" })}>
            <option value="auto">{at("Automatic")}</option>
            <option value="event">{at("Pin a specific event")}</option>
          </Select>
        </Field>
        {v.mode === "event" ? (
          <Field label={at("Event")} htmlFor="hero-event">
            <Select id="hero-event" value={v.eventId ?? ""} onChange={(e) => setV({ ...v, eventId: e.target.value || null })}>
              <option value="">{at("Select…")}</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <div>
          <Button loading={busy} onClick={() => void run(() => api("/api/admin/settings", { method: "PUT", json: { hero: { mode: v.mode, eventId: v.mode === "event" ? v.eventId : null } } }), at("Hero saved"))}>
            {at("Save hero")}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

// ───────────── footer links ─────────────

export function FooterLinksEditor({ links }: { links: { label: string; url: string }[] }) {
  const [v, setV] = useState(links);
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  return (
    <Panel title={at("Footer links")} actions={<Button size="sm" variant="ghost" onClick={() => setV([...v, { label: "", url: "" }])}><Plus className="size-4" /> {at("Add")}</Button>}>
      <div className="space-y-2">
        {v.map((l, i) => (
          <div key={i} className="flex gap-2">
            <Input value={l.label} onChange={(e) => setV(v.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder={at("Label")} className="w-40" aria-label={at("Link label")} />
            <Input value={l.url} onChange={(e) => setV(v.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder={at("/pages/about or https://…")} aria-label={at("Link URL")} />
            <Button variant="ghost" size="icon" onClick={() => setV(v.filter((_, j) => j !== i))} aria-label={at("Remove link")}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        {v.length === 0 ? <p className="text-sm text-muted">{at("No extra footer links. Legal pages are always linked.")}</p> : null}
      </div>
      <Button className="mt-4" loading={busy} onClick={() => void run(() => api("/api/admin/settings", { method: "PUT", json: { footerLinks: v.filter((l) => l.label.trim() && l.url.trim()) } }), at("Footer links saved"))}>
        {at("Save links")}
      </Button>
    </Panel>
  );
}

// ───────────── banners ─────────────

type Banner = { id: string; title: string; subtitle: string | null; ctaLabel: string | null; ctaUrl: string | null; imageId: string | null; imageUrl: string | null; placement: "HOME_TOP" | "HOME_MIDDLE"; isActive: boolean; sortOrder: number; startsAt: string | null; endsAt: string | null };

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

export function BannersEditor({ banners }: { banners: Banner[] }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <Panel title={at("Banners")} actions={<BannerForm><Plus className="size-4" /> {at("New banner")}</BannerForm>}>
      {banners.length ? (
        <ul className="divide-y divide-line">
          {banners.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="h-12 w-20 shrink-0 overflow-hidden rounded bg-ink-700">
                {b.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.imageUrl} alt="" className="size-full object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{b.title}</p>
                <p className="text-xs text-muted">
                  {b.placement === "HOME_TOP" ? at("Top of homepage") : at("Middle of homepage")}
                  {b.startsAt || b.endsAt ? (
                    <>
                      {" · "}
                      {b.startsAt ? <When iso={b.startsAt} /> : at("now")} → {b.endsAt ? <When iso={b.endsAt} /> : at("no end")}
                    </>
                  ) : null}
                </p>
              </div>
              {!b.isActive ? <Pill>{at("inactive")}</Pill> : null}
              <BannerForm initial={b}>
                <Pencil className="size-3.5" /> {at("Edit")}
              </BannerForm>
              <ConfirmButton title={at("Delete banner?")} confirmLabel={at("Delete")} onConfirm={() => run(() => api(`/api/admin/content/banners/${b.id}`, { method: "DELETE" }), at("Banner deleted"))}>
                {at("Delete")}
              </ConfirmButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{at("No banners. The homepage simply omits the banner slots.")}</p>
      )}
    </Panel>
  );
}

function BannerForm({ initial, children }: { initial?: Banner; children: React.ReactNode }) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({
    title: initial?.title ?? "",
    subtitle: initial?.subtitle ?? "",
    ctaLabel: initial?.ctaLabel ?? "",
    ctaUrl: initial?.ctaUrl ?? "",
    image: { id: initial?.imageId ?? null, url: initial?.imageUrl ?? null },
    placement: initial?.placement ?? ("HOME_MIDDLE" as const),
    isActive: initial?.isActive ?? true,
    sortOrder: initial?.sortOrder ?? 0,
    startsAt: toLocalInput(initial?.startsAt ?? null),
    endsAt: toLocalInput(initial?.endsAt ?? null),
  });
  const { run, busy, errors } = useMutation();
  const save = async () => {
    const body = {
      title: v.title,
      subtitle: v.subtitle || null,
      ctaLabel: v.ctaLabel || null,
      ctaUrl: v.ctaUrl || null,
      imageId: v.image.id,
      placement: v.placement,
      isActive: v.isActive,
      sortOrder: v.sortOrder,
      startsAt: v.startsAt ? new Date(v.startsAt).toISOString() : null,
      endsAt: v.endsAt ? new Date(v.endsAt).toISOString() : null,
    };
    const r = await run(() => (initial ? api(`/api/admin/content/banners/${initial.id}`, { method: "PUT", json: body }) : api("/api/admin/content/banners", { method: "POST", json: body })), at("Banner saved"));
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
        title={initial ? at("Edit banner") : at("New banner")}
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
          <Field label={at("Title")} htmlFor="bn-title" error={errors.title} className="sm:col-span-2">
            <Input id="bn-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
          </Field>
          <Field label={at("Subtitle")} htmlFor="bn-sub" className="sm:col-span-2">
            <Input id="bn-sub" value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} />
          </Field>
          <Field label={at("Button label")} htmlFor="bn-cta">
            <Input id="bn-cta" value={v.ctaLabel} onChange={(e) => setV({ ...v, ctaLabel: e.target.value })} />
          </Field>
          <Field label={at("Button link")} htmlFor="bn-url" error={errors.ctaUrl}>
            <Input id="bn-url" value={v.ctaUrl} onChange={(e) => setV({ ...v, ctaUrl: e.target.value })} placeholder={at("/live or https://…")} />
          </Field>
          <Field label={at("Placement")} htmlFor="bn-place">
            <Select id="bn-place" value={v.placement} onChange={(e) => setV({ ...v, placement: e.target.value as Banner["placement"] })}>
              <option value="HOME_TOP">{at("Top of homepage")}</option>
              <option value="HOME_MIDDLE">{at("Middle of homepage")}</option>
            </Select>
          </Field>
          <Field label={at("Order")} htmlFor="bn-order">
            <Input id="bn-order" type="number" min={0} max={1000} value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Number(e.target.value) || 0 })} />
          </Field>
          <Field label={at("Show from")} htmlFor="bn-from" hint={at("Your local time; empty = immediately")}>
            <Input id="bn-from" type="datetime-local" value={v.startsAt} onChange={(e) => setV({ ...v, startsAt: e.target.value })} />
          </Field>
          <Field label={at("Show until")} htmlFor="bn-until" hint={at("Empty = no end")}>
            <Input id="bn-until" type="datetime-local" value={v.endsAt} onChange={(e) => setV({ ...v, endsAt: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <ImageField label={at("Banner image (wide, ~1600×600)")} value={v.image} onChange={(image) => setV({ ...v, image })} />
          </div>
          <div className="sm:col-span-2">
            <Switch checked={v.isActive} onChange={(on) => setV({ ...v, isActive: on })} label={at("Active")} />
          </div>
        </div>
      </Modal>
    </>
  );
}

// ───────────── static pages ─────────────

type Page = { slug: string; title: L; body: L; isPublished: boolean; updatedAt: string };

export function PagesEditor({ pages }: { pages: Page[] }) {
  const [slug, setSlug] = useState(pages[0]?.slug ?? "");
  const page = pages.find((p) => p.slug === slug);
  const { at, locale } = useAdminT();
  return (
    <Panel title={at("Pages")}>
      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="flex flex-wrap gap-1 lg:flex-col" aria-label={at("Pages")}>
          {pages.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => setSlug(p.slug)}
              className={cn("rounded-md px-3 py-2 text-left text-sm font-semibold", p.slug === slug ? "bg-accent/15 text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg")}
            >
              {pickLocalized(p.title, locale)}
              {!p.isPublished ? <span className="ml-2 text-xs font-normal text-subtle">{at("draft")}</span> : null}
            </button>
          ))}
        </nav>
        {page ? <PageForm key={page.slug} page={page} /> : <p className="text-sm text-muted">{at("No pages.")}</p>}
      </div>
    </Panel>
  );
}

function PageForm({ page }: { page: Page }) {
  const [locale, setLocale] = useState<(typeof LOCALES)[number][0]>("uz");
  const [v, setV] = useState({ title: page.title, body: page.body, isPublished: page.isPublished });
  const { run, busy, errors } = useMutation();
  const { at } = useAdminT();
  const langName = LOCALES.find(([l]) => l === locale)![1];
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" role="tablist">
          {LOCALES.map(([l, label]) => (
            <button key={l} type="button" role="tab" aria-selected={locale === l} onClick={() => setLocale(l)} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", locale === l ? "bg-white/10 text-white" : "text-muted hover:text-fg")}>
              {label}
              {!(v.body[l] ?? "").trim() ? <span className="ml-1 text-warning">•</span> : null}
            </button>
          ))}
        </div>
        <a href={`/pages/${page.slug}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-accent-300 hover:underline">
          {at("View")} /pages/{page.slug}
        </a>
      </div>
      <div className="grid gap-4">
        <Field label={`${at("Title")} · ${langName}`} htmlFor="pg-title" error={errors[`title.${locale}`]}>
          <Input id="pg-title" value={v.title[locale] ?? ""} onChange={(e) => setV({ ...v, title: { ...v.title, [locale]: e.target.value } })} />
        </Field>
        <Field label={`${at("Body")} · ${langName}`} htmlFor="pg-body" hint={at("Markdown: ## headings, - lists, **bold**, [links](https://…). Raw HTML is not rendered.")}>
          <Textarea id="pg-body" rows={18} value={v.body[locale] ?? ""} onChange={(e) => setV({ ...v, body: { ...v.body, [locale]: e.target.value } })} className="font-mono text-xs leading-relaxed" />
        </Field>
        <Switch checked={v.isPublished} onChange={(on) => setV({ ...v, isPublished: on })} label={at("Published")} />
        <div className="flex items-center gap-3">
          <Button loading={busy} onClick={() => void run(() => api(`/api/admin/content/pages/${page.slug}`, { method: "PUT", json: v }), at("Page saved"))}>
            {at("Save page")}
          </Button>
          <span className="text-xs text-subtle">{at("Last updated")} <When iso={page.updatedAt} /></span>
        </div>
      </div>
    </div>
  );
}
