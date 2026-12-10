/**
 * Seeds reference data (idempotent):
 *   npm run db:seed            → roles, sport categories, static pages, default settings
 *   npm run db:seed:samples    → also clearly-labelled development sample data
 *
 * Never run --with-samples against production: sample events are fictional.
 */
import "dotenv/config";
import { prisma } from "../src/server/db";
import { encrypt } from "../src/server/crypto";
import { SYSTEM_ROLES } from "../src/server/auth/rbac";
import { hashPassword } from "../src/server/auth/password";
import { PAGES } from "./seed-content";
import { theSportsDbProvider } from "../src/server/providers/data/thesportsdb";
import { jolpicaProvider } from "../src/server/providers/data/jolpica";
import { openligadbProvider } from "../src/server/providers/data/openligadb";
import { seedFollowedChannels, seedLiveChannels } from "./seed-channels";

const SPORTS = [
  { slug: "football", icon: "football", accent: "#2F7BFF", names: { uz: "Futbol", tr: "Futbol", en: "Football", ru: "Футбол" } },
  { slug: "ufc", icon: "mma", accent: "#E5484D", names: { uz: "UFC / MMA", tr: "UFC / MMA", en: "UFC / MMA", ru: "UFC / MMA" } },
  { slug: "tennis", icon: "tennis", accent: "#C6F432", names: { uz: "Tennis", tr: "Tenis", en: "Tennis", ru: "Теннис" } },
  { slug: "basketball", icon: "basketball", accent: "#FF8A1F", names: { uz: "Basketbol", tr: "Basketbol", en: "Basketball", ru: "Баскетбол" } },
  { slug: "volleyball", icon: "volleyball", accent: "#FFD23F", names: { uz: "Voleybol", tr: "Voleybol", en: "Volleyball", ru: "Волейбол" } },
  { slug: "boxing", icon: "boxing", accent: "#D6336C", names: { uz: "Boks", tr: "Boks", en: "Boxing", ru: "Бокс" } },
  { slug: "formula-1", icon: "motorsport", accent: "#F03E3E", names: { uz: "Formula 1", tr: "Formula 1", en: "Formula 1", ru: "Формула 1" } },
  { slug: "efootball", icon: "esports", accent: "#7C5CFF", names: { uz: "FC / eFootball", tr: "FC / eFootball", en: "FC / eFootball", ru: "FC / eFootball" } },
  { slug: "other", icon: "trophy", accent: "#8A93A8", names: { uz: "Boshqa sportlar", tr: "Diğer sporlar", en: "Other sports", ru: "Другие виды спорта" } },
];

/** Returns the stored localized JSON plus any locale keys it lacks, or null when nothing is missing. */
function withMissingLocales(stored: unknown, defaults: Record<string, string | undefined>): Record<string, string> | null {
  const current = stored && typeof stored === "object" ? (stored as Record<string, string>) : {};
  const missing = Object.entries(defaults).filter(([k, v]) => v && !current[k]);
  return missing.length ? { ...current, ...Object.fromEntries(missing) } as Record<string, string> : null;
}

async function seedReference() {
  for (const [name, def] of Object.entries(SYSTEM_ROLES)) {
    await prisma.role.upsert({
      where: { name },
      create: { name, label: def.label, permissions: def.permissions, isSystem: true },
      update: { label: def.label, permissions: def.permissions, isSystem: true },
    });
  }
  for (const [i, s] of SPORTS.entries()) {
    const existing = await prisma.sportCategory.findUnique({ where: { slug: s.slug } });
    if (!existing) {
      await prisma.sportCategory.create({ data: { slug: s.slug, icon: s.icon, accent: s.accent, names: s.names, sortOrder: (i + 1) * 10 } });
    } else {
      // add languages introduced later (e.g. ru) without overwriting names an admin edited
      const names = withMissingLocales(existing.names, s.names);
      if (names) await prisma.sportCategory.update({ where: { id: existing.id }, data: { names } });
    }
  }
  for (const p of PAGES) {
    const existing = await prisma.contentPage.findUnique({ where: { slug: p.slug } });
    if (!existing) {
      await prisma.contentPage.create({ data: { slug: p.slug, title: p.title, body: p.body } });
    } else {
      const title = withMissingLocales(existing.title, p.title);
      const body = withMissingLocales(existing.body, p.body);
      if (title || body) await prisma.contentPage.update({ where: { id: existing.id }, data: { ...(title ? { title } : {}), ...(body ? { body } : {}) } });
    }
  }
  const defaults: Record<string, unknown> = {
    "home.hero": { mode: "auto", eventId: null },
    "footer.links": [],
    "social.links": [],
    "playback.requireAuth": false,
    "contact.email": "",
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.systemSetting.upsert({ where: { key }, create: { key, value: value as object }, update: {} });
  }
  console.log("✓ reference data (roles, sports, pages, settings)");
}

