import { describe, expect, it } from "vitest";
import { GET as listEvents, POST as createEvent } from "@/app/api/admin/events/route";
import { DELETE as deleteEvent } from "@/app/api/admin/events/[id]/route";
import { GET as listUsers } from "@/app/api/admin/users/route";
import { PATCH as patchUser } from "@/app/api/admin/users/[id]/route";
import { GET as listStreams, POST as createStream } from "@/app/api/admin/streams/route";
import { PUT as putSettings } from "@/app/api/admin/settings/route";
import { GET as activity } from "@/app/api/admin/activity/route";
import { POST as announce } from "@/app/api/admin/announcements/route";
import { GET as dashboard } from "@/app/api/admin/dashboard/route";
import { prisma } from "@/server/db";
import { call, eventPayload, makeUser } from "../helpers/api";

describe("admin API authorization", () => {
  it("requires authentication", async () => {
    expect((await call(listEvents)).status).toBe(401);
    expect((await call(dashboard)).status).toBe(401);
  });

  it("denies regular users every admin endpoint", async () => {
    const { token } = await makeUser("USER");
    for (const h of [listEvents, listUsers, listStreams, activity, dashboard]) expect((await call(h, { token })).status).toBe(403);
    expect((await call(createEvent, { token, body: await eventPayload() })).status).toBe(403);
  });

  it("lets editors manage events but not delete them, see users, touch stream secrets or send announcements", async () => {
    const { token } = await makeUser("EDITOR");
    const created = await call(createEvent, { token, body: await eventPayload() });
    expect(created.status).toBe(201);
    expect((await call(deleteEvent, { method: "DELETE", token, params: { id: created.json?.data.id } })).status).toBe(403);
    expect((await call(listUsers, { token })).status).toBe(403);
    expect((await call(listStreams, { token })).status).toBe(200); // read-only view of sources (masked)
    expect((await call(createStream, { token, body: { name: "Feed", providerName: "Provider", kind: "HLS_PUBLIC", url: "https://cdn.example.test/a.m3u8" } })).status).toBe(403);
    expect((await call(announce, { token, body: { title: "Hi there", body: "Message body" } })).status).toBe(403);
    expect((await call(activity, { token })).status).toBe(403);
  });

  it("separates editorial content from platform policy settings", async () => {
    const { token } = await makeUser("EDITOR");
    expect((await call(putSettings, { method: "PUT", token, body: { footerLinks: [{ label: "About", url: "/pages/about" }] } })).status).toBe(200);
    expect((await call(putSettings, { method: "PUT", token, body: { playbackRequireAuth: true } })).status).toBe(403);
  });

  it("lets admins manage users but not grant admin roles or modify super admins", async () => {
    const admin = await makeUser("ADMIN");
    const target = await makeUser("USER");
    const superAdmin = await makeUser("SUPER_ADMIN");

    expect((await call(patchUser, { method: "PATCH", token: admin.token, params: { id: target.user.id }, body: { role: "EDITOR" } })).status).toBe(200);
    expect((await call(patchUser, { method: "PATCH", token: admin.token, params: { id: target.user.id }, body: { role: "ADMIN" } })).status).toBe(403);
    expect((await call(patchUser, { method: "PATCH", token: admin.token, params: { id: superAdmin.user.id }, body: { status: "SUSPENDED" } })).status).toBe(403);
    expect((await call(patchUser, { method: "PATCH", token: admin.token, params: { id: admin.user.id }, body: { status: "SUSPENDED" } })).status).toBe(403);
  });

  it("suspending a user ends all of their sessions and is audited", async () => {
    const admin = await makeUser("ADMIN");
    const target = await makeUser("USER");
    const r = await call(patchUser, { method: "PATCH", token: admin.token, params: { id: target.user.id }, body: { status: "SUSPENDED", suspendReason: "Spam" } });
    expect(r.status).toBe(200);
    expect(await prisma.session.count({ where: { userId: target.user.id } })).toBe(0);
    const log = await prisma.adminActivity.findFirst({ where: { action: "user.suspend", entityId: target.user.id } });
    expect(log?.actorId).toBe(admin.user.id);
  });

  it("only super admins can permanently delete events", async () => {
    const admin = await makeUser("ADMIN");
    const superAdmin = await makeUser("SUPER_ADMIN");
    const created = await call(createEvent, { token: admin.token, body: await eventPayload() });
    const id = created.json?.data.id as string;
    expect((await call(deleteEvent, { method: "DELETE", token: admin.token, params: { id }, path: `/api/admin/events/${id}?purge=1` })).status).toBe(403);
    expect((await call(deleteEvent, { method: "DELETE", token: superAdmin.token, params: { id }, path: `/api/admin/events/${id}?purge=1` })).status).toBe(200);
    expect(await prisma.event.count({ where: { id } })).toBe(0);
  });
});
