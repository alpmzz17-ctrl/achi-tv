import { beforeAll, describe, expect, it } from "vitest";
import { GET as adminList, POST as create } from "@/app/api/admin/events/route";
import { GET as adminGet, PUT as update, DELETE as archive } from "@/app/api/admin/events/[id]/route";
import { POST as setStatus } from "@/app/api/admin/events/[id]/status/route";
import { POST as publish } from "@/app/api/admin/events/[id]/publish/route";
import { POST as restore } from "@/app/api/admin/events/[id]/restore/route";
import { GET as publicList } from "@/app/api/events/route";
import { GET as publicDetail } from "@/app/api/events/[id]/route";
import { POST as createCategory } from "@/app/api/admin/categories/route";
import { DELETE as deleteCategory } from "@/app/api/admin/categories/[id]/route";
import { POST as createTeam } from "@/app/api/admin/catalog/[kind]/route";
import { prisma } from "@/server/db";
import { CacheNS, invalidate } from "@/server/cache";
import { call, eventPayload, expectedStartsAt, makeSource, makeUser, uid } from "../helpers/api";

let token: string;
beforeAll(async () => {
  token = (await makeUser("ADMIN")).token;
});

describe("event CRUD through the admin API", () => {
  let id: string;
  let slug: string;

  it("creates a draft, storing the start in UTC from the admin's time zone", async () => {
    const team = await call(createTeam, { token, params: { kind: "teams" }, body: { name: `Bukhara Lions ${uid()}`, sportId: (await eventPayload()).sportId } });
    expect(team.status).toBe(201);
    const source = await makeSource();
    const body = await eventPayload({
      title: "Integration Derby Night",
      startTime: "21:30",
      timezone: "Europe/Istanbul",
      participants: [
        { side: "HOME", teamId: team.json?.data.id },
        { side: "AWAY", displayName: "Visitors FC" },
      ],
      streams: [{ sourceId: source.id, priority: 0, label: "Main feed" }],
    });
    const r = await call(create, { token, body });
    expect(r.status).toBe(201);
    id = r.json?.data.id;
    slug = r.json?.data.slug;
    expect(slug).toMatch(/^integration-derby-night/);
    expect(r.json?.data).toMatchObject({ isPublished: false, status: "SCHEDULED", timezone: "Europe/Istanbul", startTime: "21:30" });
    expect(r.json?.data.startsAt).toBe(expectedStartsAt(body.startDate as string, "21:30", "Europe/Istanbul"));
    expect(r.json?.data.participants).toHaveLength(2);
    expect(r.json?.data.streams[0]).toMatchObject({ sourceId: source.id, label: "Main feed" });
  });

  it("keeps drafts out of public APIs", async () => {
    expect((await call(publicDetail, { params: { id: slug } })).status).toBe(404);
    const list = await call(publicList, { path: "/api/events?q=Integration%20Derby" });
    expect(list.json?.data.some((e: { id: string }) => e.id === id)).toBe(false);
  });

  it("publishes and exposes the event publicly without stream secrets", async () => {
    expect((await call(publish, { token, params: { id }, body: { published: true } })).status).toBe(200);
    // a licensed source that has not passed a health check is linked, but not yet watchable
    const unverified = await call(publicDetail, { params: { id: slug } });
    expect(unverified.json?.data.event).toMatchObject({ id, hasStream: false, video: "WAITING" });
    await prisma.streamSource.updateMany({ where: { events: { some: { eventId: id } } }, data: { health: "ONLINE" } });
    await invalidate(...Object.values(CacheNS));
    const detail = await call(publicDetail, { params: { id: slug } });
    expect(detail.status).toBe(200);
    expect(detail.json?.data.event).toMatchObject({ id, title: "Integration Derby Night", hasStream: true, video: "WAITING" }); // scheduled, not in play yet
    const raw = JSON.stringify(detail.json);
    expect(raw).not.toContain("licensed-cdn.example.test");
    expect(raw).not.toContain("encrypted");
    expect(detail.json?.data.event.sources[0]).toMatchObject({ providerName: "Licensed Provider Ltd" });
  });

  it("generates unique slugs", async () => {
    const r = await call(create, { token, body: await eventPayload({ title: "Integration Derby Night" }) });
    expect(r.json?.data.slug).not.toBe(slug);
    expect(r.json?.data.slug).toMatch(/^integration-derby-night-\d+$/);
  });

  it("updates details and replaces participants", async () => {
    const current = (await call(adminGet, { token, params: { id } })).json?.data;
    const body = { ...(await eventPayload()), title: "Integration Derby Night (rescheduled)", startDate: current.startDate, startTime: "22:00", timezone: "Asia/Tashkent", isPublished: true, participants: [{ side: "PARTICIPANT", displayName: "Solo" }] };
    const r = await call(update, { method: "PUT", token, params: { id }, body });
    expect(r.status).toBe(200);
    expect(r.json?.data.participants).toEqual([expect.objectContaining({ displayName: "Solo" })]);
    expect(r.json?.data.slug).toBe(slug);
    expect(r.json?.data.startsAt).toBe(expectedStartsAt(current.startDate, "22:00", "Asia/Tashkent"));
  });

  it("enforces valid status transitions and disables automation on manual changes", async () => {
    let r = await call(setStatus, { token, params: { id }, body: { status: "LIVE" } });
    expect(r.status).toBe(200);
    expect(await prisma.event.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "LIVE", autoStatus: false });
    r = await call(setStatus, { token, params: { id }, body: { status: "FINISHED" } });
    expect(r.status).toBe(200);
    r = await call(setStatus, { token, params: { id }, body: { status: "CANCELLED" } });
    expect(r.status).toBe(422);
  });

  it("archives (soft-deletes) and restores", async () => {
    expect((await call(archive, { method: "DELETE", token, params: { id } })).status).toBe(200);
    expect((await call(publicDetail, { params: { id: slug } })).status).toBe(404);
    const archived = await call(adminList, { token, path: "/api/admin/events?archived=true&q=Integration%20Derby" });
    expect(archived.json?.data.some((e: { id: string }) => e.id === id)).toBe(true);
    expect((await call(restore, { token, params: { id }, body: {} })).status).toBe(200);
    expect((await prisma.event.findUniqueOrThrow({ where: { id } })).deletedAt).toBeNull();
  });

  it("rejects unknown references and invalid input", async () => {
    expect((await call(create, { token, body: await eventPayload({ sportId: "does-not-exist" }) })).status).toBe(422);
    expect((await call(create, { token, body: await eventPayload({ timezone: "Mars/Base" }) })).status).toBe(422);
  });

  it("writes an audit trail for every change", async () => {
    const actions = (await prisma.adminActivity.findMany({ where: { entityId: id }, select: { action: true } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["event.create", "event.publish", "event.update", "event.status.live", "event.archive", "event.restore"]));
  });
});

describe("categories", () => {
  it("creates and deletes an unused category but refuses to delete one in use", async () => {
    const created = await call(createCategory, { token, body: { slug: `test-sport-${uid()}`, names: { uz: "Sinov", tr: "Test", en: "Test" }, icon: "trophy" } });
    expect(created.status).toBe(201);
    expect((await call(deleteCategory, { method: "DELETE", token, params: { id: created.json?.data.id } })).status).toBe(200);
    const football = await prisma.sportCategory.findUniqueOrThrow({ where: { slug: "football" } });
    expect((await call(deleteCategory, { method: "DELETE", token, params: { id: football.id } })).status).toBe(409);
  });
});
