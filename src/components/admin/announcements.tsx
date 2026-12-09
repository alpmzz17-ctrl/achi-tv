"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { ConfirmButton, Panel, Pill, Table, Td, When, useMutation } from "./kit";

type Announcement = {
  id: string;
  title: string;
  body: string;
  status: "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | "CANCELLED" | "FAILED";
  locale: string | null;
  audienceSport: { slug: string } | null;
  event: { id: string; title: string } | null;
  scheduledAt: string | null;
  sentAt: string | null;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdBy: string | null;
  createdAt: string;
};

const TONE = { DRAFT: "neutral", SCHEDULED: "accent", SENDING: "warning", SENT: "success", CANCELLED: "neutral", FAILED: "danger" } as const;

export function AnnouncementComposer({ sports, events }: { sports: { id: string; name: string }[]; events: { id: string; title: string }[] }) {
  const blank = { title: "", body: "", linkUrl: "", locale: "", audienceSportId: "", eventId: "", when: "now" as "now" | "schedule" | "draft", scheduledAt: "" };
  const [v, setV] = useState(blank);
  const { run, busy, errors } = useMutation();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(
      () =>
        api("/api/admin/announcements", {
          method: "POST",
          json: {
            title: v.title,
            body: v.body,
            linkUrl: v.linkUrl.trim() || null,
            locale: v.locale || null,
            audienceSportId: v.audienceSportId || null,
            eventId: v.eventId || null,
            sendNow: v.when === "now",
            scheduledAt: v.when === "schedule" && v.scheduledAt ? new Date(v.scheduledAt).toISOString() : null,
          },
        }),
      v.when === "now" ? "Announcement sent" : v.when === "schedule" ? "Announcement scheduled" : "Draft saved",
    );
    if (r) setV(blank);
  };

  return (
    <Panel title="Compose announcement">
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Title" htmlFor="an-title" error={errors.title}>
          <Input id="an-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={200} required />
        </Field>
        <Field label="Message" htmlFor="an-body" error={errors.body} hint={`${v.body.length}/3000`}>
          <Textarea id="an-body" rows={4} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={3000} required />
        </Field>
        <Field label="Link (optional)" htmlFor="an-link" hint="A path like /events/… or an https:// URL" error={errors.linkUrl}>
          <Input id="an-link" value={v.linkUrl} onChange={(e) => setV({ ...v, linkUrl: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Language" htmlFor="an-locale">
            <Select id="an-locale" value={v.locale} onChange={(e) => setV({ ...v, locale: e.target.value })}>
              <option value="">All users</option>
              <option value="uz">Uzbek users</option>
              <option value="tr">Turkish users</option>
              <option value="en">English users</option>
            </Select>
          </Field>
          <Field label="Audience" htmlFor="an-sport">
            <Select id="an-sport" value={v.audienceSportId} onChange={(e) => setV({ ...v, audienceSportId: e.target.value })}>
              <option value="">Everyone</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  Fans of {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Related event" htmlFor="an-event">
            <Select id="an-event" value={v.eventId} onChange={(e) => setV({ ...v, eventId: e.target.value })}>
              <option value="">None</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset className="flex flex-wrap items-end gap-4">
          <legend className="mb-1.5 text-sm font-semibold text-fg/90">Delivery</legend>
          {(["now", "schedule", "draft"] as const).map((w) => (
            <label key={w} className="flex items-center gap-2 text-sm">
              <input type="radio" name="when" checked={v.when === w} onChange={() => setV({ ...v, when: w })} className="accent-[var(--color-accent)]" />
              {w === "now" ? "Send now" : w === "schedule" ? "Schedule" : "Save as draft"}
            </label>
          ))}
          {v.when === "schedule" ? (
            <Input type="datetime-local" value={v.scheduledAt} onChange={(e) => setV({ ...v, scheduledAt: e.target.value })} className="w-60" required aria-label="Send at (your local time)" />
          ) : null}
        </fieldset>
        {errors.scheduledAt ? <p className="text-xs text-danger">{errors.scheduledAt}</p> : null}
        <div>
          <Button type="submit" loading={busy}>
            <Send className="size-4" /> {v.when === "now" ? "Send" : v.when === "schedule" ? "Schedule" : "Save draft"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function AnnouncementList({ items, sportNames }: { items: Announcement[]; sportNames: Record<string, string> }) {
  const { run } = useMutation();
  return (
    <Table head={["Announcement", "Audience", "Status", "Delivery", "When", ""]} empty="No announcements yet.">
      {items.map((a) => (
        <tr key={a.id}>
          <Td className="max-w-sm">
            <p className="truncate font-semibold text-white">{a.title}</p>
            <p className="truncate text-xs text-muted">{a.body}</p>
          </Td>
          <Td className="text-xs">
            {a.audienceSport ? `Fans of ${sportNames[a.audienceSport.slug] ?? a.audienceSport.slug}` : "Everyone"}
            {a.locale ? ` · ${a.locale}` : ""}
            {a.event ? <p className="text-subtle">{a.event.title}</p> : null}
          </Td>
          <Td>
            <Pill tone={TONE[a.status]}>{a.status.toLowerCase()}</Pill>
          </Td>
          <Td className="text-xs tabular-nums">
            {a.recipientCount ? (
              <>
                {a.recipientCount} recipients
                <p className="text-subtle">
                  in-app inbox{a.failedCount ? ` · ${a.failedCount} Telegram failed` : ""}
                  {a.recipientCount - a.sentCount - a.failedCount > 0 ? ` · ${a.recipientCount - a.sentCount - a.failedCount} queued for Telegram` : ""}
                </p>
              </>
            ) : (
              "—"
            )}
          </Td>
          <Td className="whitespace-nowrap text-xs">
            {a.sentAt ? "Sent " : a.scheduledAt ? "Scheduled " : "Created "}
            <When iso={a.sentAt ?? a.scheduledAt ?? a.createdAt} />
            {a.createdBy ? <p className="text-subtle">by {a.createdBy}</p> : null}
          </Td>
          <Td>
            <div className="flex justify-end gap-1.5">
              {["DRAFT", "SCHEDULED", "FAILED"].includes(a.status) ? (
                <ConfirmButton variant="secondary" title="Send now?" body={`“${a.title}” will be delivered to the selected audience immediately.`} confirmLabel="Send" onConfirm={() => run(() => api(`/api/admin/announcements/${a.id}/send`, { method: "POST" }), "Sending")}>
                  Send now
                </ConfirmButton>
              ) : null}
              {["DRAFT", "SCHEDULED"].includes(a.status) ? (
                <ConfirmButton title="Cancel announcement?" confirmLabel="Cancel announcement" onConfirm={() => run(() => api(`/api/admin/announcements/${a.id}/cancel`, { method: "POST" }), "Cancelled")}>
                  Cancel
                </ConfirmButton>
              ) : null}
            </div>
          </Td>
        </tr>
      ))}
    </Table>
  );
}
