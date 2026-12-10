"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { ConfirmButton, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";

type Rights = "OFFICIAL_EMBED" | "LICENSED" | "PENDING" | "REJECTED";
export type ChannelFormValue = {
  id?: string;
  slug: string;
  name: string;
  description: string | null;
  sportId: string;
  logoUrl: string | null;
  logoSource: string | null;
  country: string;
  language: string;
  officialUrl: string;
  youtubeChannelId: string | null;
  sourceId: string | null;
  rights: Rights;
  rightsNote: string | null;
  isPublished: boolean;
  sortOrder: number;
};
type Option = { id: string; name: string };

const EMPTY: ChannelFormValue = {
  slug: "",
  name: "",
  description: null,
  sportId: "",
  logoUrl: null,
  logoSource: null,
  country: "INT",
  language: "en",
  officialUrl: "",
  youtubeChannelId: null,
  sourceId: null,
  rights: "PENDING",
  rightsNote: null,
  isPublished: false,
  sortOrder: 0,
};

function body(v: ChannelFormValue) {
  return {
    slug: v.slug,
    name: v.name,
    description: v.description ?? "",
    sportId: v.sportId,
    logoUrl: v.logoUrl ?? "",
    logoSource: v.logoSource ?? "",
    country: v.country,
    language: v.language,
    officialUrl: v.officialUrl,
    youtubeChannelId: v.youtubeChannelId ?? "",
    sourceId: v.sourceId || null,
    rights: v.rights,
    rightsNote: v.rightsNote ?? "",
    isPublished: v.isPublished,
    sortOrder: v.sortOrder,
  };
}

