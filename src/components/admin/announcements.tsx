"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { ConfirmButton, Panel, Pill, Table, Td, When, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";
import { msg } from "@/lib/i18n/admin";
import { LOCALE_LABELS, isLocale } from "@/lib/i18n/config";

const STATUS_LABEL = { DRAFT: msg("draft"), SCHEDULED: msg("scheduled"), SENDING: msg("sending"), SENT: msg("sent"), CANCELLED: msg("cancelled"), FAILED: msg("failed") } as const;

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
  const { at } = useAdminT();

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
      v.when === "now" ? at("Announcement sent") : v.when === "schedule" ? at("Announcement scheduled") : at("Draft saved"),
    );
    if (r) setV(blank);
  };

  return (
    <Panel title={at("Compose announcement")}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label={at("Title")} htmlFor="an-title" error={errors.title}>
          <Input id="an-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={200} required />
        </Field>
        <Field label={at("Message")} htmlFor="an-body" error={errors.body} hint={`${v.body.length}/3000`}>
          <Textarea id="an-body" rows={4} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={3000} required />
        </Field>
        <Field label={at("Link (optional)")} htmlFor="an-link" hint={at("A path like /events/… or an https:// URL")} error={errors.linkUrl}>
          <Input id="an-link" value={v.linkUrl} onChange={(e) => setV({ ...v, linkUrl: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={at("Language")} htmlFor="an-locale">
            <Select id="an-locale" value={v.locale} onChange={(e) => setV({ ...v, locale: e.target.value })}>
              <option value="">{at("All users")}</option>
              <option value="uz">{at("Uzbek users")}</option>
              <option value="tr">{at("Turkish users")}</option>
              <option value="en">{at("English users")}</option>
              <option value="ru">{at("Russian users")}</option>
            </Select>
          </Field>
          <Field label={at("Audience")} htmlFor="an-sport">
            <Select id="an-sport" value={v.audienceSportId} onChange={(e) => setV({ ...v, audienceSportId: e.target.value })}>
              <option value="">{at("Everyone")}</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {at("Fans of {sport}", { sport: s.name })}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={at("Related event")} htmlFor="an-event">
            <Select id="an-event" value={v.eventId} onChange={(e) => setV({ ...v, eventId: e.target.value })}>
              <option value="">{at("None")}</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset className="flex flex-wrap items-end gap-4">
          <legend className="mb-1.5 text-sm font-semibold text-fg/90">{at("Delivery")}</legend>
          {(["now", "schedule", "draft"] as const).map((w) => (
            <label key={w} className="flex items-center gap-2 text-sm">
              <input type="radio" name="when" checked={v.when === w} onChange={() => setV({ ...v, when: w })} className="accent-[var(--color-accent)]" />
              {w === "now" ? at("Send now") : w === "schedule" ? at("Schedule") : at("Save as draft")}
            </label>
          ))}
          {v.when === "schedule" ? (
            <Input type="datetime-local" value={v.scheduledAt} onChange={(e) => setV({ ...v, scheduledAt: e.target.value })} className="w-60" required aria-label={at("Send at (your local time)")} />
          ) : null}
        </fieldset>
        {errors.scheduledAt ? <p className="text-xs text-danger">{errors.scheduledAt}</p> : null}
        <div>
          <Button type="submit" loading={busy}>
            <Send className="size-4" /> {v.when === "now" ? at("Send") : v.when === "schedule" ? at("Schedule") : at("Save draft")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function AnnouncementList({ items, sportNames }: { items: Announcement[]; sportNames: Record<string, string> }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <Table head={[at("Announcement"), at("Audience"), at("Status"), at("Delivery"), at("When"), ""]} empty={at("No announcements yet.")}>
      {items.map((a) => (
        <tr key={a.id}>
          <Td className="max-w-sm">
            <p className="truncate font-semibold text-white">{a.title}</p>
            <p className="truncate text-xs text-muted">{a.body}</p>
          </Td>
          <Td className="text-xs">
            {a.audienceSport ? at("Fans of {sport}", { sport: sportNames[a.audienceSport.slug] ?? a.audienceSport.slug }) : at("Everyone")}
            {a.locale ? ` · ${isLocale(a.locale) ? LOCALE_LABELS[a.locale].name : a.locale}` : ""}
            {a.event ? <p className="text-subtle">{a.event.title}</p> : null}
          </Td>
          <Td>
            <Pill tone={TONE[a.status]}>{at(STATUS_LABEL[a.status])}</Pill>
          </Td>
          <Td className="text-xs tabular-nums">
            {a.recipientCount ? (
              <>
                {at("{n} recipients", { n: a.recipientCount })}
                <p className="text-subtle">
                  {at("in-app inbox")}{a.failedCount ? ` · ${at("{n} Telegram failed", { n: a.failedCount })}` : ""}
                  {a.recipientCount - a.sentCount - a.failedCount > 0 ? ` · ${at("{n} queued for Telegram", { n: a.recipientCount - a.sentCount - a.failedCount })}` : ""}
                </p>
              </>
            ) : (
              "—"
            )}
          </Td>
          <Td className="whitespace-nowrap text-xs">
            {a.sentAt ? at("Sent") : a.scheduledAt ? at("Scheduled") : at("Created")}{" "}
            <When iso={a.sentAt ?? a.scheduledAt ?? a.createdAt} />
            {a.createdBy ? <p className="text-subtle">{at("by {name}", { name: a.createdBy })}</p> : null}
          </Td>
          <Td>
            <div className="flex justify-end gap-1.5">
              {["DRAFT", "SCHEDULED", "FAILED"].includes(a.status) ? (
                <ConfirmButton variant="secondary" title={at("Send now?")} body={at("“{title}” will be delivered to the selected audience immediately.", { title: a.title })} confirmLabel={at("Send")} onConfirm={() => run(() => api(`/api/admin/announcements/${a.id}/send`, { method: "POST" }), at("Sending"))}>
                  {at("Send now")}
                </ConfirmButton>
              ) : null}
              {["DRAFT", "SCHEDULED"].includes(a.status) ? (
                <ConfirmButton title={at("Cancel announcement?")} confirmLabel={at("Cancel announcement")} onConfirm={() => run(() => api(`/api/admin/announcements/${a.id}/cancel`, { method: "POST" }), at("Cancelled"))}>
                  {at("Cancel")}
                </ConfirmButton>
              ) : null}
            </div>
          </Td>
        </tr>
      ))}
    </Table>
  );
}
