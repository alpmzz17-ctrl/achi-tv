import type { z } from "zod";
import { prisma } from "../db";
import { cached, invalidate, CacheNS } from "../cache";
import { Errors } from "../http";
import type { Prisma } from "@/generated/prisma/client";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import type { bannerInput, contentPageInput, settingsInput, takedownSchema, takedownUpdate } from "../validation";
import { audit } from "./audit";
import { getSetting, setSetting, SETTING_DEFAULTS, type FooterLink, type SocialLink } from "./settings";

type Actor = { id: string; ip?: string | null };

// ───────────── static pages ─────────────

export const STATIC_PAGE_SLUGS = ["about", "contact", "terms", "privacy", "copyright", "providers"] as const;

export async function getPage(slug: string, locale: Locale) {
  return cached(CacheNS.content, `page:${slug}:${locale}`, 120, async () => {
    const p = await prisma.contentPage.findUnique({ where: { slug } });
    if (!p || !p.isPublished) return null;
    return { slug: p.slug, title: pickLocalized(p.title, locale), body: pickLocalized(p.body, locale), updatedAt: p.updatedAt.toISOString() };
  });
}

export async function listPages() {
  const rows = await prisma.contentPage.findMany({ orderBy: { slug: "asc" } });
  return rows.map((p) => ({ id: p.id, slug: p.slug, title: p.title, body: p.body, isPublished: p.isPublished, updatedAt: p.updatedAt.toISOString() }));
}

export async function savePage(slug: string, input: z.infer<typeof contentPageInput>, actor: Actor) {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) throw Errors.badRequest("Invalid page slug");
  const p = await prisma.contentPage.upsert({
    where: { slug },
    create: { slug, title: input.title, body: input.body, isPublished: input.isPublished },
    update: { title: input.title, body: input.body, isPublished: input.isPublished },
  });
  await invalidate(CacheNS.content);
  await audit({ actorId: actor.id, action: "page.save", entityType: "ContentPage", entityId: p.id, summary: slug, ip: actor.ip });
  return p;
}

// ───────────── banners ─────────────

export async function activeBanners(placement: "HOME_TOP" | "HOME_MIDDLE") {
  return cached(CacheNS.content, `banners:${placement}`, 60, async () => {
    const now = new Date();
    const rows = await prisma.banner.findMany({
      where: {
        placement,
        isActive: true,
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      include: { image: true },
      orderBy: { sortOrder: "asc" },
      take: 6,
    });
    return rows.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, ctaLabel: b.ctaLabel, ctaUrl: b.ctaUrl, imageUrl: b.image?.url ?? null }));
  });
}

export async function listBanners() {
  const rows = await prisma.banner.findMany({ include: { image: true }, orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] });
  return rows.map((b) => ({ ...b, imageUrl: b.image?.url ?? null, startsAt: b.startsAt?.toISOString() ?? null, endsAt: b.endsAt?.toISOString() ?? null, createdAt: b.createdAt.toISOString(), updatedAt: b.updatedAt.toISOString(), image: undefined }));
}

export async function saveBanner(id: string | null, input: z.infer<typeof bannerInput>, actor: Actor) {
  const data = { ...input, subtitle: input.subtitle ?? null, ctaLabel: input.ctaLabel ?? null, ctaUrl: safeLink(input.ctaUrl), imageId: input.imageId ?? null, startsAt: input.startsAt ?? null, endsAt: input.endsAt ?? null };
  const b = id ? await prisma.banner.update({ where: { id }, data }) : await prisma.banner.create({ data });
  await invalidate(CacheNS.content);
  await audit({ actorId: actor.id, action: id ? "banner.update" : "banner.create", entityType: "Banner", entityId: b.id, summary: b.title, ip: actor.ip });
  return b;
}

export async function deleteBanner(id: string, actor: Actor) {
  await prisma.banner.delete({ where: { id } });
  await invalidate(CacheNS.content);
  await audit({ actorId: actor.id, action: "banner.delete", entityType: "Banner", entityId: id, ip: actor.ip });
}

/** Only relative paths or http(s) links are accepted (no javascript: URLs). */
export function safeLink(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = url.trim();
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  if (/^https?:\/\//i.test(u)) return u;
  throw Errors.unprocessable("Links must be relative paths or http(s) URLs");
}

// ───────────── site settings ─────────────

export async function siteSettings() {
  const [hero, footerLinks, socialLinks, playbackRequireAuth, contactEmail] = await Promise.all([
    getSetting("home.hero", SETTING_DEFAULTS["home.hero"]),
    getSetting<FooterLink[]>("footer.links", SETTING_DEFAULTS["footer.links"]),
    getSetting<SocialLink[]>("social.links", SETTING_DEFAULTS["social.links"]),
    getSetting<boolean>("playback.requireAuth", false),
    getSetting<string>("contact.email", ""),
  ]);
  return { hero, footerLinks, socialLinks, playbackRequireAuth, contactEmail };
}

export async function saveSettings(input: z.infer<typeof settingsInput>, actor: Actor) {
  if (input.hero) {
    if (input.hero.mode === "event" && input.hero.eventId && !(await prisma.event.count({ where: { id: input.hero.eventId, deletedAt: null } }))) {
      throw Errors.unprocessable("Unknown hero event");
    }
    await setSetting("home.hero", input.hero, actor.id);
  }
  if (input.footerLinks) await setSetting("footer.links", input.footerLinks.map((l) => ({ label: l.label, url: safeLink(l.url) })), actor.id);
  if (input.socialLinks) await setSetting("social.links", input.socialLinks, actor.id);
  if (input.playbackRequireAuth !== undefined) await setSetting("playback.requireAuth", input.playbackRequireAuth, actor.id);
  if (input.contactEmail !== undefined) await setSetting("contact.email", input.contactEmail, actor.id);
  await audit({ actorId: actor.id, action: "settings.update", entityType: "SystemSetting", summary: Object.keys(input).join(", "), ip: actor.ip });
  return siteSettings();
}

// ───────────── takedown requests ─────────────

export async function createTakedown(input: z.infer<typeof takedownSchema>) {
  const { sworn: _sworn, ...data } = input;
  return prisma.takedownRequest.create({ data: { ...data, organization: data.organization || null } });
}

export async function listTakedowns(status?: string) {
  const rows = await prisma.takedownRequest.findMany({
    where: status ? { status: status as Prisma.EnumTakedownStatusFilter["equals"] } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((t) => ({ ...t, createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString(), resolvedAt: t.resolvedAt?.toISOString() ?? null }));
}

export async function updateTakedown(id: string, input: z.infer<typeof takedownUpdate>, actor: Actor) {
  const t = await prisma.takedownRequest.update({
    where: { id },
    data: { status: input.status, notes: input.notes ?? null, resolvedAt: ["RESOLVED", "REJECTED"].includes(input.status) ? new Date() : null },
  });
  await audit({ actorId: actor.id, action: `takedown.${input.status.toLowerCase()}`, entityType: "TakedownRequest", entityId: id, summary: t.infringingUrl, ip: actor.ip });
  return t;
}
