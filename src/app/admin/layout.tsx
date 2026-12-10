import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminI18nProvider } from "@/components/admin/admin-i18n";
import { requirePagePermission } from "@/server/auth/current-user";
import { SYSTEM_ROLES } from "@/server/auth/rbac";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { at } = await getAdminI18n();
  return { title: { default: at("Admin"), template: `%s · ${at("Admin")} · ACHİ TV` }, robots: { index: false, follow: false } };
}
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePagePermission("admin:access", "/admin");
  const { locale, at } = await getAdminI18n();
  const roleLabel = SYSTEM_ROLES[user.role]?.label;
  return (
    <AdminI18nProvider locale={locale}>
      <AdminShell permissions={user.permissions} userName={user.displayName} roleName={roleLabel ? at(roleLabel) : user.role}>
        {children}
      </AdminShell>
    </AdminI18nProvider>
  );
}