/** Fictional development data, clearly labelled. Event times are relative to now. */
async function seedSamples() {
  const sport = async (slug: string) => (await prisma.sportCategory.findUniqueOrThrow({ where: { slug } })).id;
  const football = await sport("football");
  const ufc = await sport("ufc");
  const tennis = await sport("tennis");
  const basketball = await sport("basketball");

  const comp = (slug: string, name: string, sportId: string, shortName?: string) =>
    prisma.competition.upsert({ where: { slug }, create: { slug, name, shortName, sportId, country: "Sample" }, update: {} });
  const team = (slug: string, name: string, sportId: string, shortName: string) =>
    prisma.team.upsert({ where: { slug }, create: { slug, name, shortName, sportId, country: "Sample" }, update: {} });
  const athlete = (slug: string, name: string, sportId: string) => prisma.athlete.upsert({ where: { slug }, create: { slug, name, sportId, country: "Sample" }, update: {} });

  const league = await comp("sample-premier-league", "Sample Premier League", football, "SPL");
  const cup = await comp("sample-champions-cup", "Sample Champions Cup", football, "SCC");
  const fightNight = await comp("sample-fight-night", "Sample Fight Night", ufc);
  const open = await comp("sample-open", "Sample Open", tennis);
  const hoops = await comp("sample-basketball-league", "Sample Basketball League", basketball, "SBL");

  const lions = await team("samarkand-lions", "Samarkand Lions", football, "SAM");
  const falcons = await team("bukhara-falcons", "Bukhara Falcons", football, "BUK");
  const eagles = await team("tashkent-eagles", "Tashkent Eagles", football, "TAS");
  const wolves = await team("khiva-wolves", "Khiva Wolves", football, "KHI");
  const comets = await team("fergana-comets", "Fergana Comets", basketball, "FER");
  const titans = await team("namangan-titans", "Namangan Titans", basketball, "NAM");
  const f1 = await athlete("aziz-karimov-sample", "Aziz Karimov", ufc);
  const f2 = await athlete("emre-yildiz-sample", "Emre Yıldız", ufc);
  const t1 = await athlete("laylo-rashidova-sample", "Laylo Rashidova", tennis);
  const t2 = await athlete("elif-demir-sample", "Elif Demir", tennis);

  // Openly licensed test stream (Big Buck Bunny © Blender Foundation, CC BY 3.0) — for player testing only.
  let source = await prisma.streamSource.findFirst({ where: { name: "Development test stream" } });
  if (!source) {
    const url = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
    source = await prisma.streamSource.create({
      data: { name: "Development test stream", providerName: "Test content (CC BY 3.0)", kind: "HLS_PUBLIC", encryptedUrl: encrypt(url), host: new URL(url).host },
    });
    await prisma.contentLicense.create({
      data: {
        sourceId: source.id,
        licensor: "Blender Foundation",
        reference: "CC BY 3.0 — Big Buck Bunny (test content, not a sports broadcast)",
        territories: ["WORLD"],
        validFrom: new Date(Date.now() - 24 * 60 * 60 * 1000),
        notes: "Development only. Replace with licensed provider sources before launch.",
      },
    });
  }

  const now = Date.now();
  const at = (minutes: number) => new Date(now + minutes * 60_000);
  const samples = [
    { slug: "sample-lions-vs-falcons", title: "Samarkand Lions vs Bukhara Falcons", sportId: football, competitionId: league.id, startsAt: at(-35), endsAt: at(85), status: "LIVE" as const, featured: true, home: lions.id, away: falcons.id, stream: true },
    { slug: "sample-eagles-vs-wolves", title: "Tashkent Eagles vs Khiva Wolves", sportId: football, competitionId: cup.id, startsAt: at(90), endsAt: at(210), status: "SCHEDULED" as const, featured: true, home: eagles.id, away: wolves.id, stream: true },
    { slug: "sample-fight-night-main-event", title: "Sample Fight Night: Karimov vs Yıldız", sportId: ufc, competitionId: fightNight.id, startsAt: at(60 * 26), endsAt: at(60 * 29), status: "SCHEDULED" as const, featured: true, a: [f1.id, f2.id], stream: false },
    { slug: "sample-open-final", title: "Sample Open Final: Rashidova vs Demir", sportId: tennis, competitionId: open.id, startsAt: at(60 * 50), endsAt: at(60 * 53), status: "SCHEDULED" as const, featured: false, a: [t1.id, t2.id], stream: false },
    { slug: "sample-comets-vs-titans", title: "Fergana Comets vs Namangan Titans", sportId: basketball, competitionId: hoops.id, startsAt: at(-15), endsAt: at(120), status: "LIVE" as const, featured: false, home: comets.id, away: titans.id, stream: true },
  ];

  for (const s of samples) {
    const exists = await prisma.event.findUnique({ where: { slug: s.slug } });
    const data = {
      title: s.title,
      description: "Development sample data — fictional event used to test the platform. Not a real broadcast.",
      sportId: s.sportId,
      competitionId: s.competitionId,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      status: s.status,
      autoStatus: false,
      isPublished: true,
      publishedAt: new Date(),
      isFeatured: s.featured,
      venue: "Sample Arena",
    };
    const event = exists ? await prisma.event.update({ where: { id: exists.id }, data }) : await prisma.event.create({ data: { ...data, slug: s.slug } });
    await prisma.eventParticipant.deleteMany({ where: { eventId: event.id } });
    if ("home" in s && s.home && s.away) {
      await prisma.eventParticipant.createMany({ data: [{ eventId: event.id, side: "HOME", teamId: s.home }, { eventId: event.id, side: "AWAY", teamId: s.away }] });
    } else if ("a" in s && s.a) {
      await prisma.eventParticipant.createMany({ data: s.a.map((athleteId, i) => ({ eventId: event.id, side: "PARTICIPANT" as const, order: i, athleteId })) });
    }
    if (s.stream) await prisma.eventStream.upsert({ where: { eventId_sourceId: { eventId: event.id, sourceId: source.id } }, create: { eventId: event.id, sourceId: source.id, priority: 0, label: "Main feed" }, update: {} });
  }
  console.log(`✓ development samples (${samples.length} fictional events, 1 CC-BY test stream)`);

  // Local development accounts (".test" is a reserved TLD; these never exist in production).
  for (const acc of DEV_ACCOUNTS) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: acc.role } });
    const passwordHash = await hashPassword(acc.password);
    await prisma.user.upsert({
      where: { email: acc.email },
      create: { email: acc.email, displayName: acc.name, passwordHash, roleId: role.id },
      update: { passwordHash, roleId: role.id, status: "ACTIVE" },
    });
  }
  console.log(`✓ development accounts (${DEV_ACCOUNTS.map((a) => `${a.email} [${a.role}]`).join(", ")})`);
}

