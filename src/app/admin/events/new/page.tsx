import { AdminHeader } from "@/components/admin/kit";
import { EventForm } from "@/components/admin/event-form";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { todayKey } from "@/server/services/events";
import { addDays } from "@/lib/format";
import { eventFormData } from "../event-form-data";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("New event") };
}

export default async function NewEventPage() {
  const user = await requirePagePermission("events:write");
  const { at, locale } = await getAdminI18n();
  const data = await eventFormData(locale);
  const tz = user.timezone || "Asia/Tashkent";
  return (
    <>
      <AdminHeader title={at("New event")} />
      <EventForm
        {...data}
        canPublish={hasPermission(user.permissions, "events:publish")}
        initial={{
          title: "",
          slug: "",
          description: "",
          sportId: data.sports[0]?.id ?? "",
          competitionId: "",
          image: { id: null, url: null },
          startDate: addDays(todayKey(tz), 1),
          startTime: "20:00",
          timezone: tz,
          durationMinutes: 120,
          venue: "",
          round: "",
          status: "SCHEDULED",
          autoStatus: true,
          isPublished: false,
          isFeatured: false,
          featuredOrder: 0,
          mode: "teams",
          participants: [],
          streams: [],
          watchLinks: [],
        }}
      />
    </>
  );
}
