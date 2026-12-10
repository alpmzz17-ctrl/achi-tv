"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { ConfirmButton, Pill, SearchFilter, Table, Td, When, useMutation, useUrlFilters } from "./kit";
import { Select, Switch } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { EVENT_STATUSES, type EventStatus } from "@/lib/status";
import { LOCALE_LABELS } from "@/lib/i18n/config";
import { useAdminT } from "./admin-i18n";

type AdminEventRow = {
  id: string;
  slug: string;
  title: string;
  status: EventStatus;
  autoStatus: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  startsAt: string;
  timezone: string;
  viewCount: number;
  sport: { slug: string; names: unknown };
  competition: { id: string; name: string } | null;
  streams: { id: string }[];
};

const STATUSES = EVENT_STATUSES;
const STATUS_TONE = { SCHEDULED: "accent", LIVE: "live", HALF_TIME: "live", SUSPENDED: "warning", FINISHED: "neutral", CANCELLED: "danger", POSTPONED: "warning" } as const;

export function EventFilters({ sports }: { sports: { slug: string; name: string }[] }) {
  const { params, set } = useUrlFilters();
  const { at, t } = useAdminT();
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <SearchFilter placeholder={at("Search title or slug…")} />
      <Select value={params.get("status") ?? ""} onChange={(e) => set({ status: e.target.value })} className="w-40" aria-label={at("Status")}>
        <option value="">{at("All statuses")}</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {t.status[s]}
          </option>
        ))}
      </Select>
      <Select value={params.get("sport") ?? ""} onChange={(e) => set({ sport: e.target.value })} className="w-44" aria-label={t.common.sport}>
        <option value="">{t.common.allSports}</option>
        {sports.map((s) => (
          <option key={s.slug} value={s.slug}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select value={params.get("published") ?? ""} onChange={(e) => set({ published: e.target.value })} className="w-40" aria-label={at("Visibility")}>
        <option value="">{at("Any visibility")}</option>
        <option value="true">{at("Published")}</option>
        <option value="false">{at("Drafts")}</option>
      </Select>
      <Select value={params.get("archived") ?? ""} onChange={(e) => set({ archived: e.target.value })} className="w-36" aria-label={at("Archive")}>
        <option value="">{at("Active")}</option>
        <option value="true">{at("Archived")}</option>
      </Select>
    </div>
  );
}

export function EventsTable({ events, perms, archived }: { events: AdminEventRow[]; perms: { write: boolean; publish: boolean; del: boolean; purge: boolean; preview: boolean }; archived: boolean }) {
  const { run } = useMutation();
  const { at, t, locale } = useAdminT();
  return (
    <Table head={[at("Event"), at("Starts"), at("Status"), at("Published"), at("Streams"), at("Views"), ""]} empty={at("No events match these filters.")}>
      {events.map((e) => (
        <tr key={e.id} className="hover:bg-white/[0.02]">
          <Td>
            <Link href={`/admin/events/${e.id}`} className="font-semibold text-white hover:text-accent-300">
              {e.title}
            </Link>
            <p className="text-xs text-muted">
              {e.competition?.name ?? e.sport.slug}
              {e.isFeatured ? <span className="ml-2 text-accent-300">{at("featured")}</span> : null}
            </p>
          </Td>
          <Td className="whitespace-nowrap text-xs">
            <When iso={e.startsAt} />
            <p className="text-subtle">{e.timezone}</p>
          </Td>
          <Td>
            {perms.write && !archived ? (
              <div className="flex items-center gap-2">
                <Select
                  value={e.status}
                  onChange={(ev) => void run(() => api(`/api/admin/events/${e.id}/status`, { method: "POST", json: { status: ev.target.value } }), at("Status updated"))}
                  className="h-8 w-32 text-xs"
                  aria-label={at("Status of {title}", { title: e.title })}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t.status[s]}
                    </option>
                  ))}
                </Select>
                {e.autoStatus ? <span title={at("Status follows the schedule automatically")} className="text-[10px] font-semibold uppercase text-subtle">{at("auto")}</span> : null}
              </div>
            ) : (
              <Pill tone={STATUS_TONE[e.status]}>{t.status[e.status]}</Pill>
            )}
          </Td>
          <Td>
            {perms.publish && !archived ? (
              <Switch checked={e.isPublished} onChange={(v) => void run(() => api(`/api/admin/events/${e.id}/publish`, { method: "POST", json: { published: v } }), v ? at("Published") : at("Unpublished"))} label={<span className="sr-only">{at("Published")}</span>} />
            ) : (
              <Pill tone={e.isPublished ? "success" : "neutral"}>{e.isPublished ? at("yes") : at("draft")}</Pill>
            )}
          </Td>
          <Td>{e.streams.length ? <Pill tone="accent">{e.streams.length}</Pill> : <span className="text-subtle">—</span>}</Td>
          <Td className="tabular-nums">{e.viewCount.toLocaleString(LOCALE_LABELS[locale].intl)}</Td>
          <Td>
            <div className="flex justify-end gap-1.5">
              {archived ? (
                <>
                  {perms.del ? (
                    <Button size="sm" variant="secondary" onClick={() => void run(() => api(`/api/admin/events/${e.id}/restore`, { method: "POST" }), at("Restored"))}>
                      {at("Restore")}
                    </Button>
                  ) : null}
                  {perms.purge ? (
                    <ConfirmButton title={at("Delete permanently?")} body={at("“{title}” and its history (views, favorites, notifications) will be deleted. This cannot be undone.", { title: e.title })} confirmLabel={at("Delete forever")} onConfirm={() => run(() => api(`/api/admin/events/${e.id}?purge=1`, { method: "DELETE" }), at("Deleted"))}>
                      {at("Delete")}
                    </ConfirmButton>
                  ) : null}
                </>
              ) : (
                <>
                  {perms.preview ? (
                    <a href={`/events/${e.slug}?preview=1`} target="_blank" rel="noreferrer" className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/5 hover:text-fg" aria-label={at("Preview")}>
                      <Eye className="size-4" />
                    </a>
                  ) : null}
                  {perms.write ? (
                    <Link href={`/admin/events/${e.id}`} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/5 hover:text-fg" aria-label={at("Edit")}>
                      <Pencil className="size-4" />
                    </Link>
                  ) : null}
                  {perms.del ? (
                    <ConfirmButton title={at("Archive event?")} body={at("The event disappears from the site, the Mini App and the bot. You can restore it from the Archived filter.")} confirmLabel={at("Archive")} onConfirm={() => run(() => api(`/api/admin/events/${e.id}`, { method: "DELETE" }), at("Archived"))}>
                      {at("Archive")}
                    </ConfirmButton>
                  ) : null}
                </>
              )}
            </div>
          </Td>
        </tr>
      ))}
    </Table>
  );
}
