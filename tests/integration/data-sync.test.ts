import { describe, expect, it } from "vitest";
import { GET as listFeedsRoute, POST as createFeedRoute } from "@/app/api/admin/feeds/route";
import { POST as syncRoute } from "@/app/api/admin/feeds/[id]/sync/route";
import { GET as eventsRoute } from "@/app/api/events/route";
import { prisma } from "@/server/db";
import { dueFeeds, syncFeed } from "@/server/providers/data/sync";
import { call, makeUser, sportId, uid } from "../helpers/api";

type Ev = Record<string, string | null>;

/** Fake TheSportsDB that serves the given next/past events (and counts requests). */
function fakeTsdb(next: Ev[], past: Ev[] = []) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const body = url.includes("eventsnextleague") ? { events: next } : url.includes("eventspastleague") ? { events: past } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { impl, calls };
}

function tsdbEvent(id: string, overrides: Ev = {}): Ev {
  return {
    idEvent: id,
    strEvent: `Home ${id} vs Away ${id}`,
    strTimestamp: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 19),
    strStatus: "NS",
    idLeague: "L-" + id,
    strLeague: `Test League ${id}`,
    strSeason: "2026-2027",
    idHomeTeam: `h-${id}`,
    strHomeTeam: `Home ${id}`,
    strHomeTeamBadge: "https://r2.thesportsdb.com/h.png",
    idAwayTeam: `a-${id}`,
    strAwayTeam: `Away ${id}`,
    intHomeScore: null,
    intAwayScore: null,
    strVenue: "Test Arena",
    intRound: "3",
    ...overrides,
  };
}

async function makeFeed(ref = uid(), overrides: Record<string, unknown> = {}) {
  return prisma.dataFeed.create({ data: { name: `Feed ${ref}`, provider: "thesportsdb", competitionRef: ref, sportId: await sportId("football"), daysBack: 7, daysAhead: 14, ...overrides } });
}

describe("sports-data sync", () => {
  it("imports fixtures with competition, teams and crests, then updates them in place", async () => {
    const id = uid();
    const feed = await makeFeed();
    const first = fakeTsdb([tsdbEvent(id)]);
    const r1 = await syncFeed(feed.id, { fetchImpl: first.impl });
    // next + past + the full round of the next/past event (same round here)
    expect(r1).toMatchObject({ ok: true, fetched: 1, created: 1, updated: 0, requests: 3 });
    expect(first.calls.every((u) => u.startsWith("https://www.thesportsdb.com/api/v1/json/123/"))).toBe(true);

    const event = await prisma.event.findUniqueOrThrow({
      where: { externalProvider_externalId: { externalProvider: "thesportsdb", externalId: id } },
      include: { participants: { include: { team: true } }, competition: true },
    });
    expect(event).toMatchObject({ title: `Home ${id} vs Away ${id}`, status: "SCHEDULED", isPublished: true, autoStatus: true, venue: "Test Arena", round: "Round 3", dataFeedId: feed.id });
    expect(event.competition).toMatchObject({ name: `Test League ${id}`, externalProvider: "thesportsdb", externalId: `L-${id}` });
    expect(event.participants.map((p) => [p.side, p.team?.name, p.team?.externalLogoUrl])).toEqual([
      ["HOME", `Home ${id}`, "https://r2.thesportsdb.com/h.png"],
      ["AWAY", `Away ${id}`, null],
    ]);

    // the match kicks off and goes live: same rows are updated, not duplicated
    const kickoff = new Date(Date.now() - 30 * 60_000).toISOString().slice(0, 19);
    const second = fakeTsdb([tsdbEvent(id, { strTimestamp: kickoff, strStatus: "2H", strProgress: "63'", intHomeScore: "2", intAwayScore: "1" })]);
    const r2 = await syncFeed(feed.id, { fetchImpl: second.impl });
    expect(r2).toMatchObject({ ok: true, created: 0, updated: 1 });
    const live = await prisma.event.findUniqueOrThrow({ where: { id: event.id }, include: { participants: { orderBy: { side: "asc" } } } });
    expect(live).toMatchObject({ status: "LIVE", statusDetail: "63'" });
    expect(live.participants.map((p) => p.score)).toEqual(["2", "1"]);
    expect(await prisma.team.count({ where: { externalProvider: "thesportsdb", externalId: `h-${id}` } })).toBe(1);

    const runs = await prisma.dataSyncRun.findMany({ where: { feedId: feed.id } });
    expect(runs).toHaveLength(2);
    expect(runs.every((r) => r.ok && r.requests === 3)).toBe(true);
  });

  it("notifies event subscribers when an imported match goes live, but not whole-sport followers", async () => {
    const id = uid();
    const feed = await makeFeed();
    await syncFeed(feed.id, { fetchImpl: fakeTsdb([tsdbEvent(id, { strTimestamp: new Date(Date.now() + 3600_000).toISOString().slice(0, 19) })]).impl });
    const event = await prisma.event.findFirstOrThrow({ where: { externalId: id } });
    const { user: fan } = await makeUser("USER");
    const { user: sportFan } = await makeUser("USER");
    await prisma.notificationSubscription.create({ data: { userId: fan.id, targetType: "EVENT", eventId: event.id } });
    await prisma.notificationSubscription.create({ data: { userId: sportFan.id, targetType: "SPORT", sportId: event.sportId } });

    await syncFeed(feed.id, { fetchImpl: fakeTsdb([tsdbEvent(id, { strTimestamp: new Date(Date.now() - 60_000).toISOString().slice(0, 19), strStatus: "1H" })]).impl });
    expect(await prisma.notification.count({ where: { userId: fan.id, eventId: event.id, type: "EVENT_LIVE" } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: sportFan.id, eventId: event.id } })).toBe(0);
  });

  it("leaves archived events alone and keeps drafts unpublished", async () => {
    const id = uid();
    const feed = await makeFeed(uid(), { autoPublish: false });
    await syncFeed(feed.id, { fetchImpl: fakeTsdb([tsdbEvent(id)]).impl });
    const event = await prisma.event.findFirstOrThrow({ where: { externalId: id } });
    expect(event.isPublished).toBe(false);
    await prisma.event.update({ where: { id: event.id }, data: { deletedAt: new Date() } });
    const r = await syncFeed(feed.id, { fetchImpl: fakeTsdb([tsdbEvent(id, { strEvent: "Renamed" })]).impl });
    expect(r).toMatchObject({ ok: true, created: 0, updated: 0 });
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).title).not.toBe("Renamed");
  });

  it("records provider errors without throwing and without leaking the request URL", async () => {
    const feed = await makeFeed();
    const failing = (async () => new Response("error code: 1015", { status: 200 })) as unknown as typeof fetch;
    const r = await syncFeed(feed.id, { fetchImpl: failing });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/rate limit/);
    expect(r.error).not.toMatch(/thesportsdb\.com\/api/);
    const saved = await prisma.dataFeed.findUniqueOrThrow({ where: { id: feed.id } });
    expect(saved.lastError).toMatch(/rate limit/);
    expect(saved.lastSuccessAt).toBeNull();
  });

  it("skips providers whose API key is not configured", async () => {
    const feed = await prisma.dataFeed.create({ data: { name: "FD", provider: "football-data", competitionRef: `PL${uid()}`, sportId: await sportId("football") } });
    const r = await syncFeed(feed.id, { fetchImpl: fakeTsdb([]).impl });
    expect(r.ok).toBe(false);
    expect(r.skipped).toMatch(/FOOTBALL_DATA_API_KEY/);
    expect((await dueFeeds()).some((f) => f.id === feed.id)).toBe(false);
  });

  it("schedules feeds by interval and refreshes faster while a match is live", async () => {
    const feed = await makeFeed(uid(), { syncIntervalMinutes: 60, liveIntervalMinutes: 5, lastSyncAt: new Date(Date.now() - 10 * 60_000) });
    expect((await dueFeeds()).some((f) => f.id === feed.id)).toBe(false);
    await prisma.event.create({ data: { slug: `live-${uid()}`, title: "Live", sportId: feed.sportId, startsAt: new Date(Date.now() - 600_000), status: "LIVE", dataFeedId: feed.id, isPublished: true } });
    expect((await dueFeeds()).some((f) => f.id === feed.id)).toBe(true);
  });
});

