import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requirePagePermission } from "@/server/auth/current-user";
import { SYSTEM_ROLES } from "@/server/auth/rbac";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · ACHİ TV" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePagePermission("admin:access", "/admin");
  return (
    <AdminShell permissions={user.permissions} userName={user.displayName} roleName={SYSTEM_ROLES[user.role]?.label ?? user.role}>
      {children}
    </AdminShell>
  );
}
