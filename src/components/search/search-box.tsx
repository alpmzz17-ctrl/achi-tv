"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useI18n } from "@/components/providers";
import { Spinner } from "@/components/ui/feedback";

/** Debounced search input that keeps the query in the URL (?q=) so results are shareable. */
export function SearchBox({ initial }: { initial: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => {
      const q = value.trim();
      start(() => router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false }));
    }, 300);
    return () => clearTimeout(id);
  }, [value, pathname, router]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
      <input
        type="search"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t.search.placeholder}
        aria-label={t.search.title}
        maxLength={100}
        className="h-14 w-full rounded-[var(--radius-lg)] border border-line-strong bg-ink-850 pl-12 pr-12 text-base text-white placeholder:text-subtle focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute right-4 top-1/2 -translate-y-1/2">
        {pending ? (
          <Spinner />
        ) : value ? (
          <button onClick={() => setValue("")} className="text-muted hover:text-fg" aria-label={t.nav.close}>
            <X className="size-5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
