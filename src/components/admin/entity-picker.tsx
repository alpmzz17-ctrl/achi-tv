"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { useAdminT } from "./admin-i18n";

type Option = { id: string; name: string };

/** Search-as-you-type picker over /api/admin/catalog/{kind}. */
export function EntityPicker({ kind, sportId, value, onChange, placeholder }: { kind: "teams" | "athletes" | "competitions"; sportId?: string; value: Option | null; onChange: (v: Option | null) => void; placeholder?: string }) {
  const { at } = useAdminT();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Option[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      const params = new URLSearchParams({ pageSize: "20" });
      if (q.trim()) params.set("q", q.trim());
      if (sportId) params.set("sportId", sportId);
      api<Option[]>(`/api/admin/catalog/${kind}?${params}`)
        .then((r) => setOptions(r.data.map((o) => ({ id: o.id, name: o.name }))))
        .catch(() => setOptions([]));
    }, 200);
    return () => clearTimeout(id);
  }, [q, open, kind, sportId]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (value)
    return (
      <div className="flex h-10 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line-strong bg-ink-800 px-3 text-sm">
        <span className="truncate">{value.name}</span>
        <button type="button" onClick={() => onChange(null)} className="text-muted hover:text-fg" aria-label={at("Clear")}>
          <X className="size-4" />
        </button>
      </div>
    );

  return (
    <div ref={ref} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} placeholder={placeholder ?? (kind === "teams" ? at("Search teams…") : kind === "athletes" ? at("Search athletes…") : at("Search competitions…"))} className="pl-9" />
      {open ? (
        <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-[var(--radius-md)] bg-ink-750 p-1 shadow-[var(--shadow-pop)]">
          {options.length ? (
            options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  className="w-full rounded px-3 py-2 text-left text-sm hover:bg-white/[0.06]"
                  onClick={() => {
                    onChange(o);
                    setOpen(false);
                    setQ("");
                  }}
                >
                  {o.name}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-sm text-muted">{at("No matches. Add it under Teams & athletes, or type a display name instead.")}</li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
