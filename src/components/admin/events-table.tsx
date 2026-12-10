"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { ConfirmButton, Pill, SearchFilter, Table, Td, When, useMutation, useUrlFilters } from "./kit";
import { Select, Switch } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { EVENT_STATUSES, type EventStatus } from "@/lib/status";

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
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <SearchFilter placeholder="Search title or slug…" />
      <Select value={params.get("status") ?? ""} onChange={(e) => set({ status: e.target.value })} className="w-40" aria-label="Status">
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s.toLowerCase()}
          </option>
        ))}
      </Select>
      <Select value={params.get("sport") ?? ""} onChange={(e) => set({ sport: e.target.value })} className="w-44" aria-label="Sport">
        <option value="">All sports</option>
        {sports.map((s) => (
          <option key={s.slug} value={s.slug}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select value={params.get("published") ?? ""} onChange={(e) => set({ published: e.target.value })} className="w-40" aria-label="Visibility">
        <option value="">Any visibility</option>
        <option value="true">Published</option>
        <option value="false">Drafts</option>
      </Select>
      <Select value={params.get("archived") ?? ""} onChange={(e) => set({ archived: e.target.value })} className="w-36" aria-label="Archive">
        <option value="">Active</option>
        <option value="true">Archived</option>
      </Select>
    </div>
  );
}

export function EventsTable({ events, perms, archived }: { events: AdminEventRow[]; perms: { write: boolean; publish: boolean; del: boolean; purge: boolean; preview: boolean }; archived: boolean }) {
  const { run } = useMutation();
  return (
    <Table head={["Event", "Starts", "Status", "Published", "Streams", "Views", ""]} empty="No events match these filters.">
      {events.map((e) => (
        <tr key={e.id} className="hover:bg-white/[0.02]">
          <Td>
            <Link href={`/admin/events/${e.id}`} className="font-semibold text-white hover:text-accent-300">
              {e.title}
            </Link>
            <p className="text-xs text-muted">
              {e.competition?.name ?? e.sport.slug}
              {e.isFeatured ? <span className="ml-2 text-accent-300">featured</span> : null}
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
                  onChange={(ev) => void run(() => api(`/api/admin/events/${e.id}/status`, { method: "POST", json: { status: ev.target.value } }), "Status updated")}
                  className="h-8 w-32 text-xs"
                  aria-label={`Status of ${e.title}`}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.toLowerCase()}
                    </option>
                  ))}
                </Select>
                {e.autoStatus ? <span title="Status follows the schedule automatically" className="text-[10px] font-semibold uppercase text-subtle">auto</span> : null}
              </div>
            ) : (
              <Pill tone={STATUS_TONE[e.status]}>{e.status.toLowerCase()}</Pill>
            )}
          </Td>
          <Td>
            {perms.publish && !archived ? (
              <Switch checked={e.isPublished} onChange={(v) => void run(() => api(`/api/admin/events/${e.id}/publish`, { method: "POST", json: { published: v } }), v ? "Published" : "Unpublished")} label={<span className="sr-only">Published</span>} />
            ) : (
              <Pill tone={e.isPublished ? "success" : "neutral"}>{e.isPublished ? "yes" : "draft"}</Pill>
            )}
          </Td>
          <Td>{e.streams.length ? <Pill tone="accent">{e.streams.length}</Pill> : <span className="text-subtle">—</span>}</Td>
          <Td className="tabular-nums">{e.viewCount.toLocaleString("en")}</Td>
          <Td>
            <div className="flex justify-end gap-1.5">
              {archived ? (
                <>
                  {perms.del ? (
                    <Button size="sm" variant="secondary" onClick={() => void run(() => api(`/api/admin/events/${e.id}/restore`, { method: "POST" }), "Restored")}>
                      Restore
                    </Button>
                  ) : null}
                  {perms.purge ? (
                    <ConfirmButton title="Delete permanently?" body={`“${e.title}” and its history (views, favorites, notifications) will be deleted. This cannot be undone.`} confirmLabel="Delete forever" onConfirm={() => run(() => api(`/api/admin/events/${e.id}?purge=1`, { method: "DELETE" }), "Deleted")}>
                      Delete
                    </ConfirmButton>
                  ) : null}
                </>
              ) : (
                <>
                  {perms.preview ? (
                    <a href={`/events/${e.slug}?preview=1`} target="_blank" rel="noreferrer" className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/5 hover:text-fg" aria-label="Preview">
                      <Eye className="size-4" />
                    </a>
                  ) : null}
                  {perms.write ? (
                    <Link href={`/admin/events/${e.id}`} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/5 hover:text-fg" aria-label="Edit">
                      <Pencil className="size-4" />
                    </Link>
                  ) : null}
                  {perms.del ? (
                    <ConfirmButton title="Archive event?" body="The event disappears from the site, the Mini App and the bot. You can restore it from the Archived filter." confirmLabel="Archive" onConfirm={() => run(() => api(`/api/admin/events/${e.id}`, { method: "DELETE" }), "Archived")}>
                      Archive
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
