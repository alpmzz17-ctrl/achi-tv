import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { buttonClass } from "@/components/ui/button";
import { getI18n } from "@/server/i18n";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <BrandMark size="xl" />
      <p className="font-display text-7xl font-black tracking-tight text-white/90">404</p>
      <div>
        <h1 className="font-display text-2xl font-bold text-white">{t.common.notFound}</h1>
        <p className="mt-2 text-muted">{t.common.notFoundHint}</p>
      </div>
      <div className="flex gap-3">
        <Link href="/" className={buttonClass("primary")}>
          {t.common.goHome}
        </Link>
        <Link href="/schedule" className={buttonClass("outline")}>
          {t.nav.schedule}
        </Link>
      </div>
    </div>
  );
}
