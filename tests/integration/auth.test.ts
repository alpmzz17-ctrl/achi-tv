import { describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me, PATCH as patchMe } from "@/app/api/auth/me/route";
import { POST as telegramAuth } from "@/app/api/auth/telegram/route";
import { signInitData, signLoginWidget } from "@/server/auth/telegram";
import { prisma } from "@/server/db";
import { call, makeUser, uid } from "../helpers/api";
import { TEST_BOT_TOKEN } from "../setup/test-db";

const sessionFrom = (res: Response) => /achi_session=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];

describe("email registration and sign-in", () => {
  const email = `fan-${uid()}@example.test`;
  const password = "correct horse battery staple";

  it("registers a user with a hashed password and starts a session", async () => {
    const r = await call(register, { body: { email, password, displayName: "Real Fan", locale: "tr" } });
    expect(r.status).toBe(201);
    expect(r.json?.data.user).toMatchObject({ email, displayName: "Real Fan", locale: "tr", role: "USER" });
    const cookie = r.res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/achi_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(password);
  });

  it("rejects a duplicate email", async () => {
    const r = await call(register, { body: { email, password, displayName: "Copycat" } });
    expect(r.status).toBe(409);
  });

  it("returns field errors for invalid input", async () => {
    const r = await call(register, { body: { email: "nope", password: "short", displayName: "X" } });
    expect(r.status).toBe(422);
    const paths = (r.json?.error?.details as { path: string }[]).map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["email", "password", "displayName"]));
  });

  it("rejects a wrong password with a generic message", async () => {
    const r = await call(login, { body: { email, password: "wrong password!" } });
    expect(r.status).toBe(401);
    expect(r.json?.error?.message).toBe("Invalid email or password");
    const unknown = await call(login, { body: { email: `nobody-${uid()}@example.test`, password: "whatever123" } });
    expect(unknown.json?.error?.message).toBe("Invalid email or password");
  });

  it("signs in, reads the profile, updates it and signs out", async () => {
    const r = await call(login, { body: { email, password } });
    expect(r.status).toBe(200);
    const token = sessionFrom(r.res)!;
    expect(token).toBeTruthy();

    const profile = await call(me, { token });
    expect(profile.json?.data.user.email).toBe(email);

    const patched = await call(patchMe, { method: "PATCH", token, body: { timezone: "Europe/Istanbul", locale: "en" } });
    expect(patched.status).toBe(200);
    expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ timezone: "Europe/Istanbul", locale: "en" });

    const out = await call(logout, { token, body: {} });
    expect(out.status).toBe(200);
    expect((await call(me, { token })).json?.data.user).toBeNull();
  });

  it("blocks cross-site requests that carry the session cookie (CSRF)", async () => {
    const { token } = await makeUser();
    const r = await call(patchMe, { method: "PATCH", token, body: { displayName: "Hacked" }, origin: "https://evil.example" });
    expect(r.status).toBe(403);
  });

  it("rate-limits repeated sign-in attempts per client", async () => {
    const ip = "203.0.113.77";
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await call(login, { body: { email, password: "wrong password!" }, ip })).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("refuses sessions of suspended accounts", async () => {
    const { user, token } = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });
    expect((await call(me, { token })).json?.data.user).toBeNull();
  });
});

describe("Telegram authentication (server-side signature check)", () => {
  const tgUser = (id: number) => JSON.stringify({ id, first_name: "Jasur", username: `jasur_${id}`, language_code: "uz" });
  const authDate = () => String(Math.floor(Date.now() / 1000));

  it("creates a user from valid Mini App initData and returns a bearer token", async () => {
    const id = 7_000_000 + Math.floor(Math.random() * 1_000_000);
    const initData = signInitData({ auth_date: authDate(), user: tgUser(id), start_param: "live" }, TEST_BOT_TOKEN);
    // The Mini App is served from our own origin inside Telegram's webview.
    const r = await call(telegramAuth, { body: { initData } });
    expect(r.status).toBe(200);
    expect(r.json?.data.startParam).toBe("live");
    expect(r.json?.data.user).toMatchObject({ displayName: "Jasur", locale: "uz" });
    const bearer = r.json?.data.token as string;

    // The bearer token works where third-party cookies are unavailable (Telegram Web iframe).
    const profile = await call(me, { bearer });
    expect(profile.json?.data.user.telegramUsername).toBe(`jasur_${id}`);

    // Signing in again reuses the same account.
    await call(telegramAuth, { body: { initData: signInitData({ auth_date: authDate(), user: tgUser(id) }, TEST_BOT_TOKEN) } });
    expect(await prisma.user.count({ where: { telegramId: BigInt(id) } })).toBe(1);
  });

  it("never trusts identity data that was not signed by the bot token", async () => {
    const forged = signInitData({ auth_date: authDate(), user: tgUser(1) }, "999:attacker-bot");
    const r = await call(telegramAuth, { body: { initData: forged } });
    expect(r.status).toBe(401);
    expect(await prisma.user.count({ where: { telegramId: BigInt(1) } })).toBe(0);
  });

  it("rejects expired initData", async () => {
    const old = String(Math.floor(Date.now() / 1000) - 3 * 86_400);
    const r = await call(telegramAuth, { body: { initData: signInitData({ auth_date: old, user: tgUser(2) }, TEST_BOT_TOKEN) } });
    expect(r.status).toBe(401);
    expect(r.json?.error?.message).toMatch(/expired/);
  });

  it("accepts Login Widget data on the website", async () => {
    const id = 8_000_000 + Math.floor(Math.random() * 1_000_000);
    const widget = signLoginWidget({ id, first_name: "Elif", username: `elif_${id}`, auth_date: Number(authDate()) }, TEST_BOT_TOKEN);
    const r = await call(telegramAuth, { body: { widget } });
    expect(r.status).toBe(200);
    expect(r.res.headers.get("set-cookie")).toMatch(/achi_session=/);
  });
});
