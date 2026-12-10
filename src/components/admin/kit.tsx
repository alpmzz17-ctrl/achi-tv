"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ImagePlus, Search, X } from "lucide-react";
import { useI18n, useToast } from "@/components/providers";
import { useAdminT } from "./admin-i18n";
import { formatDateTime } from "@/lib/admin-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Spinner } from "@/components/ui/feedback";
import { api, ApiClientError, fieldErrors } from "@/lib/api-client";
import { cn } from "@/lib/cn";

export function AdminHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-black tracking-tight text-white">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("surface p-5", className)}>
      {title || actions ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="font-display text-base font-bold text-white">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "live" | "warning" | "danger" }) {
  return (
    <div className="surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("mt-2 font-display text-3xl font-black tabular-nums text-white", tone === "live" && "text-live", tone === "warning" && "text-warning", tone === "danger" && "text-danger")}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-subtle">{hint}</p> : null}
    </div>
  );
}

export function Table({ head, children, empty }: { head: React.ReactNode[]; children: React.ReactNode; empty?: React.ReactNode }) {
  const { at } = useAdminT();
  const hasRows = Array.isArray(children) ? children.flat().filter(Boolean).length > 0 : Boolean(children);
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {hasRows ? (
            children
          ) : (
            <tr>
              <td colSpan={head.length} className="px-4 py-10 text-center text-muted">
                {empty ?? at("Nothing here yet.")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className }: { children?: React.ReactNode; className?: string }) => <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;

/** URL-driven pagination (?page=). */
export function Pager({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
  const { at } = useAdminT();
  const pathname = usePathname();
  const params = useSearchParams();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const n = new URLSearchParams(params.toString());
    n.set("page", String(p));
    return `${pathname}?${n.toString()}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>
        {at("{total} total · page {page} of {pages}", { total, page, pages })}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 hover:text-fg">
            <ChevronLeft className="size-4" /> {at("Prev")}
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={href(page + 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 hover:text-fg">
            {at("Next")} <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Filter controls bound to URL search params (resets ?page). */
export function useUrlFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const set = useCallback(
    (patch: Record<string, string | null | undefined>) => {
      const n = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v) n.set(k, v);
        else n.delete(k);
      }
      n.delete("page");
      start(() => router.replace(`${pathname}?${n.toString()}`, { scroll: false }));
    },
    [params, pathname, router],
  );
  return { params, set, pending };
}

export function SearchFilter({ placeholder, param = "q" }: { placeholder?: string; param?: string }) {
  const { at } = useAdminT();
  const { params, set, pending } = useUrlFilters();
  const [value, setValue] = useState(params.get(param) ?? "");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => set({ [param]: value.trim() || null }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="relative min-w-56 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder ?? at("Search…")} className="pl-9" type="search" />
      {pending ? <Spinner className="absolute right-3 top-1/2 -translate-y-1/2" /> : null}
    </div>
  );
}

/** Runs an admin mutation with toast feedback and refreshes server data on success. */
export function useMutation() {
  const toast = useToast();
  const { at } = useAdminT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setBusy(true);
      setErrors({});
      try {
        const r = await fn();
        if (success) toast("success", success); // callers pass at("…") text
        router.refresh();
        return r;
      } catch (err) {
        setErrors(fieldErrors(err));
        toast("error", err instanceof ApiClientError ? err.message : at("Request failed"));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [router, toast, at],
  );
  return { run, busy, errors };
}

export function ConfirmButton({
  children,
  title,
  body,
  confirmLabel,
  onConfirm,
  variant = "danger",
  size = "sm",
  disabled,
}: {
  children: React.ReactNode;
  title: string;
  body?: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | void;
  variant?: "danger" | "secondary" | "primary" | "outline" | "ghost";
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)} disabled={disabled}>
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {at("Cancel")}
            </Button>
            <Button
              variant={variant === "danger" ? "danger" : "primary"}
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm();
                  setOpen(false);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {confirmLabel ?? at("Confirm")}
            </Button>
          </>
        }
      >
        <div className="text-sm text-fg/80">{body ?? at("Are you sure?")}</div>
      </Modal>
    </>
  );
}

/** Image field: uploads to /api/media (validated and re-encoded server-side) and returns the asset id. */
export function ImageField({ value, onChange, label }: { value: { id: string | null; url: string | null }; onChange: (v: { id: string | null; url: string | null }) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const { at } = useAdminT();
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("purpose", "media");
      const r = await api<{ id: string; url: string }>("/api/media", { method: "POST", body: fd });
      onChange({ id: r.data.id, url: r.data.url });
    } catch (err) {
      toast("error", err instanceof ApiClientError ? err.message : at("Upload failed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-fg/90">{label ?? at("Image")}</p>
      <div className="flex items-center gap-3">
        <div className="relative flex h-20 w-32 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-dashed border-line-strong bg-ink-800">
          {value.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.url} alt="" className="size-full object-cover" />
          ) : busy ? (
            <Spinner />
          ) : (
            <ImagePlus className="size-5 text-muted" />
          )}
        </div>
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
        <div className="flex flex-col gap-1.5">
          <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => ref.current?.click()}>
            {at("Upload")}
          </Button>
          {value.id ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ id: null, url: null })}>
              <X className="size-3.5" /> {at("Remove")}
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mt-1 text-xs text-subtle">{at("PNG, JPEG, WebP or AVIF up to 8 MB. Re-encoded to WebP; metadata is stripped.")}</p>
    </div>
  );
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "success" | "warning" | "danger" | "accent" | "live" }) {
  const tones = {
    neutral: "bg-white/[0.06] text-fg/80",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
    danger: "bg-danger/15 text-danger",
    accent: "bg-accent/15 text-accent-300",
    live: "bg-live text-white",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", tones[tone])}>{children}</span>;
}

/** Renders a timestamp in the admin's own time zone (from the session / time zone cookie). */
export function When({ iso, dateOnly }: { iso: string | null | undefined; dateOnly?: boolean }) {
  const { timezone } = useI18n();
  const { locale } = useAdminT();
  return (
    <time dateTime={iso ?? undefined} title={iso ? `${timezone}` : undefined}>
      {formatDateTime(iso, timezone, !dateOnly, locale)}
    </time>
  );
}
