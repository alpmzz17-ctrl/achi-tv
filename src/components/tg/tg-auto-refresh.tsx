"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders the server data periodically while the screen is visible. */
export function TgAutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