/** Development-only logins used by the local preview and e2e tests. See README › Development accounts. */
const DEV_ACCOUNTS = [
  { email: "admin@achi.test", password: "dev-admin-pass-2026", name: "Dev Admin", role: "SUPER_ADMIN" },
  { email: "editor@achi.test", password: "dev-editor-pass-2026", name: "Dev Editor", role: "EDITOR" },
  { email: "viewer@achi.test", password: "dev-viewer-pass-2026", name: "Test Viewer", role: "USER" },
] as const;

/**
 * First administrators for hosts without shell access (e.g. Render's free plan), from env vars:
 *  - BOOTSTRAP_ADMIN_TELEGRAM_IDS="123,456": these Telegram users become super admins; they sign in
 *    through the bot / Mini App / Login Widget (no password involved).
 *  - BOOTSTRAP_ADMIN_EMAIL + BOOTSTRAP_ADMIN_PASSWORD: creates an email super admin once. An existing
 *    account is never modified, so the variables can stay set (or be removed after first sign-in).
 */
async function seedBootstrapAdmins() {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "SUPER_ADMIN" } });
  const ids = (process.env.BOOTSTRAP_ADMIN_TELEGRAM_IDS ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{3,20}$/.test(s));
  for (const id of ids) {
    await prisma.user.upsert({
      where: { telegramId: BigInt(id) },
      create: { telegramId: BigInt(id), displayName: "Administrator", roleId: role.id },
      update: { roleId: role.id, status: "ACTIVE" },
    });
  }
  if (ids.length) console.log(`✓ ${ids.length} Telegram super admin(s) from BOOTSTRAP_ADMIN_TELEGRAM_IDS`);

  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (email || password) {
    // A configuration mistake here must not keep the site from starting: warn and skip.
    if (!email || !password) {
      console.warn("! BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must both be set — email admin skipped");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.warn("! BOOTSTRAP_ADMIN_EMAIL is not a valid email address — email admin skipped");
      return;
    }
    if (password.length < 12) {
      console.warn("! BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters — email admin skipped");
      return;
    }
    const exists = await prisma.user.findUnique({ where: { email } });
    if (!exists) {
      await prisma.user.create({ data: { email, displayName: "Administrator", passwordHash: await hashPassword(password), roleId: role.id } });
      console.log("✓ bootstrap super admin created from BOOTSTRAP_ADMIN_EMAIL");
    }
  }
}

