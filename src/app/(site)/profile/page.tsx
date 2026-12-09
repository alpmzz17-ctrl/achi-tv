import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";
import { getI18n } from "@/server/i18n";
import { requirePageUser } from "@/server/auth/current-user";
import { toMeDTO } from "@/server/services/users";
import { listCategories } from "@/server/services/categories";
import { listFavorites } from "@/server/services/favorites";
import { getPreferences, listInbox } from "@/server/services/notifications";
import { isTelegramConfigured } from "@/server/env";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.profile.title, robots: { index: false } };
}

export default async function ProfilePage() {
  const user = await requirePageUser("/profile");
  const { locale, t } = await getI18n();
  const [sports, favorites, preferences, inbox] = await Promise.all([listCategories(locale), listFavorites(user.id, locale), getPreferences(user.id), listInbox(user.id, 1, 30)]);
  return (
    <div className="container-page py-10 md:py-14">
      <h1 className="mb-8 font-display text-3xl font-black tracking-tight text-white md:text-4xl">{t.profile.title}</h1>
      <ProfileView
        me={toMeDTO(user)}
        sports={sports}
        favorites={favorites}
        preferences={preferences}
        inbox={inbox.items}
        unread={inbox.unread}
        telegramConfigured={isTelegramConfigured() && Boolean(process.env.TELEGRAM_BOT_USERNAME)}
      />
    </div>
  );
}
