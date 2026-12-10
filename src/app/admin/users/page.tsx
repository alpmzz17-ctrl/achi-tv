import Link from "next/link";
import { AdminHeader, Pager, Pill, SearchFilter, Table, Td, When } from "@/components/admin/kit";
import { UserFilters } from "@/components/admin/user-controls";
import { requirePagePermission } from "@/server/auth/current-user";
import { adminUserListQuery } from "@/server/validation";
import { listRoles, listUsers } from "@/server/services/admin/users";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).t.admin.users };
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePagePermission("users:read");
  const { at, t } = await getAdminI18n();
  const parsed = adminUserListQuery.safeParse(await searchParams);
  const q = parsed.success ? parsed.data : adminUserListQuery.parse({});
  const [{ items, total }, roles] = await Promise.all([listUsers(q), listRoles()]);
  const label = new Map(roles.map((r) => [r.name, at(r.label)]));
  return (
    <>
      <AdminHeader title={t.admin.users} description={at("Search by name, email, Telegram username or Telegram ID.")} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchFilter placeholder={at("Search users…")} />
        <UserFilters roles={roles.map((r) => ({ name: r.name, label: at(r.label) }))} />
      </div>
      <Table head={[at("User"), at("Sign-in"), at("Role"), at("Status"), at("Last seen"), at("Joined")]} empty={at("No users match.")}>
        {items.map((u) => (
          <tr key={u.id} className="hover:bg-white/[0.02]">
            <Td>
              <Link href={`/admin/users/${u.id}`} className="font-semibold text-white hover:text-accent-300">
                {u.displayName}
              </Link>
              <p className="text-xs text-muted">{u.email ?? (u.telegramUsername ? `@${u.telegramUsername}` : "—")}</p>
            </Td>
            <Td>
              <div className="flex gap-1">
                {u.email ? <Pill>{at("email")}</Pill> : null}
                {u.telegramId ? <Pill tone="accent">telegram</Pill> : null}
              </div>
            </Td>
            <Td>{label.get(u.role) ?? u.role}</Td>
            <Td>{u.status === "ACTIVE" ? <Pill tone="success">{at("active")}</Pill> : <Pill tone="danger">{at("suspended")}</Pill>}</Td>
            <Td className="whitespace-nowrap text-xs"><When iso={u.lastSeenAt} /></Td>
            <Td className="whitespace-nowrap text-xs"><When iso={u.createdAt} dateOnly /></Td>
          </tr>
        ))}
      </Table>
      <Pager page={q.page} pageSize={q.pageSize} total={total} />
    </>
  );
}
