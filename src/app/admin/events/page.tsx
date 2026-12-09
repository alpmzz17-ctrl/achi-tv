import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminHeader, Pager } from "@/components/admin/kit";
import { EventsTable, EventFilters } from "@/components/admin/events-table";
import { buttonClass } from "@/components/ui/button";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { adminEventListQuery } from "@/server/validation";
import { listAdminEvents } from "@/server/services/admin/events";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { pickLocalized } from "@/lib/i18n/config";

export const metadata = { title: "Events" };

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requirePagePermission("events:read");
  const parsed = adminEventListQuery.safeParse(await searchParams);
  const q = parsed.success ? parsed.data : adminEventListQuery.parse({});
  const [{ items, total }, categories] = await Promise.all([listAdminEvents(q), listAdminCategories()]);
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(user.permissions, p);
  return (
    <>
      <AdminHeader
        title="Events"
        description="Create, schedule, publish and run events. Times are stored in UTC and entered in the event's own time zone."
        actions={
          can("events:write") ? (
            <Link href="/admin/events/new" className={buttonClass("primary")}>
              <Plus className="size-4" /> New event
            </Link>
          ) : null
        }
      />
      <EventFilters sports={categories.map((c) => ({ slug: c.slug, name: pickLocalized(c.names, "en") }))} />
      <EventsTable
        events={items}
        perms={{ write: can("events:write"), publish: can("events:publish"), del: can("events:delete"), purge: can("roles:manage"), preview: can("streams:read") }}
        archived={q.archived === "true"}
      />
      <Pager page={q.page} pageSize={q.pageSize} total={total} />
    </>
  );
}