/** Create / edit a live channel. Only OFFICIAL_EMBED or LICENSED channels with a licensed source can be published. */
export function ChannelFormButton({ initial, sports, sources, children }: { initial?: ChannelFormValue; sports: Option[]; sources: Option[]; children: React.ReactNode }) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<ChannelFormValue>(initial ?? { ...EMPTY, sportId: sports[0]?.id ?? "" });
  const { run, busy, errors } = useMutation();
  const publishable = v.rights === "OFFICIAL_EMBED" || v.rights === "LICENSED";

  const save = async () => {
    const r = await run(
      () => (v.id ? api(`/api/admin/channels/${v.id}`, { method: "PUT", json: body(v) }) : api("/api/admin/channels", { method: "POST", json: body(v) })),
      v.id ? at("Channel saved") : at("Channel created"),
    );
    if (r) setOpen(false);
  };
  const set = <K extends keyof ChannelFormValue>(k: K, val: ChannelFormValue[K]) => setV((p) => ({ ...p, [k]: val }));

  return (
    <>
      <Button variant={initial ? "secondary" : "primary"} size={initial ? "sm" : "md"} onClick={() => setOpen(true)}>
        {initial ? null : <Plus className="size-4" />}
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={v.id ? at("Edit channel") : at("New channel")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {at("Cancel")}
            </Button>
            <Button loading={busy} onClick={save}>
              {at("Save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={at("Channel name")} htmlFor="ch-name" error={errors.name}>
              <Input id="ch-name" value={v.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label={at("Slug")} htmlFor="ch-slug" hint={at("Used in the URL: /channels/<slug>")} error={errors.slug}>
              <Input id="ch-slug" value={v.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} />
            </Field>
            <Field label={at("Sport category")} htmlFor="ch-sport" error={errors.sportId}>
              <Select id="ch-sport" value={v.sportId} onChange={(e) => set("sportId", e.target.value)}>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={at("Stream source")} htmlFor="ch-src" hint={at("The licensed source that is played. Manage URLs and licenses under Stream sources.")} error={errors.sourceId}>
              <Select id="ch-src" value={v.sourceId ?? ""} onChange={(e) => set("sourceId", e.target.value || null)}>
                <option value="">{at("— none —")}</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={at("Country")} htmlFor="ch-country" hint={at("ISO code or INT")} error={errors.country}>
              <Input id="ch-country" value={v.country} onChange={(e) => set("country", e.target.value.toUpperCase())} maxLength={3} />
            </Field>
            <Field label={at("Language")} htmlFor="ch-lang" error={errors.language}>
              <Input id="ch-lang" value={v.language} onChange={(e) => set("language", e.target.value.toLowerCase())} maxLength={8} />
            </Field>
            <Field label={at("Official source URL")} htmlFor="ch-off" error={errors.officialUrl} className="sm:col-span-2">
              <Input id="ch-off" type="url" value={v.officialUrl} onChange={(e) => set("officialUrl", e.target.value)} placeholder="https://www.youtube.com/@…" />
            </Field>
            <Field label={at("Official logo URL")} htmlFor="ch-logo" error={errors.logoUrl}>
              <Input id="ch-logo" type="url" value={v.logoUrl ?? ""} onChange={(e) => set("logoUrl", e.target.value || null)} />
            </Field>
            <Field label={at("Logo source")} htmlFor="ch-logosrc" hint={at("Where the logo comes from (e.g. the channel's own avatar)")}>
              <Input id="ch-logosrc" value={v.logoSource ?? ""} onChange={(e) => set("logoSource", e.target.value || null)} />
            </Field>
            <Field label={at("YouTube channel ID")} htmlFor="ch-ytc" hint={at("UC… — lets the worker follow the channel to its next live video")} error={errors.youtubeChannelId}>
              <Input id="ch-ytc" value={v.youtubeChannelId ?? ""} onChange={(e) => set("youtubeChannelId", e.target.value.trim() || null)} />
            </Field>
            <Field label={at("Sort order")} htmlFor="ch-sort">
              <Input id="ch-sort" type="number" value={v.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value) || 0)} />
            </Field>
          </div>
          <Field label={at("Description")} htmlFor="ch-desc">
            <Textarea id="ch-desc" rows={2} value={v.description ?? ""} onChange={(e) => set("description", e.target.value || null)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={at("Rights status")} htmlFor="ch-rights" error={errors.rights}>
              <Select id="ch-rights" value={v.rights} onChange={(e) => setV((p) => ({ ...p, rights: e.target.value as Rights, isPublished: e.target.value === "OFFICIAL_EMBED" || e.target.value === "LICENSED" ? p.isPublished : false }))}>
                <option value="OFFICIAL_EMBED">{at("Official embed by the rights holder")}</option>
                <option value="LICENSED">{at("Licensed to ACHİ TV (contract)")}</option>
                <option value="PENDING">{at("Pending review")}</option>
                <option value="REJECTED">{at("Rejected — not authorized")}</option>
              </Select>
            </Field>
            <Field label={at("Rights evidence")} htmlFor="ch-note" hint={at("Who owns the stream and why ACHİ TV may show it")}>
              <Input id="ch-note" value={v.rightsNote ?? ""} onChange={(e) => set("rightsNote", e.target.value || null)} />
            </Field>
          </div>
          <Switch
            checked={v.isPublished && publishable}
            onChange={(on) => set("isPublished", on && publishable)}
            label={at("Published")}
            description={publishable ? at("Shown on the website, the Mini App and the bot while its source is healthy.") : at("Pending and rejected channels can never be published.")}
          />
          <p className="rounded-[var(--radius-md)] border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-warning">
            {at("Publish only streams the rights holder offers for embedding or that ACHİ TV is licensed to distribute. A playlist entry or a free-to-view website is not permission to redistribute.")}
          </p>
        </div>
      </Modal>
    </>
  );
}

export function ChannelPublishToggle({ channel }: { channel: ChannelFormValue & { id: string } }) {
  const { at } = useAdminT();
  const { run, busy } = useMutation();
  const publishable = channel.rights === "OFFICIAL_EMBED" || channel.rights === "LICENSED";
  return (
    <Switch
      checked={channel.isPublished}
      disabled={busy || (!publishable && !channel.isPublished)}
      onChange={(on) => run(() => api(`/api/admin/channels/${channel.id}`, { method: "PUT", json: body({ ...channel, isPublished: on }) }), on ? at("Channel published") : at("Channel hidden"))}
      label={<span className="sr-only">{at("Published")}</span>}
    />
  );
}

export function DeleteChannelButton({ id, name }: { id: string; name: string }) {
  const { at } = useAdminT();
  const { run } = useMutation();
  return (
    <ConfirmButton
      title={at("Delete channel?")}
      body={at("{name} will be removed from the website, the Mini App and the bot. Its stream source is kept.", { name })}
      confirmLabel={at("Delete")}
      onConfirm={() => run(() => api(`/api/admin/channels/${id}`, { method: "DELETE" }), at("Channel deleted"))}
    >
      {at("Delete")}
    </ConfirmButton>
  );
}