describe("admin data-feed API", () => {
  it("lets admins follow a competition and run it, and shows imported events publicly", async () => {
    const { token } = await makeUser("ADMIN");
    const ref = uid();
    const created = await call(createFeedRoute, { token, body: { name: "Premier League", provider: "thesportsdb", competitionRef: ref, sportId: await sportId("football"), syncIntervalMinutes: 1 } });
    expect(created.status).toBe(201);
    expect(created.json?.data.syncIntervalMinutes).toBe(5); // clamped to the provider minimum

    const dup = await call(createFeedRoute, { token, body: { name: "Again", provider: "thesportsdb", competitionRef: ref, sportId: await sportId("football") } });
    expect(dup.status).toBe(409);

    const wrongSport = await call(createFeedRoute, { token, body: { name: "FD tennis", provider: "football-data", competitionRef: "PL", sportId: await sportId("tennis") } });
    expect(wrongSport.status).toBe(422);

    const list = await call(listFeedsRoute, { token });
    expect(list.status).toBe(200);
    const tsdb = list.json?.data.providers.data.find((p: { id: string }) => p.id === "thesportsdb");
    expect(tsdb).toMatchObject({ configured: true, keyEnv: "THESPORTSDB_API_KEY" });
    expect(JSON.stringify(list.json)).not.toMatch(/"123"/); // the key itself is never returned
    expect(list.json?.data.providers.video.map((v: { kind: string }) => v.kind)).toContain("YOUTUBE");

    // a real network call is not made in tests: the sync route reports the provider error
    const id = created.json?.data.id as string;
    const id2 = uid();
    await syncFeed(id, { fetchImpl: fakeTsdb([tsdbEvent(id2)]).impl });
    const pub = await call(eventsRoute, { path: `/api/events?q=${encodeURIComponent(`Home ${id2}`)}` });
    expect(pub.json?.data.map((e: { title: string }) => e.title)).toContain(`Home ${id2} vs Away ${id2}`);
    const card = pub.json?.data.find((e: { title: string }) => e.title === `Home ${id2} vs Away ${id2}`);
    expect(card.participants[0].logoUrl).toBe("https://r2.thesportsdb.com/h.png");
    expect(card.hasStream).toBe(false);
    // imported event: live data from the provider, but no authorized video
    expect(card.liveData).toBe(true);
    expect(card.video).toBe("NONE");
  });

  it("requires provider permissions", async () => {
    const { token: editor } = await makeUser("EDITOR");
    expect((await call(listFeedsRoute, { token: editor })).status).toBe(200);
    expect((await call(createFeedRoute, { token: editor, body: { name: "x", provider: "thesportsdb", competitionRef: "1", sportId: await sportId() } })).status).toBe(403);
    const { token: viewer } = await makeUser("USER");
    expect((await call(listFeedsRoute, { token: viewer })).status).toBe(403);
    expect((await call(syncRoute, { token: viewer, params: { id: "x" } })).status).toBe(403);
  });
});
