import { describe, expect, it } from "vitest";
import { POST as addFavorite, GET as listFavorites } from "@/app/api/favorites/route";
import { DELETE as removeFavorite } from "@/app/api/favorites/[id]/route";
import { POST as subscribe } from "@/app/api/notifications/subscribe/route";
import { GET as inbox } from "@/app/api/notifications/route";
import { POST as markRead } from "@/app/api/notifications/read/route";
import { PUT as putPrefs } from "@/app/api/notifications/preferences/route";
import { POST as publish } from "@/app/api/admin/events/[id]/publish/route";
import { POST as setStatus } from "@/app/api/admin/events/[id]/status/route";
import { POST as announce } from "@/app/api/admin/announcements/route";
import { runAutoStatus, runScheduledAnnouncements, runStartingSoon, runTelegramDelivery } from "@/worker/jobs";
import { prisma } from "@/server/db";
import { call, makeEvent, makeTeam, makeUser, uid } from "../helpers/api";

describe("favorites", () => {
  it("adds, lists and removes favorites idempotently", async () => {
    const { token } = await makeUser();
    const team = await makeTeam();
    expect((await call(addFavorite, { token, body: { targetType: "TEAM", targetId: team.id } })).status).toBe(201);
    expect((await call(addFavorite, { token, body: { targetType: "TEAM", targetId: team.id } })).status).toBe(201);
    const list = await call(listFavorites, { token });
    expect(list.json?.data.filter((f: { targetId: string }) => f.targetId === team.id)).toHaveLength(1);
    expect((await call(removeFavorite, { method: "DELETE", token, params: { id: team.id }, path: `/api/favorites/${team.id}?targetType=TEAM` })).status).toBe(200);
    expect((await call(listFavorites, { token })).json?.data).toHaveLength(0);
  });

  it("rejects favorites for things that do not exist", async () => {
    const { token } = await makeUser();
    expect((await call(addFavorite, { token, body: { targetType: "TEAM", targetId: "missing" } })).status).toBe(404);
  });
});

describe("event notifications", () => {
  it("notifies followers of a team once when its event is published", async () => {
    const admin = await makeUser("ADMIN");
    const team = await makeTeam();
    const follower = await makeUser("USER", { telegramId: BigInt(5_000_000_000 + Math.floor(Math.random() * 1e6)) });
    const stranger = await makeUser();
    await call(addFavorite, { token: follower.token, body: { targetType: "TEAM", targetId: team.id } });

    const event = await makeEvent({ published: false, teamIds: [team.id] });
    await call(publish, { token: admin.token, params: { id: event.id }, body: { published: true } });
    await call(publish, { token: admin.token, params: { id: event.id }, body: { published: false } });
    await call(publish, { token: admin.token, params: { id: event.id }, body: { published: true } });

    const notes = await prisma.notification.findMany({ where: { eventId: event.id } });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ userId: follower.user.id, type: "EVENT_PUBLISHED", telegramStatus: "PENDING", url: `/events/${event.slug}` });
    expect(await prisma.notification.count({ where: { userId: stranger.user.id } })).toBe(0);
  });

  it("respects preferences and sends live alerts in the user's language", async () => {
    const admin = await makeUser("ADMIN");
    const event = await makeEvent();
    const uzFan = await makeUser("USER", { locale: "uz" });
    const quietFan = await makeUser();
    for (const u of [uzFan, quietFan]) await call(subscribe, { token: u.token, body: { targetType: "EVENT", targetId: event.id } });
    await call(putPrefs, { method: "PUT", token: quietFan.token, body: { notifyLive: false } });

    await call(setStatus, { token: admin.token, params: { id: event.id }, body: { status: "LIVE" } });
    const notes = await prisma.notification.findMany({ where: { eventId: event.id, type: "EVENT_LIVE" } });
    expect(notes.map((n) => n.userId)).toEqual([uzFan.user.id]);
    expect(notes[0]!.title).not.toMatch(/^[A-Za-z ]+is live/); // Uzbek template, not English
  });

  it("sends a starting-soon reminder once, honouring each user's lead time", async () => {
    const event = await makeEvent({ startsAt: new Date(Date.now() + 10 * 60_000) });
    const early = await makeUser();
    const late = await makeUser();
    for (const u of [early, late]) await call(subscribe, { token: u.token, body: { targetType: "EVENT", targetId: event.id } });
    await call(putPrefs, { method: "PUT", token: early.token, body: { startingSoonMinutes: 15 } });
    await call(putPrefs, { method: "PUT", token: late.token, body: { startingSoonMinutes: 5 } });

    await runStartingSoon();
    await runStartingSoon();
    const notes = await prisma.notification.findMany({ where: { eventId: event.id, type: "EVENT_STARTING_SOON" } });
    expect(notes.map((n) => n.userId)).toEqual([early.user.id]);

    await runStartingSoon(new Date(Date.now() + 6 * 60_000));
    expect(await prisma.notification.count({ where: { eventId: event.id, type: "EVENT_STARTING_SOON" } })).toBe(2);
  });

  it("moves automatic events to LIVE at kick-off and FINISHED after their end", async () => {
    const e = await makeEvent({ startsAt: new Date(Date.now() - 60_000) });
    await prisma.event.update({ where: { id: e.id }, data: { autoStatus: true, endsAt: new Date(Date.now() + 3600_000) } });
    await runAutoStatus();
    expect((await prisma.event.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("LIVE");
    await runAutoStatus(new Date(Date.now() + 2 * 3600_000));
    expect((await prisma.event.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("FINISHED");
  });
});

describe("inbox", () => {
  it("lists notifications with an unread count and marks them read", async () => {
    const { user, token } = await makeUser();
    await prisma.notification.createMany({
      data: [1, 2].map((i) => ({ userId: user.id, type: "ANNOUNCEMENT" as const, title: `Note ${i}`, body: "Body", dedupeKey: `test:${uid()}` })),
    });
    let r = await call(inbox, { token });
    expect(r.json?.meta.unread).toBe(2);
    await call(markRead, { token, body: { ids: "all" } });
    r = await call(inbox, { token });
    expect(r.json?.meta.unread).toBe(0);
  });

  it("never exposes another user's notifications", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const n = await prisma.notification.create({ data: { userId: a.user.id, type: "ANNOUNCEMENT", title: "Private", body: "x", dedupeKey: `p:${uid()}` } });
    await call(markRead, { token: b.token, body: { ids: [n.id] } });
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt).toBeNull();
    expect((await call(inbox, { token: b.token })).json?.data.some((x: { id: string }) => x.id === n.id)).toBe(false);
  });
});

