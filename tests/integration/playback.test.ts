import { describe, expect, it } from "vitest";
import { GET as playback } from "@/app/api/events/[id]/playback/route";
import { POST as view } from "@/app/api/events/[id]/view/route";
import { GET as adminStreams, POST as createSource } from "@/app/api/admin/streams/route";
import { setSetting } from "@/server/services/settings";
import { prisma } from "@/server/db";
import { call, makeEvent, makeSource, makeUser } from "../helpers/api";

describe("playback authorization", () => {
  it("returns a playable URL only for a live, published event with a licensed source", async () => {
    const source = await makeSource({ url: "https://licensed-cdn.example.test/live/final/master.m3u8" });
    const event = await makeEvent({ status: "LIVE", sourceIds: [source.id] });
    const r = await call(playback, { params: { id: event.slug } });
    expect(r.status).toBe(200);
    expect(r.json?.data).toMatchObject({ providerName: "Licensed Provider Ltd", url: "https://licensed-cdn.example.test/live/final/master.m3u8" });
    expect(r.res.headers.get("cache-control")).toContain("no-store");
  });

  it("refuses playback before the event is live", async () => {
    const event = await makeEvent({ status: "SCHEDULED", sourceIds: [(await makeSource()).id] });
    const r = await call(playback, { params: { id: event.id } });
    expect(r.status).toBe(409);
    expect(r.json?.error?.code).toBe("EVENT_NOT_LIVE");
  });

  it("refuses sources without a valid license", async () => {
    const unlicensed = await makeSource({ licensed: false });
    const event = await makeEvent({ status: "LIVE", sourceIds: [unlicensed.id] });
    const r = await call(playback, { params: { id: event.id } });
    expect(r.status).toBe(409);
    expect(r.json?.error?.code).toBe("NO_AUTHORIZED_SOURCE");
  });

  it("refuses expired licenses and disabled sources", async () => {
    const expired = await makeSource({ licensed: false });
    await prisma.contentLicense.create({ data: { sourceId: expired.id, licensor: "Old", reference: "X", territories: ["WORLD"], validFrom: new Date("2025-01-01"), validUntil: new Date("2025-12-31") } });
    const disabled = await makeSource({ enabled: false });
    const event = await makeEvent({ status: "LIVE", sourceIds: [expired.id, disabled.id] });
    expect((await call(playback, { params: { id: event.id } })).json?.error?.code).toBe("NO_AUTHORIZED_SOURCE");
  });

  it("enforces license territories using the configured geo header", async () => {
    const uzOnly = await makeSource({ territories: ["UZ"] });
    const event = await makeEvent({ status: "LIVE", sourceIds: [uzOnly.id] });
    expect((await call(playback, { params: { id: event.id }, headers: { "x-test-country": "UZ" } })).status).toBe(200);
    expect((await call(playback, { params: { id: event.id }, headers: { "x-test-country": "DE" } })).json?.error?.code).toBe("NO_AUTHORIZED_SOURCE");
  });

  it("fails over from an offline primary to a healthy backup", async () => {
    const primary = await makeSource({ url: "https://licensed-cdn.example.test/primary.m3u8" });
    const backup = await makeSource({ url: "https://licensed-cdn.example.test/backup.m3u8" });
    await prisma.streamSource.update({ where: { id: primary.id }, data: { health: "OFFLINE" } });
    const event = await makeEvent({ status: "LIVE", sourceIds: [primary.id, backup.id] });
    expect((await call(playback, { params: { id: event.id } })).json?.data.url).toBe("https://licensed-cdn.example.test/backup.m3u8");
  });

  it("lets staff preview a scheduled or unpublished event, but not regular users", async () => {
    const event = await makeEvent({ status: "SCHEDULED", published: false, sourceIds: [(await makeSource()).id] });
    const editor = await makeUser("EDITOR");
    const fan = await makeUser("USER");
    expect((await call(playback, { params: { id: event.id }, token: editor.token, path: `/api/events/${event.id}/playback?preview=1` })).status).toBe(200);
    expect((await call(playback, { params: { id: event.id }, token: fan.token, path: `/api/events/${event.id}/playback?preview=1` })).status).toBe(404);
  });

  it("can require sign-in to watch", async () => {
    const event = await makeEvent({ status: "LIVE", sourceIds: [(await makeSource()).id] });
    const admin = await makeUser("ADMIN");
    await setSetting("playback.requireAuth", true, admin.user.id);
    try {
      expect((await call(playback, { params: { id: event.id } })).status).toBe(401);
      expect((await call(playback, { params: { id: event.id }, token: (await makeUser()).token })).status).toBe(200);
    } finally {
      await setSetting("playback.requireAuth", false, admin.user.id);
    }
  });

  it("counts a view once per viewer per 30 minutes", async () => {
    const event = await makeEvent({ status: "LIVE", sourceIds: [(await makeSource()).id] });
    const { token } = await makeUser();
    await call(view, { params: { id: event.id }, token, body: {} });
    await call(view, { params: { id: event.id }, token, body: {} });
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).viewCount).toBe(1);
  });
});

describe("stream source secrets", () => {
  it("encrypts upstream URLs and signing secrets and never returns them", async () => {
    const { token } = await makeUser("ADMIN");
    const r = await call(createSource, {
      token,
      body: { name: "Signed feed", providerName: "CDN Partner", kind: "HLS_SIGNED", url: "https://secure-cdn.example.test/live/abc/master.m3u8", signingSecret: "super-secret-signing-key", signingOptions: { ttlSeconds: 600 } },
    });
    expect(r.status).toBe(201);
    const stored = await prisma.streamSource.findUniqueOrThrow({ where: { id: r.json?.data.id } });
    expect(stored.encryptedUrl).not.toContain("secure-cdn");
    expect(stored.encryptedSecret).not.toContain("super-secret");

    const list = JSON.stringify((await call(adminStreams, { token })).json);
    expect(list).not.toContain("super-secret-signing-key");
    expect(list).not.toContain("/live/abc/master.m3u8");
    expect(list).toContain("secure-cdn.example.test");
  });

  it("requires a signing secret for signed sources", async () => {
    const { token } = await makeUser("ADMIN");
    const r = await call(createSource, { token, body: { name: "Signed", providerName: "CDN", kind: "HLS_SIGNED", url: "https://cdn.example.test/a.m3u8" } });
    expect(r.status).toBe(422);
  });
});
