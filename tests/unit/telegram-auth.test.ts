import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signInitData, signLoginWidget, validateInitData, validateLoginWidget } from "@/server/auth/telegram";

const BOT = "123456789:unit-test-token";
const now = Date.UTC(2026, 11, 9, 12, 0, 0);
const authDate = String(Math.floor(now / 1000) - 60);
const user = JSON.stringify({ id: 424242, first_name: "Aziz", username: "aziz_fan", language_code: "uz" });

describe("Mini App initData validation", () => {
  it("accepts data signed with the bot token", () => {
    const initData = signInitData({ auth_date: authDate, query_id: "AAE", user, start_param: "event_final" }, BOT);
    const r = validateInitData(initData, BOT, 86_400, now);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.user.id).toBe(424242);
      expect(r.user.username).toBe("aziz_fan");
      expect(r.startParam).toBe("event_final");
    }
  });

  it("matches Telegram's documented algorithm independently of the helper", () => {
    const fields = { auth_date: authDate, user };
    const dcs = Object.keys(fields).sort().map((k) => `${k}=${fields[k as keyof typeof fields]}`).join("\n");
    const secret = createHmac("sha256", "WebAppData").update(BOT).digest();
    const hash = createHmac("sha256", secret).update(dcs).digest("hex");
    const initData = new URLSearchParams({ ...fields, hash }).toString();
    expect(validateInitData(initData, BOT, 86_400, now).ok).toBe(true);
  });

  it("rejects data signed with a different bot token", () => {
    const initData = signInitData({ auth_date: authDate, user }, "999:other-bot");
    expect(validateInitData(initData, BOT, 86_400, now)).toEqual({ ok: false, reason: "hash_invalid" });
  });

  it("rejects a forged user (identity changed after signing)", () => {
    const signed = new URLSearchParams(signInitData({ auth_date: authDate, user }, BOT));
    signed.set("user", JSON.stringify({ id: 1, first_name: "Attacker" }));
    expect(validateInitData(signed.toString(), BOT, 86_400, now)).toEqual({ ok: false, reason: "hash_invalid" });
  });

  it("rejects stale auth_date", () => {
    const old = String(Math.floor(now / 1000) - 2 * 86_400);
    expect(validateInitData(signInitData({ auth_date: old, user }, BOT), BOT, 86_400, now)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects missing hash, missing user and empty input", () => {
    expect(validateInitData(`auth_date=${authDate}`, BOT, 86_400, now)).toEqual({ ok: false, reason: "hash_missing" });
    expect(validateInitData(signInitData({ auth_date: authDate }, BOT), BOT, 86_400, now)).toEqual({ ok: false, reason: "user_missing" });
    expect(validateInitData("", BOT)).toEqual({ ok: false, reason: "missing" });
  });
});

describe("Login Widget validation", () => {
  const fields = { id: 424242, first_name: "Aziz", username: "aziz_fan", auth_date: Number(authDate) };

  it("accepts widget data signed with SHA256(bot_token)", () => {
    const data = signLoginWidget(fields, BOT);
    const r = validateLoginWidget(data, BOT, 86_400, now);
    expect(r.ok && r.user.id).toBe(424242);
  });

  it("rejects tampered or expired widget data", () => {
    const data = signLoginWidget(fields, BOT);
    expect(validateLoginWidget({ ...data, id: 1 }, BOT, 86_400, now).ok).toBe(false);
    expect(validateLoginWidget(data, BOT, 30, now)).toEqual({ ok: false, reason: "expired" });
  });

  it("does not accept a Mini App signature as a widget signature", () => {
    const mini = new URLSearchParams(signInitData({ id: "424242", auth_date: authDate }, BOT));
    expect(validateLoginWidget(Object.fromEntries(mini), BOT, 86_400, now).ok).toBe(false);
  });
});
