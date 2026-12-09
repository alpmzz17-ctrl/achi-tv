import { AdminHeader } from "@/components/admin/kit";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { requirePagePermission } from "@/server/auth/current-user";
import { listAdminCategories } from "@/server/services/admin/catalog";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requirePagePermission("catalog:write");
  const categories = await listAdminCategories();
  return (
    <>
      <AdminHeader title="Sport categories" description="Names are localized for Uzbek, Turkish and English." />
      <CategoriesManager categories={categories as Parameters<typeof CategoriesManager>[0]["categories"]} />
    </>
  );
}
