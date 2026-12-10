"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { Pill, When, useMutation, useUrlFilters } from "./kit";
import { useAdminT } from "./admin-i18n";
import { msg } from "@/lib/i18n/admin";

type Takedown = { id: string; name: string; email: string; organization: string | null; rightsHolder: string; infringingUrl: string; description: string; status: "RECEIVED" | "IN_REVIEW" | "RESOLVED" | "REJECTED"; notes: string | null; resolvedAt: string | null; createdAt: string };
const TONE = { RECEIVED: "danger", IN_REVIEW: "warning", RESOLVED: "success", REJECTED: "neutral" } as const;
const LABEL = { RECEIVED: msg("Received"), IN_REVIEW: msg("In review"), RESOLVED: msg("Resolved"), REJECTED: msg("Rejected") } as const;

export function TakedownFilter() {
  const { params, set } = useUrlFilters();
  const { at } = useAdminT();
  return (
    <Select value={params.get("status") ?? ""} onChange={(e) => set({ status: e.target.value })} className="w-44" aria-label={at("Status")}>
      <option value="">{at("All requests")}</option>
      {(Object.keys(LABEL) as (keyof typeof LABEL)[]).map((s) => (
        <option key={s} value={s}>
          {at(LABEL[s])}
        </option>
      ))}
    </Select>
  );
}

export function TakedownCard({ t }: { t: Takedown }) {
  const [status, setStatus] = useState(t.status);
  const [notes, setNotes] = useState(t.notes ?? "");
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  const safeHref = /^https?:\/\//i.test(t.infringingUrl) ? t.infringingUrl : undefined;
  return (
    <article className="surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-white">{t.rightsHolder}</p>
          <p className="text-xs text-muted">
            {at("Filed by {name}", { name: t.name })}
            {t.organization ? ` (${t.organization})` : ""} · <a href={`mailto:${t.email}`} className="text-accent-300 hover:underline">{t.email}</a> · <When iso={t.createdAt} />
          </p>
        </div>
        <Pill tone={TONE[t.status]}>{at(LABEL[t.status])}</Pill>
      </div>
      <p className="mt-3 break-all font-mono text-xs">
        {safeHref ? (
          <a href={safeHref} target="_blank" rel="noreferrer noopener nofollow" className="text-accent-300 hover:underline">
            {t.infringingUrl}
          </a>
        ) : (
          t.infringingUrl
        )}
      </p>
      <p className="mt-3 whitespace-pre-wrap text-sm text-fg/80">{t.description}</p>
      <div className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-[180px_minmax(0,1fr)_auto] md:items-end">
        <Field label={at("Status")} htmlFor={`td-s-${t.id}`}>
          <Select id={`td-s-${t.id}`} value={status} onChange={(e) => setStatus(e.target.value as Takedown["status"])}>
            {(Object.keys(LABEL) as (keyof typeof LABEL)[]).map((s) => (
              <option key={s} value={s}>
                {at(LABEL[s])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={at("Internal notes")} htmlFor={`td-n-${t.id}`}>
          <Textarea id={`td-n-${t.id}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Button loading={busy} onClick={() => void run(() => api(`/api/admin/takedowns/${t.id}`, { method: "PATCH", json: { status, notes: notes.trim() || null } }), at("Request updated"))}>
          {at("Save")}
        </Button>
      </div>
      {t.resolvedAt ? <p className="mt-2 text-xs text-subtle">{at("Closed")} <When iso={t.resolvedAt} /></p> : null}
    </article>
  );
}
