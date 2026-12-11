import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { AdminHeader, Pill } from "@/components/admin/kit";
import { EventForm } from "@/components/admin/event-form";
import { buttonClass } from "@/components/ui/button";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { getAdminEvent } from "@/server/services/admin/events";
import { eventFormData } from "../event-form-data";
import { formatDateTime } from "@/lib/admin-format";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Edit event") };
}

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePagePermission("events:read");
  const { at, locale } = await getAdminI18n();
  const [event, data] = await Promise.all([getAdminEvent(id).catch(() => null), eventFormData(locale)]);
  if (!event) notFound();
  const teamsMode = event.participants.some((p) => p.side !== "PARTICIPANT") || event.participants.length === 0;
  const participants = event.participants.map((p) => ({
    side: p.side,
    order: p.order,
    team: p.teamId ? { id: p.teamId, name: p.name } : null,
    athlete: p.athleteId ? { id: p.athleteId, name: p.name } : null,
    displayName: p.displayName ?? "",
    score: p.score ?? "",
  }));
  return (
    <>
      <AdminHeader
        title={event.title}
        description={at("Created {created} · updated {updated}", { created: formatDateTime(event.createdAt, user.timezone, true, locale), updated: formatDateTime(event.updatedAt, user.timezone, true, locale) })}
        actions={
          <>
            {event.deletedAt ? <Pill tone="danger">{at("archived")}</Pill> : null}
            {event.isPublished ? <Pill tone="success">{at("published")}</Pill> : <Pill>{at("draft")}</Pill>}
            <a href={`/events/${event.slug}?preview=1`} target="_blank" rel="noreferrer" className={buttonClass("outline", "sm")}>
              <ExternalLink className="size-3.5" /> {at("Preview")}
            </a>
          </>
        }
      />
      {hasPermission(user.permissions, "events:write") ? (
        <EventForm
          {...data}
          canPublish={hasPermission(user.permissions, "events:publish")}
          initial={{
            id: event.id,
            title: event.title,
            slug: event.slug,
            description: event.description ?? "",
            sportId: event.sportId,
            competitionId: event.competitionId ?? "",
            image: { id: event.imageId, url: event.imageUrl },
            startDate: event.startDate,
            startTime: event.startTime,
            timezone: event.timezone,
            durationMinutes: event.durationMinutes,
            venue: event.venue ?? "",
            round: event.round ?? "",
            status: event.status,
            autoStatus: event.autoStatus,
            isPublished: event.isPublished,
            isFeatured: event.isFeatured,
            featuredOrder: event.featuredOrder,
            mode: teamsMode ? "teams" : "athletes",
            participants,
            streams: event.streams.map((s) => ({ sourceId: s.sourceId, label: s.label ?? "" })),
            watchLinks: event.watchLinks,
          }}
        />
      ) : (
        <p className="text-sm text-muted">{at("Your role can view but not edit events.")}</p>
      )}
    </>
  );
}
