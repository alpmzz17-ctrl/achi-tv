import { prisma } from "../db";
import { cached, invalidate, CacheNS } from "../cache";
import type { Prisma } from "@/generated/prisma/client";

/** Typed key/value settings stored in SystemSetting (JSON). */
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  return cached(CacheNS.content, `setting:${key}`, 60, async () => {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    return (row?.value as T | undefined) ?? fallback;
  });
}

export async function setSetting(key: string, value: unknown, updatedById?: string) {
  await prisma.systemSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue, updatedById },
    update: { value: value as Prisma.InputJsonValue, updatedById },
  });
  await invalidate(CacheNS.content, CacheNS.events);
}

export type FooterLink = { label: string; url: string };
export type SocialLink = { network: "telegram" | "instagram" | "youtube" | "x" | "facebook" | "tiktok"; url: string };

export const SETTING_DEFAULTS = {
  "home.hero": { mode: "auto", eventId: null } as { mode: "auto" | "event"; eventId: string | null },
  "footer.links": [] as FooterLink[],
  "social.links": [] as SocialLink[],
  "playback.requireAuth": false as boolean,
  "contact.email": "" as string,
};