/**
 * First deployment only: subscribe to the real data feeds so the site shows actual fixtures without a
 * manual admin step. Runs once (flag "feeds.bootstrapped"); feeds an admin deletes later are not
 * re-created. Formula 1 comes from Jolpica-F1 (full calendar) instead of TheSportsDB (one event).
 */
async function seedDefaultFeeds() {
  const flag = await prisma.systemSetting.findUnique({ where: { key: "feeds.bootstrapped" } });
  if (flag) return;
  if ((await prisma.dataFeed.count()) === 0) {
    const sports = new Map((await prisma.sportCategory.findMany({ select: { id: true, slug: true } })).map((s) => [s.slug, s.id]));
    const feeds = [
      ...theSportsDbProvider.presets
        // F1 → Jolpica (full calendar); Bundesliga → OpenLigaDB (in-play goals, whole matchdays)
        .filter((p) => p.sport !== "formula-1" && p.ref !== "4331")
        .map((p) => ({ name: p.name, provider: "thesportsdb", competitionRef: p.ref, sport: p.sport, syncIntervalMinutes: 60, liveIntervalMinutes: 5, daysBack: 7, daysAhead: 21 })),
      ...jolpicaProvider.presets.map((p) => ({ name: p.name, provider: "jolpica", competitionRef: p.ref, sport: p.sport, syncIntervalMinutes: 360, liveIntervalMinutes: 60, daysBack: 14, daysAhead: 60 })),
      ...openligadbProvider.presets
        .filter((p) => p.ref === "bl1")
        .map((p) => ({ name: `${p.name} (OpenLigaDB)`, provider: "openligadb", competitionRef: p.ref, season: String(new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1), sport: p.sport, syncIntervalMinutes: 60, liveIntervalMinutes: 2, daysBack: 7, daysAhead: 14 })),
    ];
    let n = 0;
    for (const { sport, ...f } of feeds) {
      const sportId = sports.get(sport);
      if (!sportId) continue;
      await prisma.dataFeed.create({ data: { ...f, sportId } });
      n++;
    }
    console.log(`✓ default data feeds (${n})`);
  }
  await prisma.systemSetting.create({ data: { key: "feeds.bootstrapped", value: { at: new Date().toISOString() } } });
}

async function main() {
  await seedReference();
  await seedBootstrapAdmins();
  await seedDefaultFeeds();
  await seedLiveChannels();
  await seedFollowedChannels();
  if (process.argv.includes("--with-samples")) {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed sample data in production");
    await seedSamples();
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
