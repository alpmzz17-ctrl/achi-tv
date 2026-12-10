import { AdminHeader, Pager, StatCard } from "@/components/admin/kit";
import { AssetFilters, AssetTable, RecheckButton, type AssetRow } from "@/components/admin/assets";
import { ASSET_KIND_LABEL as KIND_LABEL, ASSET_KINDS } from "@/components/admin/asset-kinds";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { assetSummary, listAssetRecords, type AssetFilter } from "@/server/services/admin/assets";
import { getAdminI18n } from "@/server/admin-i18n";
import type { AssetKind } from "@/generated/prisma/client";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Logos and images") };
}
const PAGE_SIZE = 50;
const KINDS: AssetKind[] = ASSET_KINDS;
const FILTERS: AssetFilter[] = ["ok", "broken", "placeholder", "uncleared", "open", "blocked"];

export default async function AssetsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePagePermission("events:read");
  const sp = await searchParams;
  const { at } = await getAdminI18n();
  const kind = KINDS.includes(sp.kind as AssetKind) ? (sp.kind as AssetKind) : undefined;
  const filter = FILTERS.includes(sp.filter as AssetFilter) ? (sp.filter as AssetFilter) : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const [list, summary] = await Promise.all([listAssetRecords({ kind, filter, q: sp.q?.slice(0, 100), page, pageSize: PAGE_SIZE }), assetSummary()]);
  const canWrite = hasPermission(user.permissions, "catalog:write");

  const rows: AssetRow[] = list.items.map((r) => ({ ...r, checkedAt: r.checkedAt?.toISOString() ?? null }));

  return (
    <>
      <AdminHeader
        title={at("Logos and images")}
        description={at(
          "Central registry of every crest, competition logo, athlete photo and sport image: where it comes from, its provider id, licence basis and whether it loads. Entities without an authentic image show the neutral initials placeholder.",
        )}
        actions={canWrite ? <RecheckButton /> : undefined}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {KINDS.map((k) => {
          const s = summary[k] ?? { total: 0, ok: 0, broken: 0, placeholder: 0, uncleared: 0, open: 0, blocked: 0 };
          return (
            <StatCard
              key={k}
              label={at(KIND_LABEL[k])}
              value={`${s.ok}/${s.total}`}
              tone={s.broken ? "danger" : undefined}
              hint={at("{placeholder} placeholders · {broken} broken · {uncleared} without permission", { placeholder: s.placeholder, broken: s.broken, uncleared: s.uncleared })}
            />
          );
        })}
      </div>
      <AssetFilters />
      <AssetTable rows={rows} canRights={hasPermission(user.permissions, "takedown:manage")} canImport={canWrite && hasPermission(user.permissions, "media:upload")} />
      <Pager page={page} pageSize={PAGE_SIZE} total={list.total} />
    </>
  );
}
