import { prisma } from "../db";
import { Errors } from "../http";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import type { FavoriteDTO, TargetType } from "@/lib/types";
import { eventCardInclude, PUBLIC_EVENT_WHERE, toEventCard } from "./events";

const TARGET_FIELD = {
  EVENT: "eventId",
  SPORT: "sportId",
  TEAM: "teamId",
  ATHLETE: "athleteId",
  COMPETITION: "competitionId",
} as const satisfies Record<TargetType, string>;

export function targetField(type: TargetType) {
  return TARGET_FIELD[type];
}

export async function assertTargetExists(type: TargetType, id: string) {
  const exists =
    type === "EVENT"
      ? await prisma.event.count({ where: { id, ...PUBLIC_EVENT_WHERE } })
      : type === "SPORT"
        ? await prisma.sportCategory.count({ where: { id } })
        : type === "TEAM"
          ? await prisma.team.count({ where: { id } })
          : type === "ATHLETE"
            ? await prisma.athlete.count({ where: { id } })
            : await prisma.competition.count({ where: { id } });
  if (!exists) throw Errors.notFound("Target not found");
}

export async function listFavorites(userId: string, locale: Locale): Promise<FavoriteDTO[]> {
  const rows = await prisma.favorite.findMany({
    where: { userId },
    include: {
      event: { include: eventCardInclude },
      sport: true,
      team: true,
      athlete: true,
      competition: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return rows
    .filter((f) => !(f.targetType === "EVENT" && (!f.event || f.event.deletedAt || !f.event.isPublished)))
    .map((f) => {
      switch (f.targetType) {
        case "EVENT":
          return { id: f.id, targetType: "EVENT", targetId: f.eventId!, label: f.event!.title, slug: f.event!.slug, event: toEventCard(f.event!, locale) };
        case "SPORT":
          return { id: f.id, targetType: "SPORT", targetId: f.sportId!, label: pickLocalized(f.sport!.names, locale), slug: f.sport!.slug };
        case "TEAM":
          return { id: f.id, targetType: "TEAM", targetId: f.teamId!, label: f.team!.name, slug: f.team!.slug };
        case "ATHLETE":
          return { id: f.id, targetType: "ATHLETE", targetId: f.athleteId!, label: f.athlete!.name, slug: f.athlete!.slug };
        default:
          return { id: f.id, targetType: "COMPETITION", targetId: f.competitionId!, label: f.competition!.name, slug: f.competition!.slug };
      }
    });
}

export async function addFavorite(userId: string, targetType: TargetType, targetId: string) {
  await assertTargetExists(targetType, targetId);
  const field = targetField(targetType);
  const existing = await prisma.favorite.findFirst({ where: { userId, [field]: targetId } });
  if (existing) return existing;
  return prisma.favorite.create({ data: { userId, targetType, [field]: targetId } });
}

export async function removeFavorite(userId: string, favoriteId: string) {
  const res = await prisma.favorite.deleteMany({ where: { id: favoriteId, userId } });
  if (res.count === 0) throw Errors.notFound("Favorite not found");
}

export async function removeFavoriteByTarget(userId: string, targetType: TargetType, targetId: string) {
  await prisma.favorite.deleteMany({ where: { userId, [targetField(targetType)]: targetId } });
}

export async function favoriteEventIds(userId: string): Promise<Set<string>> {
  const rows = await prisma.favorite.findMany({ where: { userId, targetType: "EVENT" }, select: { eventId: true } });
  return new Set(rows.map((r) => r.eventId!).filter(Boolean));
}
