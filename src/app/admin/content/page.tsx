import { AdminHeader } from "@/components/admin/kit";
import { BannersEditor, FooterLinksEditor, HeroEditor, PagesEditor } from "@/components/admin/content-editors";
import { requirePagePermission } from "@/server/auth/current-user";
import { listBanners, listPages, siteSettings } from "@/server/services/content";
import { prisma } from "@/server/db";
import { OPEN_STATUSES } from "@/lib/status";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).t.admin.content };
}

/** Normalizes a stored localized JSON value to { uz, tr, en, ru } strings. */
function toL(v: unknown) {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : "");
  return { uz: s("uz"), tr: s("tr"), en: s("en"), ru: s("ru") };
}

export default async function ContentPage() {
  await requirePagePermission("content:write");
  const { at, t } = await getAdminI18n();
  const [settings, banners, pages, events] = await Promise.all([
    siteSettings(),
    listBanners(),
    listPages(),
    prisma.event.findMany({ where: { deletedAt: null, isPublished: true, status: { in: [...OPEN_STATUSES] } }, select: { id: true, title: true }, orderBy: { startsAt: "asc" }, take: 100 }),
  ]);
  type Editor<T extends (...a: never[]) => unknown> = Parameters<T>[0];
  return (
    <>
      <AdminHeader title={t.admin.content} description={at("Homepage hero and banners, footer links, and the legal and information pages in all four languages.")} />
      <div className="grid gap-6 xl:grid-cols-2">
        <HeroEditor hero={settings.hero as Editor<typeof HeroEditor>["hero"]} events={events} />
        <FooterLinksEditor links={settings.footerLinks} />
      </div>
      <div className="mt-6">
        <BannersEditor banners={banners as Editor<typeof BannersEditor>["banners"]} />
      </div>
      <div className="mt-6">
        <PagesEditor pages={pages.map((p) => ({ slug: p.slug, title: toL(p.title), body: toL(p.body), isPublished: p.isPublished, updatedAt: p.updatedAt }))} />
      </div>
    </>
  );
}
