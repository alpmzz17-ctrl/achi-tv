import "server-only";
import { prisma } from "@/server/db";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { listSources } from "@/server/services/admin/streams";
import { pickLocalized, type Locale } from "@/lib/i18n/config";

/** Reference lists the event form needs (sports, competitions, stream sources without secrets). */
export async function eventFormData(locale: Locale = "en") {
  const [categories, competitions, sources] = await Promise.all([
    listAdminCategories(),
    prisma.competition.findMany({ select: { id: true, name: true, sportId: true }, orderBy: { name: "asc" } }),
    listSources(),
  ]);
  return {
    sports: categories.map((c) => ({ id: c.id, name: pickLocalized(c.names, locale) })),
    competitions,
    sources: sources.map((s) => ({ id: s.id, name: s.name, providerName: s.providerName, kind: s.kind, isEnabled: s.isEnabled, licensed: s.licensed, health: s.health })),
  };
}
