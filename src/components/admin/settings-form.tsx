"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { Panel, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";

const NETWORKS = ["telegram", "instagram", "youtube", "x", "facebook", "tiktok"] as const;
type Social = { network: (typeof NETWORKS)[number]; url: string };

export function SettingsForm({ initial }: { initial: { playbackRequireAuth: boolean; contactEmail: string; socialLinks: Social[] } }) {
  const [v, setV] = useState(initial);
  const { run, busy, errors } = useMutation();
  const { at } = useAdminT();
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title={at("Playback & contact")}>
        <div className="grid gap-5">
          <Switch
            checked={v.playbackRequireAuth}
            onChange={(on) => setV({ ...v, playbackRequireAuth: on })}
            label={at("Require sign-in to watch")}
            description={at("When on, anonymous visitors see the event page but must sign in (website or Telegram) before the player loads. Some licenses require this.")}
          />
          <Field label={at("Public contact email")} htmlFor="set-email" hint={at("Shown in the footer and on the legal pages.")} error={errors.contactEmail}>
            <Input id="set-email" type="email" value={v.contactEmail} onChange={(e) => setV({ ...v, contactEmail: e.target.value })} />
          </Field>
        </div>
      </Panel>
      <Panel title={at("Social links")} actions={<Button size="sm" variant="ghost" onClick={() => setV({ ...v, socialLinks: [...v.socialLinks, { network: "telegram", url: "" }] })}><Plus className="size-4" /> {at("Add")}</Button>}>
        <div className="space-y-2">
          {v.socialLinks.map((s, i) => (
            <div key={i} className="flex gap-2">
              <Select value={s.network} onChange={(e) => setV({ ...v, socialLinks: v.socialLinks.map((x, j) => (j === i ? { ...x, network: e.target.value as Social["network"] } : x)) })} className="w-36" aria-label={at("Network")}>
                {NETWORKS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
              <Input value={s.url} onChange={(e) => setV({ ...v, socialLinks: v.socialLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} placeholder="https://…" aria-label={at("Profile URL")} />
              <Button variant="ghost" size="icon" onClick={() => setV({ ...v, socialLinks: v.socialLinks.filter((_, j) => j !== i) })} aria-label={at("Remove")}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {v.socialLinks.length === 0 ? <p className="text-sm text-muted">{at("No social profiles linked.")}</p> : null}
          {Object.keys(errors).some((k) => k.startsWith("socialLinks")) ? <p className="text-xs text-danger">{at("Every social link needs a valid https:// URL.")}</p> : null}
        </div>
      </Panel>
      <div className="xl:col-span-2">
        <Button
          loading={busy}
          onClick={() =>
            void run(
              () => api("/api/admin/settings", { method: "PUT", json: { playbackRequireAuth: v.playbackRequireAuth, contactEmail: v.contactEmail.trim(), socialLinks: v.socialLinks.filter((s) => s.url.trim()) } }),
              at("Settings saved"),
            )
          }
        >
          {at("Save settings")}
        </Button>
      </div>
    </div>
  );
}
