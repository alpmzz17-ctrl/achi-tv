/**
 * Official 24/7 live sports channels verified on 2026-12-10/11 (docs/LIVE_CHANNELS_AUDIT.md).
 *
 * Every entry is the rights holder's OWN channel streaming its OWN content, with embedding enabled
 * (YouTube oEmbed 200). It is played through YouTube's embedded player, unmodified.
 * Compilation / re-upload channels and IPTV relays were rejected and are not listed.
 * Logos are the broadcasters' own channel avatars (yt3.googleusercontent.com), credited by source.
 */
import { prisma } from "../src/server/db";
import { encrypt } from "../src/server/crypto";

type SeedChannel = {
  slug: string;
  name: string;
  sport: string;
  country: string;
  language: string;
  handle: string;
  channelId: string;
  videoId: string;
  licensor: string;
  logo: string;
  description: string;
};

const AV = "https://yt3.googleusercontent.com/";

export const OFFICIAL_LIVE_CHANNELS: SeedChannel[] = [
  { slug: "peak-fighting-247", name: "Peak Fighting 24/7", sport: "ufc", country: "US", language: "en", handle: "@PeakFighting", channelId: "UCns44B3GkzcG9k0objeyN_w", videoId: "5FOxrzVMBbA", licensor: "Peak Fighting", logo: `${AV}7jr2pNqC67vX98iFkpmkHQRKywC09FJa7zPI14N1YX3ix_Ybjuj5kQp_yra1kELixiYwvSECsg=s240-c-k-c0x00ffffff-no-rj`, description: "Full Peak Fighting MMA events, non-stop, from the promotion's own channel." },
  { slug: "bellator-mma-247", name: "Bellator MMA 24/7", sport: "ufc", country: "US", language: "en", handle: "@BellatorMMA", channelId: "UCnkMTsKYqhHm6l6GQzg4szg", videoId: "8abIh8r3sZg", licensor: "Bellator MMA", logo: `${AV}ytc/AIdro_n68e7Fzy6GX6LKjIrys4CuBhWU7nFeZF4q7BXJ6k4XOcI=s240-c-k-c0x00ffffff-no-rj`, description: "Bellator's own fight library around the clock." },
  { slug: "talksport-247", name: "talkSPORT 24/7", sport: "football", country: "GB", language: "en", handle: "@talkSPORT", channelId: "UCWw6scNyopJ0yjMu1SyOEyw", videoId: "uLWEssCrXYc", licensor: "talkSPORT (News UK Broadcasting)", logo: `${AV}i_nrwhCjuhW-XibmYmGBLptarZmwXf5qma5vXgVEVZKR7FkpPvjx4oWt5vUccCBI2WIn3RscRFI=s240-c-k-c0x00ffffff-no-rj`, description: "talkSPORT's live football talk and phone-ins (studio programme, not match footage)." },
  { slug: "a-spor", name: "A Spor", sport: "football", country: "TR", language: "tr", handle: "@ASpor", channelId: "UCJElRTCNEmLemgirqvsW63Q", videoId: "DwFLd1Mg0eE", licensor: "A Spor (Turkuvaz Media)", logo: `${AV}zgTtu7v81OZRBTXxhyFQGYPXruHdH1JjM9Fpmev3KYPuSgXYQ8ixoZLUntwWJ_fsCyBb4RJW=s240-c-k-c0x00ffffff-no-rj`, description: "The Turkish sports channel's own live simulcast on YouTube." },
  { slug: "locked-on-nba-247", name: "Locked On NBA 24/7", sport: "basketball", country: "US", language: "en", handle: "@LockedOnNBA", channelId: "UCZkd1SsoIdSY-8FEvvwRyEw", videoId: "9z3u0bzmg88", licensor: "Locked On Podcast Network", logo: `${AV}XtOYINuph81oQJPNvebBFZGR-_hpsDSPyQRPWv8Vw_P5S1SdYzTjh3Lql-t3Qcseu86Ui_1BxJ4=s240-c-k-c0x00ffffff-no-rj`, description: "NBA news and analysis shows, non-stop (talk, not game footage)." },
  { slug: "floracing-247", name: "FloRacing 24/7", sport: "other", country: "US", language: "en", handle: "@floracing", channelId: "UCsBpaO5MA7_eXMabkdzT8ZA", videoId: "YA1ruaeoZZY", licensor: "FloSports (FloRacing)", logo: `${AV}O1Z4Onhuo5Cpawan_MWhQ-ypa8qAKMzWWjJhqsBD1Gfs_n0kkFJGnORL3m__AeJtMgSfHDm7-A=s240-c-k-c0x00ffffff-no-rj`, description: "Dirt-track and motorsport racing from FloRacing's own archive." },
  { slug: "flohockey-247", name: "FloHockey 24/7", sport: "other", country: "US", language: "en", handle: "@FloHockey", channelId: "UCoDZ1gwkbsZ9KGD2VdzG6DA", videoId: "9aMu8HuYpRk", licensor: "FloSports (FloHockey)", logo: `${AV}Wd3WvLdSG5YhJg9SMeaQ9VJQYllOni258TH1_SIu_8Z1CrH5Cro-xy0CO-Dp9_OvEUUGQLJi1g=s240-c-k-c0x00ffffff-no-rj`, description: "Ice hockey games and shows from FloHockey." },
  { slug: "fuel-tv-moto", name: "FUEL TV Moto", sport: "other", country: "INT", language: "en", handle: "@FUELTVMoto", channelId: "UCnRtdFyCau444ZFg9jlLgLA", videoId: "GxkTaIKKzcc", licensor: "FUEL TV", logo: `${AV}tATyG0CnMqzxKi9U9pKX9hRlY2tGvpyrE4es8_GqaYNvEcwQw2LrVXjwiE__EY99IYVVH_dB=s240-c-k-c0x00ffffff-no-rj`, description: "Freestyle motocross and action sports from FUEL TV." },
  { slug: "squashtv-247", name: "SQUASHTV 24/7", sport: "other", country: "INT", language: "en", handle: "@squashtv", channelId: "UCklie6BM0fhFvzWYqQVoCTA", videoId: "8Th2hgkl1v8", licensor: "Professional Squash Association (SQUASHTV)", logo: `${AV}wGVd3VftBIq5c6Iyki7MIB9uQEI40rlD-YRiUSooGdekZBLIIpPy7lWuqkZ_qKt2nToqCDs9Hw=s240-c-k-c0x00ffffff-no-rj`, description: "PSA World Tour squash matches, non-stop." },
  { slug: "setka-cup-live", name: "Setka Cup Live (table tennis)", sport: "other", country: "INT", language: "en", handle: "@setkacuplive", channelId: "UCrWV4O66m_Xs_ZPovvPYiQg", videoId: "H3DKqPkc0Nw", licensor: "Setka Cup", logo: `${AV}2lWN6T3dQi0OmIt-zdFO5lZ440WktLaDERpzyoYq4f6JS0ZEbvPHhSrwwWj4aW-vIZCmSPZJ=s240-c-k-c0x00ffffff-no-rj`, description: "Live table-tennis tournament matches from the league's own channel." },
];

