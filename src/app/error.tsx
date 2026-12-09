"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useI18n } from "@/components/providers";
import { Button, buttonClass } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-danger/15 text-danger">
        <TriangleAlert className="size-6" />
      </span>
      <div>
        <h1 className="font-display text-2xl font-bold text-white">{t.common.error}</h1>
        <p className="mt-2 text-muted">{t.common.errorHint}</p>
        {error.digest ? <p className="mt-2 font-mono text-xs text-subtle">ref: {error.digest}</p> : null}
      </div>
      <div className="flex gap-3">
        <Button onClick={reset}>{t.common.retry}</Button>
        <Link href="/" className={buttonClass("outline")}>
          {t.common.goHome}
        </Link>
      </div>
    </div>
  );
}
