/**
 * Official rights-holder broadcast channels that publish FREE live sport on YouTube, and the worker
 * job that turns their live / scheduled broadcasts into watchable ACHİ TV events.
 *
 * Every channel below was checked by hand on 2026-12-10 (verified channel, owned by the organiser
 * or federation that holds the rights). Only public, embeddable broadcasts of these channels are
 * used, through YouTube's embedded player, unmodified. Nothing is scraped: discovery needs
 * YOUTUBE_API_KEY (YouTube Data API v3, ~2 quota units per channel per run).
 */
import { prisma } from "../db";
import { encrypt } from "../crypto";
import { env } from "../env";
import { logger } from "../logger";
import { slugify } from "@/lib/format";
import { checkSource } from "./health";
import { channelBroadcasts, type YoutubeLiveState } from "./youtube";

export type OfficialChannel = {
  channelId: string;
  name: string;
  /** Rights holder named on the licence record */
  licensor: string;
  sport: string;
  url: string;
};

export const OFFICIAL_CHANNELS: OfficialChannel[] = [
  { channelId: "UCtInrnU3QbWqFGsdKT1GZtg", name: "FIBA", licensor: "FIBA (International Basketball Federation)", sport: "basketball", url: "https://www.youtube.com/@FIBA" },
  { channelId: "UCNMg6XDhRZI2QzL4pWOvP_w", name: "Volleyball World", licensor: "Volleyball World / FIVB", sport: "volleyball", url: "https://www.youtube.com/@volleyballworld" },
  { channelId: "UCiormkBf3jm6mfb7k0yPbKA", name: "ONE Championship", licensor: "ONE Championship", sport: "ufc", url: "https://www.youtube.com/@ONEChampionship" },
  { channelId: "UCPrONRG9hO1f-OrxW-WH-xg", name: "PFL MMA", licensor: "Professional Fighters League", sport: "ufc", url: "https://www.youtube.com/@PFLMMA" },
  { channelId: "UC7LReVje9aPB4B6XAsXX8WQ", name: "Matchroom Boxing", licensor: "Matchroom Boxing", sport: "boxing", url: "https://www.youtube.com/@MatchroomBoxing" },
  { channelId: "UCoyaxd5LQSuP4ChkxK0pnZQ", name: "EA SPORTS FC", licensor: "Electronic Arts (EA SPORTS FC)", sport: "efootball", url: "https://www.youtube.com/@EASPORTSFC" },
];

const TAG = (videoId: string) => `[yt:${videoId}]`;