/**
 * Official channels that go live only from time to time (no 24/7 stream). The source points at the
 * channel's current live stream; it stays OFFLINE (no player, not in the bot) until the worker, with
 * YOUTUBE_API_KEY set, finds a live, public, embeddable broadcast on that same channel.
 */
export const FOLLOWED_OFFICIAL_CHANNELS: Omit<SeedChannel, "videoId">[] = [
  { slug: "zor-tv", name: "ZO'R TV", sport: "football", country: "UZ", language: "uz", handle: "@ZORTVUZ", channelId: "UCisKdSbTsPt16yGuN4iNgrA", licensor: "ZO'R TV", logo: `${AV}IN5-1buB3G0qrVAZ1Vp-AIeLAtgMmeeOuAUr1W63U53onq7OLWe-QiK7PXZy2AxeQQYzYOjSXC4=s240-c-k-c0x00ffffff-no-rj`, description: "ZO'R TV's own live broadcasts on its official YouTube channel (linked from zortv.uz). Shown only while the channel is live." },
  { slug: "setanta-sports-uzbekistan", name: "Setanta Sports Uzbekistan", sport: "football", country: "UZ", language: "uz", handle: "@SetantaSportsUzbekistan", channelId: "UCyADT4010l-6GjGLAM1azbw", licensor: "Setanta Sports (Eurasian Broadcasting Enterprise Ltd)", logo: `${AV}I0VOiei7xBAiuX4LIvGlkm1rb6-CZJqp8WfHGrcZv2lPC7F5M0qJL-vLTlJPvH58IA8wJ4jFww=s240-c-k-c0x00ffffff-no-rj`, description: "Setanta Sports' Uzbek-language YouTube channel (self-described official; links t.me/setanta_uzb). Only its own YouTube live broadcasts are shown — not the Setanta TV channels or OTT matches." },
  { slug: "setanta-sports-georgia", name: "Setanta Sports Georgia", sport: "football", country: "GE", language: "ka", handle: "@SetantaSportsGeorgia", channelId: "UCCoEHKzDLZLrLtwsdL2X-BQ", licensor: "Setanta Sports (Eurasian Broadcasting Enterprise Ltd)", logo: `${AV}CHIlAIw12EMMKNRrrZlct9G0JjSA6Yd2HRoX9rpxj9jLTZQNu9-G80KNdApiFbJFzB3zNY1SuQ=s240-c-k-c0x00ffffff-no-rj`, description: "Setanta Sports' verified Georgian YouTube channel (links setantasports.com). Its YouTube live shows are studio programmes, not match coverage." },
];

