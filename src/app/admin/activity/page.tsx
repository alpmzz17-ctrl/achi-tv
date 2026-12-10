import { AdminHeader, Pager, SearchFilter, Table, Td, When } from "@/components/admin/kit";
import { requirePagePermission } from "@/server/auth/current-user";
import { activityLog } from "@/server/services/admin/analytics";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).t.admin.activity };
}
const PAGE_SIZE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePagePermission("audit:read");
  const sp = await searchParams;
  const { at, t } = await getAdminI18n();
  const page = Math.max(1, Number(sp.page) || 1);
  const action = sp.q?.slice(0, 60) || undefined;
  const { items, total } = await activityLog({ page, pageSize: PAGE_SIZE, action });
  return (
    <>
      <AdminHeader title={t.admin.activity} description={at("Every administrative change is recorded with actor, target and IP. Entries cannot be edited or deleted from the dashboard.")} />
      <div className="mb-4 flex">
        <SearchFilter placeholder={at("Filter by action, e.g. event. or user.suspend")} />
      </div>
      <Table head={[at("When"), at("Actor"), at("Action"), at("Target"), "IP"]} empty={at("No activity recorded.")}>
        {items.map((a) => (
          <tr key={a.id}>
            <Td className="whitespace-nowrap text-xs"><When iso={a.createdAt} /></Td>
            <Td>{a.actor}</Td>
            <Td>
              <span className="font-mono text-xs text-accent-300">{a.action}</span>
            </Td>
            <Td className="max-w-md">
              <p className="truncate">{a.summary ?? "—"}</p>
              <p className="truncate font-mono text-[11px] text-subtle">
                {a.entityType}
                {a.entityId ? ` · ${a.entityId}` : ""}
              </p>
            </Td>
            <Td className="font-mono text-xs text-muted">{a.ip ?? "—"}</Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pageSize={PAGE_SIZE} total={total} />
    </>
  );
}