describe("announcements and Telegram delivery", () => {
  it("fans out an announcement to the targeted language exactly once", async () => {
    const admin = await makeUser("SUPER_ADMIN");
    const tr = await makeUser("USER", { locale: "tr" });
    const en = await makeUser("USER", { locale: "en" });
    const r = await call(announce, { token: admin.token, body: { title: `Turkish only ${uid()}`, body: "Merhaba!", locale: "tr", sendNow: true } });
    expect(r.status).toBe(201);
    const id = r.json?.data.id as string;
    await runScheduledAnnouncements(); // re-running must not duplicate
    expect(await prisma.notification.count({ where: { announcementId: id, userId: tr.user.id } })).toBe(1);
    expect(await prisma.notification.count({ where: { announcementId: id, userId: en.user.id } })).toBe(0);
  });

  it("dispatches scheduled announcements when due", async () => {
    const admin = await makeUser("SUPER_ADMIN");
    const r = await call(announce, { token: admin.token, body: { title: `Later ${uid()}`, body: "Scheduled", scheduledAt: new Date(Date.now() + 60_000).toISOString() } });
    const id = r.json?.data.id as string;
    expect((await prisma.announcement.findUniqueOrThrow({ where: { id } })).status).toBe("SCHEDULED");
    await runScheduledAnnouncements(new Date(Date.now() + 2 * 60_000));
    expect((await prisma.announcement.findUniqueOrThrow({ where: { id } })).status).not.toBe("SCHEDULED");
  });

  it("delivers queued Telegram messages, retries transient errors and stops after the user blocks the bot", async () => {
    await prisma.notification.updateMany({ where: { telegramStatus: "PENDING" }, data: { telegramStatus: "SKIPPED" } });
    const ok = await makeUser("USER", { telegramId: BigInt(6_100_000_000 + Math.floor(Math.random() * 1e6)) });
    const blocked = await makeUser("USER", { telegramId: BigInt(6_200_000_000 + Math.floor(Math.random() * 1e6)) });
    const flaky = await makeUser("USER", { telegramId: BigInt(6_300_000_000 + Math.floor(Math.random() * 1e6)) });
    const noTg = await makeUser();
    const mk = (userId: string) => prisma.notification.create({ data: { userId, type: "ANNOUNCEMENT", title: "Final <b>tonight</b>", body: "Kick-off 20:00", url: "/events/final", dedupeKey: `tg:${uid()}`, telegramStatus: "PENDING" } });
    const [nOk, nBlocked, nFlaky, nNoTg] = await Promise.all([mk(ok.user.id), mk(blocked.user.id), mk(flaky.user.id), mk(noTg.user.id)]);

    const sent: { chat: bigint; text: string; buttons: unknown }[] = [];
    const sender = async (chat: bigint, text: string, buttons: unknown) => {
      if (chat === blocked.user.telegramId) return { ok: false as const, permanent: true, error: "Forbidden: bot was blocked by the user" };
      if (chat === flaky.user.telegramId) return { ok: false as const, permanent: false, error: "Bad Gateway" };
      sent.push({ chat, text, buttons });
      return { ok: true as const };
    };

    await runTelegramDelivery(50, sender as never);
    const status = async (id: string) => (await prisma.notification.findUniqueOrThrow({ where: { id } })).telegramStatus;
    expect(await status(nOk.id)).toBe("SENT");
    expect(await status(nBlocked.id)).toBe("FAILED");
    expect(await status(nFlaky.id)).toBe("PENDING");
    expect(await status(nNoTg.id)).toBe("SKIPPED");
    expect((await prisma.userPreference.findUnique({ where: { userId: blocked.user.id } }))?.telegramEnabled).toBe(false);

    // HTML in user-visible text is escaped; the button opens the Mini App deep link.
    expect(sent[0]!.text).toContain("&lt;b&gt;tonight&lt;/b&gt;");
    expect(JSON.stringify(sent[0]!.buttons)).toContain("/tg/events/final");

    // Transient failures give up after three attempts.
    await runTelegramDelivery(50, sender as never);
    await runTelegramDelivery(50, sender as never);
    expect(await status(nFlaky.id)).toBe("FAILED");
  });
});