export async function seedFollowedChannels() {
  // One flag per channel, so channels added later are created once and an admin deletion is respected.
  // The first release used a single "channels.followed.v1" flag, which covers zor-tv.
  const legacy = await prisma.systemSetting.findUnique({ where: { key: "channels.followed.v1" } });
  const sports = new Map((await prisma.sportCategory.findMany({ select: { id: true, slug: true } })).map((s) => [s.slug, s.id]));
  let n = 0;
  for (const c of FOLLOWED_OFFICIAL_CHANNELS) {
    const sportId = sports.get(c.sport);
    const key = `channels.followed.${c.slug}`;
    if (!sportId || (legacy && c.slug === "zor-tv") || (await prisma.systemSetting.findUnique({ where: { key } }))) continue;
    if (await prisma.liveChannel.findUnique({ where: { slug: c.slug } })) continue;
    const officialUrl = `https://www.youtube.com/${c.handle}`;
    const source = await prisma.streamSource.create({
      data: {
        name: `${c.name} (official YouTube live)`,
        providerName: `${c.licensor} — official YouTube channel`,
        kind: "YOUTUBE",
        encryptedUrl: encrypt(`https://www.youtube.com/channel/${c.channelId}/live`),
        host: "www.youtube.com",
        health: "OFFLINE",
        licenses: {
          create: {
            licensor: c.licensor,
            reference: `Rights holder's own public live streams on ${officialUrl}; played only while live and embeddable (YouTube embedded player, unmodified)`,
            territories: ["WORLD"],
            validFrom: new Date("2026-12-10T00:00:00Z"),
            documentUrl: officialUrl,
            notes: "Official channel linked from the broadcaster's website. No live stream on 2026-12-10/11; followed automatically. See docs/LIVE_CHANNELS_AUDIT.md.",
          },
        },
      },
    });
    await prisma.liveChannel.create({
      data: {
        slug: c.slug,
        name: c.name,
        description: c.description,
        sportId,
        logoUrl: c.logo,
        logoSource: `Official YouTube channel avatar of ${c.handle}`,
        country: c.country,
        language: c.language,
        officialUrl,
        youtubeChannelId: c.channelId,
        sourceId: source.id,
        rights: "OFFICIAL_EMBED",
        rightsNote: "Rights holder's own channel. Only its own live broadcasts are shown, through the YouTube embedded player.",
        isPublished: true,
        sortOrder: 100 + FOLLOWED_OFFICIAL_CHANNELS.indexOf(c),
      },
    });
    await prisma.systemSetting.create({ data: { key, value: { at: new Date().toISOString() } } });
    n++;
  }
  if (n) console.log(`✓ followed official channels (${n})`);
}

/** Creates missing channels only; channels an admin edited or deleted are not touched again. */
export async function seedLiveChannels() {
  const flag = await prisma.systemSetting.findUnique({ where: { key: "channels.bootstrapped" } });
  if (flag) return;
  const sports = new Map((await prisma.sportCategory.findMany({ select: { id: true, slug: true } })).map((s) => [s.slug, s.id]));
  let n = 0;
  for (const c of OFFICIAL_LIVE_CHANNELS) {
    const sportId = sports.get(c.sport);
    if (!sportId || (await prisma.liveChannel.findUnique({ where: { slug: c.slug } }))) continue;
    const url = `https://www.youtube.com/watch?v=${c.videoId}`;
    const officialUrl = `https://www.youtube.com/${c.handle}`;
    const source = await prisma.streamSource.create({
      data: {
        name: `${c.name} (official YouTube live)`,
        providerName: `${c.licensor} — official YouTube channel`,
        kind: "YOUTUBE",
        encryptedUrl: encrypt(url),
        host: "www.youtube.com",
        licenses: {
          create: {
            licensor: c.licensor,
            reference: `Rights holder's own public live stream on ${officialUrl}; embedding enabled by the owner (YouTube embedded player, unmodified)`,
            territories: ["WORLD"],
            validFrom: new Date("2026-12-10T00:00:00Z"),
            documentUrl: officialUrl,
            notes: "Verified 2026-12-10/11: official channel (canonical id from the handle), oEmbed 200. See docs/LIVE_CHANNELS_AUDIT.md.",
          },
        },
      },
    });
    await prisma.liveChannel.create({
      data: {
        slug: c.slug,
        name: c.name,
        description: c.description,
        sportId,
        logoUrl: c.logo,
        logoSource: `Official YouTube channel avatar of ${c.handle}`,
        country: c.country,
        language: c.language,
        officialUrl,
        youtubeChannelId: c.channelId,
        sourceId: source.id,
        rights: "OFFICIAL_EMBED",
        rightsNote: "Rights holder's own channel and content, embedding enabled by the owner. Not rehosted: played through the YouTube embedded player.",
        isPublished: true,
        sortOrder: n,
      },
    });
    n++;
  }
  await prisma.systemSetting.create({ data: { key: "channels.bootstrapped", value: { at: new Date().toISOString(), created: n } } });
  console.log(`✓ official live channels (${n})`);
}
