import { AdminHeader } from "@/components/admin/kit";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { requirePagePermission } from "@/server/auth/current-user";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).t.admin.categories };
}

export default async function CategoriesPage() {
  await requirePagePermission("catalog:write");
  const [categories, { at }] = await Promise.all([listAdminCategories(), getAdminI18n()]);
  return (
    <>
      <AdminHeader title={at("Sport categories")} description={at("Names are localized for Uzbek, Turkish, English and Russian.")} />
      <CategoriesManager categories={categories as Parameters<typeof CategoriesManager>[0]["categories"]} />
    </>
  );
}