/** "LIVE - Costa Rica v Honduras | FIBA U16 Women's AmeriCup 2027 Qualifiers #1" → parts. */
export function parseBroadcastTitle(raw: string) {
  const cleaned = raw
    .replace(/^\s*(🔴\s*)?(LIVE|EN VIVO|AO VIVO|CANLI)\s*[-–—:|]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const [head = cleaned, ...rest] = cleaned.split(/\s+[|•]\s+/);
  const round = rest.join(" · ").trim() || null;
  const vs = head.match(/^(.{2,60}?)\s+(?:v|vs\.?|x)\s+(.{2,60})$/i);
  return {
    title: vs ? `${vs[1]!.trim()} vs ${vs[2]!.trim()}` : head.trim(),
    home: vs ? vs[1]!.trim() : null,
    away: vs ? vs[2]!.trim() : null,
    round,
  };
}

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * An existing event this broadcast belongs to: same sport, start within 3 hours, and both sides'
 * names found in the broadcast title. Otherwise null (a new event is created).
 */
async function matchEvent(sportId: string, start: Date, home: string | null, away: string | null) {
  if (!home || !away) return null;
  const window = 3 * 3600_000;
  const candidates = await prisma.event.findMany({
    where: { sportId, deletedAt: null, startsAt: { gte: new Date(start.getTime() - window), lte: new Date(start.getTime() + window) } },
    include: { participants: { include: { team: true, athlete: true } } },
  });
  const h = norm(home);
  const a = norm(away);
  return (
    candidates.find((e) => {
      const names = e.participants.map((p) => norm(p.team?.name ?? p.athlete?.name ?? p.displayName ?? ""));
      return names.some((n) => n && (n.includes(h) || h.includes(n))) && names.some((n) => n && (n.includes(a) || a.includes(n)));
    }) ?? null
  );
}

async function upsertSource(channel: OfficialChannel, b: YoutubeLiveState) {
  const tag = TAG(b.id);
  const existing = await prisma.streamSource.findFirst({ where: { name: { endsWith: tag } } });
  if (existing) return existing;
  const url = `https://www.youtube.com/watch?v=${b.id}`;
  return prisma.streamSource.create({
    data: {
      name: `${channel.name} · ${b.title.slice(0, 80)} ${tag}`,
      providerName: `${channel.name} (official YouTube channel)`,
      kind: "YOUTUBE",
      encryptedUrl: encrypt(url),
      host: "www.youtube.com",
      licenses: {
        create: {
          licensor: channel.licensor,
          reference: `Public broadcast on the rights holder's official YouTube channel ${channel.url}; embedding enabled by the owner`,
          territories: ["WORLD"],
          validFrom: new Date(Date.now() - 86_400_000),
          documentUrl: url,
          notes: "Added automatically by official-channel discovery. YouTube embedded player, unmodified.",
        },
      },
    },
  });
}

export type DiscoveryResult = { channels: number; broadcasts: number; created: number; linked: number; errors: string[] };

/** Worker job: live / upcoming broadcasts of the official channels → events with a verified source. */
export async function discoverOfficialBroadcasts(fetchImpl: typeof fetch = fetch): Promise<DiscoveryResult> {
  const key = env().YOUTUBE_API_KEY;
  const result: DiscoveryResult = { channels: 0, broadcasts: 0, created: 0, linked: 0, errors: [] };
  if (!key) return result;
  const sports = new Map((await prisma.sportCategory.findMany({ select: { id: true, slug: true } })).map((s) => [s.slug, s.id]));
  for (const channel of OFFICIAL_CHANNELS) {
    const sportId = sports.get(channel.sport);
    if (!sportId) continue;
    result.channels++;
    let broadcasts: YoutubeLiveState[];
    try {
      broadcasts = await channelBroadcasts(channel.channelId, key, fetchImpl);
    } catch (err) {
      result.errors.push(`${channel.name}: ${(err as Error).message}`);
      continue;
    }
    for (const b of broadcasts) {
      result.broadcasts++;
      const start = b.actualStart ?? b.scheduledStart;
      if (!start) continue;
      const parsed = parseBroadcastTitle(b.title);
      const source = await upsertSource(channel, b);
      const status = b.live === "live" ? "LIVE" : "SCHEDULED";
      let event = await prisma.event.findFirst({ where: { streams: { some: { sourceId: source.id } }, deletedAt: null } });
      if (!event) {
        event = await matchEvent(sportId, start, parsed.home, parsed.away);
        if (event) {
          const priority = await prisma.eventStream.count({ where: { eventId: event.id } });
          await prisma.eventStream.create({ data: { eventId: event.id, sourceId: source.id, priority, label: `${channel.name} · YouTube` } });
          result.linked++;
        } else {
          const base = slugify(`${parsed.title}-${start.toISOString().slice(0, 10)}`);
          const slug = (await prisma.event.findUnique({ where: { slug: base } })) ? `${base}-${b.id.toLowerCase()}` : base;
          event = await prisma.event.create({
            data: {
              slug,
              title: parsed.title.slice(0, 200),
              description: `${b.title}\n\nOfficial free broadcast: ${channel.name} (${channel.url}).`,
              sportId,
              startsAt: start,
              timezone: "UTC",
              round: parsed.round?.slice(0, 100) ?? null,
              status,
              autoStatus: false,
              isPublished: true,
              participants: parsed.home && parsed.away ? { create: [{ side: "HOME", order: 0, displayName: parsed.home }, { side: "AWAY", order: 1, displayName: parsed.away }] } : undefined,
              streams: { create: { sourceId: source.id, priority: 0, label: `${channel.name} · YouTube` } },
            },
          });
          result.created++;
        }
      }
      // events created from a broadcast follow the broadcast's own state
      if (!event.autoStatus && !event.externalProvider && event.status !== status && event.status !== "FINISHED") {
        await prisma.event.update({ where: { id: event.id }, data: { status } });
      }
      await checkSource(source.id, fetchImpl);
    }
  }
  // broadcasts that ended: their discovered events finish, the source goes offline via health checks
  const ended = await prisma.event.findMany({
    where: { autoStatus: false, externalProvider: null, status: "LIVE", streams: { some: { source: { name: { contains: "[yt:" }, health: "OFFLINE", lastError: "Broadcast has ended" } } } },
    select: { id: true },
  });
  if (ended.length) await prisma.event.updateMany({ where: { id: { in: ended.map((e) => e.id) } }, data: { status: "FINISHED" } });
  if (result.created || result.linked) logger.info(result, "official broadcasts discovered");
  return result;
}
