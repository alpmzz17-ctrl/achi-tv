import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { getI18n } from "@/server/i18n";
import { getCurrentUser } from "@/server/auth/current-user";
import { env } from "@/server/env";
import { safeNext } from "@/lib/safe-next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.register, robots: { index: false } };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/profile");
  if (await getCurrentUser()) redirect(next);
  const e = env();
  return (
    <AuthShell>
      <AuthForm mode="register" next={next} botUsername={e.TELEGRAM_BOT_TOKEN ? e.TELEGRAM_BOT_USERNAME : undefined} />
    </AuthShell>
  );
}
