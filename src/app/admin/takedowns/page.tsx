import { AdminHeader } from "@/components/admin/kit";
import { TakedownCard, TakedownFilter } from "@/components/admin/takedowns";
import { requirePagePermission } from "@/server/auth/current-user";
import { listTakedowns } from "@/server/services/content";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Takedown requests") };
}
const STATUSES = ["RECEIVED", "IN_REVIEW", "RESOLVED", "REJECTED"];

export default async function TakedownsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePagePermission("takedown:manage");
  const sp = await searchParams;
  const { at } = await getAdminI18n();
  const status = sp.status && STATUSES.includes(sp.status) ? sp.status : undefined;
  const items = await listTakedowns(status);
  return (
    <>
      <AdminHeader
        title={at("Takedown requests")}
        description={at("Copyright notices submitted through /takedown. Disable the affected stream source first, then resolve the request and reply to the claimant.")}
        actions={<TakedownFilter />}
      />
      {items.length ? (
        <div className="space-y-4">
          {items.map((t) => (
            <TakedownCard key={t.id} t={t as Parameters<typeof TakedownCard>[0]["t"]} />
          ))}
        </div>
      ) : (
        <p className="surface p-10 text-center text-sm text-muted">{status ? at("No takedown requests with this status.") : at("No takedown requests.")}</p>
      )}
    </>
  );
}
