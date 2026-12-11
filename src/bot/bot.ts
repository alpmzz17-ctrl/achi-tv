import { Bot, type Context, InlineKeyboard } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import { prisma } from "@/server/db";
import { env, miniAppUrl } from "@/server/env";
import { logger } from "@/server/logger";
import { escapeHtml, isButtonUrl } from "@/server/telegram/api";
import { consumeTelegramLinkToken, upsertTelegramUser } from "@/server/services/users";
import { eventsForDays, getEventDetail, liveEvents, todayKey, upcomingEvents } from "@/server/services/events";
import { addFavorite, favoriteEventIds, listFavorites, removeFavoriteByTarget } from "@/server/services/favorites";
import { getPreferences, subscribe, unsubscribe, updatePreferences } from "@/server/services/notifications";
import { listPublicChannels } from "@/server/services/channels";
import { getSetting } from "@/server/services/settings";
import { normalizeLocale, LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { addDays, formatDate, formatDateTime, formatTime } from "@/lib/format";
import type { EventCardDTO, PreferencesDTO } from "@/lib/types";
import { getDictionary } from "@/lib/i18n";
import { isInPlay, showsScore } from "@/lib/status";
import { botTexts, type BotTexts } from "./texts";

export type AppUser = { id: string; locale: Locale; timezone: string; status: string };
export type BotContext = Context & { appUser?: AppUser; locale: Locale; t: BotTexts };

const LIST_LIMIT = 10;

function appBase() {
  return env().APP_URL.replace(/\/$/, "");
}

/**
 * Event button: Mini App (web_app) when https is available, otherwise a regular link, otherwise none.
 * It says "Watch" only when the event is in play and has a licensed stream; otherwise "Details".
 */
function watchButton(t: BotTexts, slug: string, watchable: boolean): InlineKeyboardButton | null {
  const text = watchable ? t.watch : t.details;
  const mini = `${miniAppUrl().replace(/\/$/, "")}/events/${slug}`;
  if (isButtonUrl(mini)) return { text, web_app: { url: mini } };
  const web = `${appBase()}/events/${slug}`;
  if (isButtonUrl(web)) return { text, url: web };
  return null;
}

function shareButton(t: BotTexts, e: { slug: string; title: string }): InlineKeyboardButton | null {
  const username = env().TELEGRAM_BOT_USERNAME;
  const link = username ? `https://t.me/${username}?start=event_${e.slug}` : `${appBase()}/events/${e.slug}`;
  if (!isButtonUrl(link)) return null;
  return { text: t.share, url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(e.title)}` };
}

function participantsLine(e: EventCardDTO) {
  const home = e.participants.find((p) => p.side === "HOME");
  const away = e.participants.find((p) => p.side === "AWAY");
  if (home && away) {
    const score = home.score != null && away.score != null ? ` ${home.score}:${away.score} ` : " — ";
    return `${escapeHtml(home.name)}${score}${escapeHtml(away.name)}`;
  }
  const others = e.participants.filter((p) => p.side === "PARTICIPANT").map((p) => escapeHtml(p.name));
  return others.length ? others.join(" · ") : null;
}

export function eventCardText(e: EventCardDTO, t: BotTexts, locale: Locale, tz: string) {
  const status = getDictionary(locale).status[e.status];
  const head = [
    isInPlay(e.status) ? `● <b>${e.status === "LIVE" ? t.live_ : status}</b>${e.status === "LIVE" && e.statusDetail ? ` ${escapeHtml(e.statusDetail)}` : ""}` : e.status !== "SCHEDULED" ? `<b>${status}</b>` : null,
    escapeHtml(e.sport.name),
    e.competition ? escapeHtml(e.competition.name) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const lines = [head, `<b>${escapeHtml(e.title)}</b>`];
  const p = participantsLine(e);
  if (p && p !== escapeHtml(e.title)) lines.push(p);
  lines.push(`${t.starts}: ${formatDateTime(e.startsAt, locale, tz)} (${tz})`);
  // video state, same wording as the site: verified / linked but not live / awaiting access / none
  if (e.status !== "FINISHED") {
    const d = getDictionary(locale).event;
    const video = { AVAILABLE: `▶ ${d.videoAvailable}`, WAITING: `◷ ${d.videoWaiting}`, PENDING: d.videoPending, NONE: d.videoNone }[e.video];
    lines.push(`<i>${escapeHtml(video)}</i>`);
  }
  if (!isButtonUrl(`${appBase()}/events/${e.slug}`)) lines.push(`${appBase()}/events/${e.slug}`);
  return lines.join("\n");
}

function eventLine(e: EventCardDTO, locale: Locale, tz: string, withDate = false) {
  const when =
    e.status === "LIVE"
      ? `●${e.statusDetail ? ` ${escapeHtml(e.statusDetail)}` : ""}`
      : e.status !== "SCHEDULED"
        ? `${isInPlay(e.status) ? "● " : ""}${getDictionary(locale).status[e.status]}`
        : withDate
          ? `${formatDate(e.startsAt, locale, tz)} ${formatTime(e.startsAt, locale, tz)}`
          : formatTime(e.startsAt, locale, tz);
  const home = e.participants.find((p) => p.side === "HOME");
  const away = e.participants.find((p) => p.side === "AWAY");
  const scored = showsScore(e.status) && home && away && home.score != null && away.score != null;
  const label = scored ? `${escapeHtml(home.name)} <b>${escapeHtml(home.score!)}:${escapeHtml(away.score!)}</b> ${escapeHtml(away.name)}` : escapeHtml(e.title);
  return `${when}  ${label}${e.competition ? ` <i>· ${escapeHtml(e.competition.shortName ?? e.competition.name)}</i>` : ""}`;
}

/** Live scores plus today's finished results (both with and without a broadcast). */
async function sendScores(ctx: BotContext) {
  const tz = ctx.appUser?.timezone ?? env().DEFAULT_TIMEZONE;
  const [live, today] = await Promise.all([liveEvents(ctx.locale), eventsForDays(ctx.locale, tz, todayKey(tz), 1)]);
  const finished = today.filter((e) => e.status === "FINISHED");
  if (!live.length && !finished.length) return ctx.reply(ctx.t.noScores);
  const lines: string[] = [];
  if (live.length) lines.push(ctx.t.scoresHeader, "", ...live.slice(0, 15).map((e) => eventLine(e, ctx.locale, tz)));
  if (finished.length) lines.push(...(lines.length ? [""] : []), ctx.t.resultsHeader, "", ...finished.slice(-15).map((e) => eventLine(e, ctx.locale, tz)));
  return ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: listKeyboard(live.slice(0, LIST_LIMIT)), link_preview_options: { is_disabled: true } });
}

/**
 * Authorized 24/7 channels that passed their last automatic check. Each button opens the channel
 * in the Mini App (or the website when the Mini App URL is not https); offline ones are not offered.
 */
async function sendChannels(ctx: BotContext) {
  const live = (await listPublicChannels(ctx.locale)).filter((c) => c.status === "LIVE");
  if (!live.length) return ctx.reply(ctx.t.noChannels);
  const kb = new InlineKeyboard();
  for (const c of live.slice(0, 20)) {
    const label = `${c.name} · ${c.sport.name}`.slice(0, 60);
    const mini = `${miniAppUrl().replace(/\/$/, "")}/channels/${c.slug}`;
    const web = `${appBase()}/channels/${c.slug}`;
    if (isButtonUrl(mini)) kb.webApp(label, mini).row();
    else if (isButtonUrl(web)) kb.url(label, web).row();
  }
  const text = [ctx.t.channelsHeader, "", ...live.slice(0, 20).map((c) => `• ${escapeHtml(c.name)} — ${escapeHtml(c.sport.name)}`)].join("\n");
  return ctx.reply(text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
}

/**
 * Where to watch UFC live. Live UFC events are licensed in Uzbekistan to the official UFC Fight Pass
 * platform (setting "ufc.officialUrl", default fightpass.uz), so the bot links there; it does not play
 * them. Below it, the free official MMA channels on ACHİ TV that passed their last check.
 */
async function sendUfcLive(ctx: BotContext) {
  const officialUrl = await getSetting<string>("ufc.officialUrl", "https://fightpass.uz/");
  const mma = (await listPublicChannels(ctx.locale, { sport: "ufc" })).filter((c) => c.status === "LIVE");
  const kb = new InlineKeyboard();
  if (isButtonUrl(officialUrl)) kb.url(ctx.t.ufcOfficial, officialUrl).row();
  for (const c of mma.slice(0, 10)) {
    const mini = `${miniAppUrl().replace(/\/$/, "")}/channels/${c.slug}`;
    const web = `${appBase()}/channels/${c.slug}`;
    if (isButtonUrl(mini)) kb.webApp(c.name.slice(0, 60), mini).row();
    else if (isButtonUrl(web)) kb.url(c.name.slice(0, 60), web).row();
  }
  const lines = [ctx.t.ufcLiveText, "", mma.length ? ctx.t.ufcFreeChannels : ctx.t.ufcNoFreeChannels, ...mma.slice(0, 10).map((c) => `• ${escapeHtml(c.name)}`)];
  return ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
}

function listKeyboard(events: EventCardDTO[]) {
  const kb = new InlineKeyboard();
  events.slice(0, LIST_LIMIT).forEach((e, i) => {
    kb.text(`${i + 1}. ${e.title}`.slice(0, 60), `ev:${e.id}`).row();
  });
  return kb;
}

async function cardKeyboard(ctx: BotContext, e: { id: string; slug: string; title: string; status: EventCardDTO["status"]; hasStream: boolean; officialWatch: EventCardDTO["officialWatch"] }) {
  const kb = new InlineKeyboard();
  const watch = watchButton(ctx.t, e.slug, isInPlay(e.status) && e.hasStream);
  if (watch) kb.add(watch).row();
  // the rights holder's own platform (opens outside Telegram; ACHİ TV does not play it)
  if (e.status !== "FINISHED" && e.status !== "CANCELLED") {
    for (const l of e.officialWatch.slice(0, 3)) if (isButtonUrl(l.url)) kb.url(`↗ ${l.name}`.slice(0, 60), l.url).row();
  }
  let saved = false;
  let reminding = false;
  if (ctx.appUser) {
    const [fav, sub] = await Promise.all([
      prisma.favorite.count({ where: { userId: ctx.appUser.id, eventId: e.id } }),
      prisma.notificationSubscription.count({ where: { userId: ctx.appUser.id, eventId: e.id } }),
    ]);
    saved = fav > 0;
    reminding = sub > 0;
  }
  kb.text(saved ? `✓ ${ctx.t.saved}` : ctx.t.save, `fav:${e.id}`).text(reminding ? `✓ ${ctx.t.reminding}` : ctx.t.remind, `sub:${e.id}`).row();
  const share = shareButton(ctx.t, e);
  if (share) kb.add(share);
  return kb;
}

async function sendEventCard(ctx: BotContext, idOrSlug: string) {
  const e = await getEventDetail(idOrSlug, ctx.locale);
  if (!e) return ctx.reply(ctx.t.notFound);
  const tz = ctx.appUser?.timezone ?? env().DEFAULT_TIMEZONE;
  return ctx.reply(eventCardText(e, ctx.t, ctx.locale, tz), { parse_mode: "HTML", reply_markup: await cardKeyboard(ctx, e), link_preview_options: { is_disabled: true } });
}

async function sendList(ctx: BotContext, header: string, events: EventCardDTO[], empty: string, withDate = false) {
  if (!events.length) return ctx.reply(empty);
  const tz = ctx.appUser?.timezone ?? env().DEFAULT_TIMEZONE;
  const shown = events.slice(0, LIST_LIMIT);
  const text = [header, "", ...shown.map((e) => eventLine(e, ctx.locale, tz, withDate)), ...(events.length > LIST_LIMIT ? ["", ctx.t.more] : [])].join("\n");
  return ctx.reply(text, { parse_mode: "HTML", reply_markup: listKeyboard(shown), link_preview_options: { is_disabled: true } });
}

/** Two-by-two language picker; the active language is ticked. */
function languageKeyboard(current: Locale) {
  const kb = new InlineKeyboard();
  LOCALES.forEach((l, i) => {
    kb.text(`${l === current ? "✓ " : ""}${LOCALE_LABELS[l].name}`, `lang:${l}`);
    if (i % 2 === 1) kb.row();
  });
  return kb;
}

function mainMenu(t: BotTexts) {
  const kb = new InlineKeyboard();
  const mini = miniAppUrl();
  if (isButtonUrl(mini)) kb.webApp(t.openApp, mini).row();
  else if (isButtonUrl(appBase())) kb.url(t.openApp, appBase()).row();
  kb.text(t.live, "cmd:live").text(t.scores, "cmd:scores").row();
  kb.text(t.channels, "cmd:channels").text(t.ufcLive, "cmd:ufclive").row();
  kb.text(t.today, "cmd:today").row();
  kb.text(t.schedule, "cmd:schedule").text(t.favorites, "cmd:favorites").row();
  kb.text(t.notifications, "cmd:notifications").text(t.language, "cmd:language");
  return kb;
}

const PREF_KEYS = ["notifyNewEvents", "notifyStartingSoon", "notifyLive", "notifyStatusChange", "notifyAnnouncements", "telegramEnabled"] as const;

function prefsKeyboard(t: BotTexts, p: PreferencesDTO) {
  const kb = new InlineKeyboard();
  for (const k of PREF_KEYS) kb.text(`${p[k] ? "✓" : "✕"} ${t.prefs[k]} — ${p[k] ? t.on : t.off}`, `pref:${k}`).row();
  return kb;
}

function scheduleNav(offset: number, locale: Locale, tz: string) {
  const today = todayKey(tz);
  const kb = new InlineKeyboard();
  if (offset > 0) kb.text(`‹ ${formatDate(`${addDays(today, offset - 1)}T12:00:00Z`, locale, "UTC")}`, `day:${offset - 1}`);
  if (offset < 14) kb.text(`${formatDate(`${addDays(today, offset + 1)}T12:00:00Z`, locale, "UTC")} ›`, `day:${offset + 1}`);
  return kb;
}

async function sendDay(ctx: BotContext, offset: number) {
  const tz = ctx.appUser?.timezone ?? env().DEFAULT_TIMEZONE;
  const day = addDays(todayKey(tz), offset);
  const events = await eventsForDays(ctx.locale, tz, day, 1);
  const header = offset === 0 ? ctx.t.todayHeader : `<b>${formatDate(`${day}T12:00:00Z`, ctx.locale, "UTC", { weekday: "long", day: "numeric", month: "long" })}</b>`;
  const shown = events.slice(0, LIST_LIMIT);
  const text = events.length ? [header, "", ...shown.map((e) => eventLine(e, ctx.locale, tz))].join("\n") : `${header}\n\n${ctx.t.noEvents}`;
  const nav = scheduleNav(offset, ctx.locale, tz).inline_keyboard[0] ?? [];
  const keyboard = new InlineKeyboard([...listKeyboard(shown).inline_keyboard, nav]);
  return ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard, link_preview_options: { is_disabled: true } });
}

async function sportList(ctx: BotContext, slug: string) {
  const [live, upcoming] = await Promise.all([liveEvents(ctx.locale, slug), upcomingEvents(ctx.locale, { sport: slug, limit: 10 })]);
  const sport = await prisma.sportCategory.findUnique({ where: { slug } });
  const name = sport ? ((sport.names as Record<string, string>)[ctx.locale] ?? slug) : slug;
  return sendList(ctx, botTexts(ctx.locale).sportHeader(escapeHtml(name)), [...live, ...upcoming], ctx.t.noEvents, true);
}

export function createBot(token: string) {
  const bot = new Bot<BotContext>(token);

  // Registration + Telegram user id synchronization on every update.
  bot.use(async (ctx, next) => {
    ctx.locale = normalizeLocale(ctx.from?.language_code, env().DEFAULT_LOCALE);
    if (ctx.from && !ctx.from.is_bot) {
      const user = await upsertTelegramUser({
        id: ctx.from.id,
        first_name: ctx.from.first_name,
        last_name: ctx.from.last_name,
        username: ctx.from.username,
        language_code: ctx.from.language_code,
      });
      if (user.status !== "ACTIVE") return; // suspended accounts are ignored
      ctx.appUser = { id: user.id, locale: normalizeLocale(user.locale), timezone: user.timezone, status: user.status };
      ctx.locale = ctx.appUser.locale;
    }
    ctx.t = botTexts(ctx.locale);
    await next();
  });

  bot.command("start", async (ctx) => {
    const payload = ctx.match?.trim();
    if (payload?.startsWith("link_") && ctx.from) {
      const r = await consumeTelegramLinkToken(payload.slice(5), { id: ctx.from.id, username: ctx.from.username, first_name: ctx.from.first_name });
      return ctx.reply(r.ok ? ctx.t.linked : r.reason === "already_linked" ? ctx.t.linkTaken : ctx.t.linkInvalid);
    }
    if (payload?.startsWith("event_")) return sendEventCard(ctx, payload.slice(6));
    const name = escapeHtml(ctx.from?.first_name ?? "");
    await ctx.reply(ctx.t.welcome(name), { parse_mode: "HTML", reply_markup: mainMenu(ctx.t) });
    // language choice right away (the current one is pre-selected from Telegram or the saved profile)
    return ctx.reply(ctx.t.chooseLanguage, { reply_markup: languageKeyboard(ctx.locale) });
  });

  bot.command("help", (ctx) => ctx.reply(ctx.t.help, { parse_mode: "HTML", reply_markup: mainMenu(ctx.t) }));
  bot.command("live", async (ctx) => sendList(ctx, ctx.t.liveHeader, await liveEvents(ctx.locale), ctx.t.noLive));
  bot.command("today", (ctx) => sendDay(ctx, 0));
  bot.command("schedule", async (ctx) => sendList(ctx, ctx.t.scheduleHeader, await upcomingEvents(ctx.locale, { limit: 20 }), ctx.t.noEvents, true));
  bot.command("football", (ctx) => sportList(ctx, "football"));
  bot.command("ufc", (ctx) => sportList(ctx, "ufc"));
  bot.command("tennis", (ctx) => sportList(ctx, "tennis"));
  bot.command("basketball", (ctx) => sportList(ctx, "basketball"));
  bot.command("f1", (ctx) => sportList(ctx, "formula-1"));
  bot.command("scores", (ctx) => sendScores(ctx));
  bot.command("channels", (ctx) => sendChannels(ctx));
  bot.command("ufclive", (ctx) => sendUfcLive(ctx));
  bot.command("favorites", async (ctx) => {
    if (!ctx.appUser) return;
    const favs = await listFavorites(ctx.appUser.id, ctx.locale);
    const events = favs.filter((f) => f.event).map((f) => f.event!);
    return sendList(ctx, ctx.t.favoritesHeader, events, ctx.t.noFavorites, true);
  });
  bot.command("notifications", async (ctx) => {
    if (!ctx.appUser) return;
    return ctx.reply(ctx.t.notifTitle, { parse_mode: "HTML", reply_markup: prefsKeyboard(ctx.t, await getPreferences(ctx.appUser.id)) });
  });
  bot.command("language", (ctx) => ctx.reply(ctx.t.chooseLanguage, { reply_markup: languageKeyboard(ctx.locale) }));

  bot.callbackQuery(/^cmd:(\w+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const cmd = ctx.match[1];
    if (cmd === "live") return sendList(ctx, ctx.t.liveHeader, await liveEvents(ctx.locale), ctx.t.noLive);
    if (cmd === "today") return sendDay(ctx, 0);
    if (cmd === "scores") return sendScores(ctx);
    if (cmd === "channels") return sendChannels(ctx);
    if (cmd === "ufclive") return sendUfcLive(ctx);
    if (cmd === "schedule") return sendList(ctx, ctx.t.scheduleHeader, await upcomingEvents(ctx.locale, { limit: 20 }), ctx.t.noEvents, true);
    if (cmd === "favorites" && ctx.appUser) {
      const favs = await listFavorites(ctx.appUser.id, ctx.locale);
      return sendList(ctx, ctx.t.favoritesHeader, favs.filter((f) => f.event).map((f) => f.event!), ctx.t.noFavorites, true);
    }
    if (cmd === "notifications" && ctx.appUser) return ctx.reply(ctx.t.notifTitle, { parse_mode: "HTML", reply_markup: prefsKeyboard(ctx.t, await getPreferences(ctx.appUser.id)) });
    if (cmd === "language") return ctx.reply(ctx.t.chooseLanguage, { reply_markup: languageKeyboard(ctx.locale) });
  });

  bot.callbackQuery(/^ev:(\w+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    return sendEventCard(ctx, ctx.match[1]!);
  });

  bot.callbackQuery(/^day:(-?\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const offset = Math.max(0, Math.min(14, Number(ctx.match[1])));
    return sendDay(ctx, offset);
  });

  bot.callbackQuery(/^fav:(\w+)$/, async (ctx) => {
    if (!ctx.appUser) return ctx.answerCallbackQuery();
    const eventId = ctx.match[1]!;
    const ids = await favoriteEventIds(ctx.appUser.id);
    try {
      if (ids.has(eventId)) await removeFavoriteByTarget(ctx.appUser.id, "EVENT", eventId);
      else await addFavorite(ctx.appUser.id, "EVENT", eventId);
    } catch {
      return ctx.answerCallbackQuery({ text: ctx.t.unavailable });
    }
    await ctx.answerCallbackQuery({ text: ids.has(eventId) ? "✕" : `✓ ${ctx.t.saved}` });
    const e = await getEventDetail(eventId, ctx.locale);
    if (e) await ctx.editMessageReplyMarkup({ reply_markup: await cardKeyboard(ctx, e) }).catch(() => {});
  });

  bot.callbackQuery(/^sub:(\w+)$/, async (ctx) => {
    if (!ctx.appUser) return ctx.answerCallbackQuery();
    const eventId = ctx.match[1]!;
    const existing = await prisma.notificationSubscription.count({ where: { userId: ctx.appUser.id, eventId } });
    try {
      if (existing) await unsubscribe(ctx.appUser.id, "EVENT", eventId);
      else await subscribe(ctx.appUser.id, "EVENT", eventId);
    } catch {
      return ctx.answerCallbackQuery({ text: ctx.t.unavailable });
    }
    await ctx.answerCallbackQuery({ text: existing ? "✕" : `✓ ${ctx.t.reminding}` });
    const e = await getEventDetail(eventId, ctx.locale);
    if (e) await ctx.editMessageReplyMarkup({ reply_markup: await cardKeyboard(ctx, e) }).catch(() => {});
  });

  bot.callbackQuery(/^pref:(\w+)$/, async (ctx) => {
    if (!ctx.appUser) return ctx.answerCallbackQuery();
    const key = ctx.match[1] as (typeof PREF_KEYS)[number];
    if (!PREF_KEYS.includes(key)) return ctx.answerCallbackQuery();
    const current = await getPreferences(ctx.appUser.id);
    const next = await updatePreferences(ctx.appUser.id, { [key]: !current[key] });
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: prefsKeyboard(ctx.t, next) }).catch(() => {});
  });

  bot.callbackQuery(/^lang:(uz|tr|en|ru)$/, async (ctx) => {
    if (!ctx.appUser) return ctx.answerCallbackQuery();
    const locale = ctx.match[1] as Locale;
    await prisma.user.update({ where: { id: ctx.appUser.id }, data: { locale } });
    ctx.locale = locale;
    ctx.t = botTexts(locale);
    await ctx.answerCallbackQuery({ text: ctx.t.langChanged });
    return ctx.reply(ctx.t.help, { parse_mode: "HTML", reply_markup: mainMenu(ctx.t) });
  });

  bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery());

  bot.catch((err) => {
    logger.error({ err: err.error, update: err.ctx.update.update_id }, "bot handler error");
  });

  return bot;
}

/** Registers localized command lists and the chat menu button. Safe to call on every start. */
export async function configureBot(bot: Bot<BotContext>) {
  for (const locale of LOCALES) {
    const t = botTexts(locale);
    const commands = [
      { command: "start", description: t.openApp },
      { command: "live", description: t.live },
      { command: "scores", description: t.scores },
      { command: "channels", description: t.channels },
      { command: "ufclive", description: t.ufcLive.replace(/^\S+\s/, "") },
      { command: "today", description: t.today },
      { command: "schedule", description: t.schedule },
      { command: "football", description: t.cmd.football },
      { command: "ufc", description: t.cmd.ufc },
      { command: "tennis", description: t.cmd.tennis },
      { command: "basketball", description: t.cmd.basketball },
      { command: "f1", description: t.cmd.f1 },
      { command: "favorites", description: t.favorites },
      { command: "notifications", description: t.notifications },
      { command: "language", description: t.language },
      { command: "help", description: t.cmd.help },
    ];
    await bot.api.setMyCommands(commands, locale === "en" ? {} : { language_code: locale });
  }
  const mini = miniAppUrl();
  if (isButtonUrl(mini)) await bot.api.setChatMenuButton({ menu_button: { type: "web_app", text: "ACHİ TV", web_app: { url: mini } } });
}
