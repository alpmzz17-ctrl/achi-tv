import { AdminHeader, Pager } from "@/components/admin/kit";
import { CatalogManager, CatalogTabs, type CatalogKind, type CatalogRow } from "@/components/admin/catalog-manager";
import { requirePagePermission } from "@/server/auth/current-user";
import { listAdminCategories, listCatalog } from "@/server/services/admin/catalog";
import { pickLocalized } from "@/lib/i18n/config";

export const metadata = { title: "Teams & athletes" };
const PAGE_SIZE = 50;

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePagePermission("catalog:write");
  const sp = await searchParams;
  const kind: CatalogKind = sp.kind === "teams" || sp.kind === "athletes" ? sp.kind : "competitions";
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.slice(0, 100);
  const sportId = sp.sportId && /^[\w-]{1,64}$/.test(sp.sportId) ? sp.sportId : undefined;
  const [categories, result] = await Promise.all([listAdminCategories(), listCatalog(kind, { q, sportId, page, pageSize: PAGE_SIZE })]);
  const sports = categories.map((c) => ({ id: c.id, name: pickLocalized(c.names, "en") }));
  const sportName = new Map(sports.map((s) => [s.id, s.name]));

  const rows: CatalogRow[] = result.items.map((it) => {
    const r = it as typeof it & { shortName?: string | null; season?: string | null; isActive?: boolean; logo?: { id: string; url: string } | null; photo?: { id: string; url: string } | null; _count: { events?: number; participants?: number } };
    const img = r.logo ?? r.photo ?? null;
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      shortName: r.shortName ?? null,
      country: r.country ?? null,
      season: r.season ?? null,
      sportId: r.sportId,
      sportName: sportName.get(r.sportId) ?? "—",
      imageId: img?.id ?? null,
      imageUrl: img?.url ?? null,
      isActive: r.isActive ?? true,
      usage: r._count.events ?? r._count.participants ?? 0,
    };
  });

  return (
    <>
      <AdminHeader title="Teams & athletes" description="Competitions, teams and athletes that events reference and fans can follow." />
      <CatalogTabs kind={kind} />
      <CatalogManager key={kind} kind={kind} rows={rows} sports={sports} />
      <Pager page={page} pageSize={PAGE_SIZE} total={result.total} />
    </>
  );
}
