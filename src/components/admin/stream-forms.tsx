"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";
import { msg } from "@/lib/i18n/admin";

type Kind = "HLS_PUBLIC" | "HLS_SIGNED" | "HLS_PROXY" | "MUX_SIGNED" | "CLOUDFLARE_SIGNED" | "YOUTUBE" | "EMBED";
export type SourceFormValue = {
  id?: string;
  name: string;
  providerName: string;
  kind: Kind;
  hasSigningSecret?: boolean;
  maskedUrl?: string;
  isEnabled: boolean;
  signingOptions?: { tokenParam?: string; expiresParam?: string; ttlSeconds?: number; keyId?: string } | null;
};

const KIND_HELP: Record<Kind, string> = {
  HLS_PUBLIC: msg("A public HLS URL from a licensed provider that requires no credentials."),
  HLS_SIGNED: msg("The provider issues short-lived HMAC-signed URLs. The signing secret stays on the server; viewers receive a URL that expires."),
  HLS_PROXY: msg("The provider requires server-side credentials (e.g. a token in the URL). ACHİ TV proxies the stream so the credential never reaches the browser."),
  MUX_SIGNED: msg("Mux Video asset or live stream with a signed playback policy. Paste https://stream.mux.com/<playback-id>.m3u8, the signing key id and the base64 private key from Mux → Settings → Signing keys."),
  CLOUDFLARE_SIGNED: msg("Cloudflare Stream video / live input that requires signed URLs. Paste the HLS manifest URL, the signing key id and the base64 PEM key returned by the Stream /keys API."),
  YOUTUBE: msg("A video or live stream published by the rights holder on its official YouTube channel (watch, youtu.be, /live/… or /channel/UC… for the channel's current live stream). Played in YouTube's embedded player; the channel must allow embedding."),
  EMBED: msg("The embeddable player of a licensed distributor (e.g. a betting-stream or OTT partner). The host must be listed in the EMBED_ALLOWED_HOSTS environment variable."),
};

const URL_LABEL: Record<Kind, { label: string; placeholder: string }> = {
  HLS_PUBLIC: { label: msg("HLS playlist URL (.m3u8)"), placeholder: "https://provider.example/live/master.m3u8" },
  HLS_SIGNED: { label: msg("HLS playlist URL (.m3u8)"), placeholder: "https://provider.example/live/master.m3u8" },
  HLS_PROXY: { label: msg("HLS playlist URL (.m3u8)"), placeholder: "https://provider.example/live/master.m3u8?token=…" },
  MUX_SIGNED: { label: msg("Mux playback URL"), placeholder: "https://stream.mux.com/<playback-id>.m3u8" },
  CLOUDFLARE_SIGNED: { label: msg("Cloudflare Stream manifest URL"), placeholder: "https://customer-<code>.cloudflarestream.com/<video-uid>/manifest/video.m3u8" },
  YOUTUBE: { label: msg("Official YouTube video / live / channel URL"), placeholder: "https://www.youtube.com/watch?v=…" },
  EMBED: { label: msg("Licensed embeddable player URL"), placeholder: "https://player.partner.example/embed/…" },
};

const NEEDS_SECRET: Kind[] = ["HLS_SIGNED", "MUX_SIGNED", "CLOUDFLARE_SIGNED"];

/** Create / edit a stream source. The URL and secret are write-only: they are encrypted at rest and never shown again. */
export function SourceFormButton({ initial, children }: { initial?: SourceFormValue; children: React.ReactNode }) {
  const router = useRouter();
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<SourceFormValue>(initial ?? { name: "", providerName: "", kind: "HLS_PUBLIC", isEnabled: true });
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const { run, busy, errors } = useMutation();

  const save = async () => {
    const body = {
      name: v.name,
      providerName: v.providerName,
      kind: v.kind,
      isEnabled: v.isEnabled,
      ...(url.trim() ? { url: url.trim() } : {}),
      ...(secret ? { signingSecret: secret } : {}),
      ...(v.kind === "HLS_SIGNED" ? { signingOptions: { tokenParam: v.signingOptions?.tokenParam || undefined, expiresParam: v.signingOptions?.expiresParam || undefined, ttlSeconds: v.signingOptions?.ttlSeconds || undefined } } : {}),
      ...(v.kind === "MUX_SIGNED" || v.kind === "CLOUDFLARE_SIGNED" ? { signingOptions: { keyId: v.signingOptions?.keyId || undefined, ttlSeconds: v.signingOptions?.ttlSeconds || undefined } } : {}),
    };
    const r = await run(() => (v.id ? api(`/api/admin/streams/${v.id}`, { method: "PUT", json: body }) : api<{ id: string }>("/api/admin/streams", { method: "POST", json: body })), v.id ? at("Source saved") : at("Source created"));
    if (r) {
      setOpen(false);
      setUrl("");
      setSecret("");
      if (!v.id && r.data && typeof r.data === "object" && "id" in r.data) router.push(`/admin/streams/${(r.data as { id: string }).id}`);
    }
  };

  return (
    <>
      <Button variant={initial ? "secondary" : "primary"} size={initial ? "sm" : "md"} onClick={() => setOpen(true)}>
        {initial ? null : <Plus className="size-4" />}
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={v.id ? at("Edit stream source") : at("New stream source")}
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
            <Field label={at("Internal name")} htmlFor="src-name" error={errors.name}>
              <Input id="src-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
            </Field>
            <Field label={at("Licensed provider (shown to viewers)")} htmlFor="src-prov" error={errors.providerName}>
              <Input id="src-prov" value={v.providerName} onChange={(e) => setV({ ...v, providerName: e.target.value })} />
            </Field>
          </div>
          <Field label={at("Delivery type")} htmlFor="src-kind" hint={at(KIND_HELP[v.kind])}>
            <Select id="src-kind" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as Kind })}>
              <option value="HLS_PUBLIC">{at("Public HLS")}</option>
              <option value="HLS_SIGNED">{at("Signed HLS (HMAC token)")}</option>
              <option value="HLS_PROXY">{at("Server proxy (credentials stay server-side)")}</option>
              <option value="MUX_SIGNED">{at("Mux Video (signed playback)")}</option>
              <option value="CLOUDFLARE_SIGNED">{at("Cloudflare Stream (signed URL)")}</option>
              <option value="YOUTUBE">{at("Official YouTube channel (embedded player)")}</option>
              <option value="EMBED">{at("Licensed partner player (embed)")}</option>
            </Select>
          </Field>
          <Field label={at(URL_LABEL[v.kind].label)} htmlFor="src-url" hint={v.id ? at("Current: {url} · leave empty to keep it.", { url: v.maskedUrl ?? "—" }) : at("Stored encrypted. Never exposed to viewers.")} error={errors.url}>
            <Input id="src-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={URL_LABEL[v.kind].placeholder} autoComplete="off" />
          </Field>
          {NEEDS_SECRET.includes(v.kind) ? (
            <Field
              label={v.kind === "HLS_SIGNED" ? at("Signing secret") : at("Signing private key (base64 PEM)")}
              htmlFor="src-secret"
              hint={v.hasSigningSecret ? at("A secret is stored. Enter a new one to rotate it.") : at("Provided by the stream provider. Write-only, encrypted at rest.")}
              error={errors.signingSecret}
            >
              {v.kind === "HLS_SIGNED" ? (
                <Input id="src-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="new-password" />
              ) : (
                <Textarea id="src-secret" rows={3} value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" spellCheck={false} className="font-mono text-xs" />
              )}
            </Field>
          ) : null}
          {v.kind === "MUX_SIGNED" || v.kind === "CLOUDFLARE_SIGNED" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={at("Signing key id")} htmlFor="src-kid" error={errors["signingOptions.keyId"]}>
                <Input id="src-kid" value={v.signingOptions?.keyId ?? ""} onChange={(e) => setV({ ...v, signingOptions: { ...v.signingOptions, keyId: e.target.value } })} autoComplete="off" />
              </Field>
              <Field label={at("Token lifetime (seconds)")} htmlFor="src-ttl2">
                <Input id="src-ttl2" type="number" min={30} max={86400} value={v.signingOptions?.ttlSeconds ?? ""} onChange={(e) => setV({ ...v, signingOptions: { ...v.signingOptions, ttlSeconds: Number(e.target.value) || undefined } })} placeholder="21600" />
              </Field>
            </div>
          ) : null}
          {v.kind === "HLS_SIGNED" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={at("Token param")} htmlFor="src-tp">
                  <Input id="src-tp" value={v.signingOptions?.tokenParam ?? ""} onChange={(e) => setV({ ...v, signingOptions: { ...v.signingOptions, tokenParam: e.target.value } })} placeholder="token" />
                </Field>
                <Field label={at("Expiry param")} htmlFor="src-ep">
                  <Input id="src-ep" value={v.signingOptions?.expiresParam ?? ""} onChange={(e) => setV({ ...v, signingOptions: { ...v.signingOptions, expiresParam: e.target.value } })} placeholder="expires" />
                </Field>
                <Field label={at("TTL (seconds)")} htmlFor="src-ttl">
                  <Input id="src-ttl" type="number" min={30} max={86400} value={v.signingOptions?.ttlSeconds ?? ""} onChange={(e) => setV({ ...v, signingOptions: { ...v.signingOptions, ttlSeconds: Number(e.target.value) || undefined } })} placeholder="3600" />
                </Field>
              </div>
            </>
          ) : null}
          <Switch checked={v.isEnabled} onChange={(on) => setV({ ...v, isEnabled: on })} label={at("Enabled")} description={at("Disabled sources are never offered to viewers.")} />
          <p className="rounded-[var(--radius-md)] border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-warning">
            {at("Add only streams ACHİ TV is licensed to distribute. A source is playable only while it has a valid license record covering the viewer's territory.")}
          </p>
        </div>
      </Modal>
    </>
  );
}

export function LicenseFormButton({ sourceId }: { sourceId: string }) {
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({ licensor: "", reference: "", territories: "WORLD", validFrom: today, validUntil: "", documentUrl: "", notes: "" });
  const { run, busy, errors } = useMutation();
  const save = async () => {
    const r = await run(
      () =>
        api(`/api/admin/streams/${sourceId}/licenses`, {
          method: "POST",
          json: {
            licensor: v.licensor,
            reference: v.reference,
            territories: v.territories.split(/[\s,]+/).filter(Boolean),
            validFrom: v.validFrom,
            validUntil: v.validUntil || null,
            documentUrl: v.documentUrl || null,
            notes: v.notes || null,
          },
        }),
      at("License added"),
    );
    if (r) setOpen(false);
  };
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> {at("Add license")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={at("Distribution license")}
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={at("Licensor")} htmlFor="lic-l" error={errors.licensor}>
            <Input id="lic-l" value={v.licensor} onChange={(e) => setV({ ...v, licensor: e.target.value })} />
          </Field>
          <Field label={at("Contract reference")} htmlFor="lic-r" error={errors.reference}>
            <Input id="lic-r" value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} />
          </Field>
          <Field label={at("Territories")} htmlFor="lic-t" hint={at("ISO country codes (UZ, TR, KZ…) or WORLD")} error={errors.territories ?? errors["territories.0"]} className="sm:col-span-2">
            <Input id="lic-t" value={v.territories} onChange={(e) => setV({ ...v, territories: e.target.value.toUpperCase() })} />
          </Field>
          <Field label={at("Valid from")} htmlFor="lic-f" error={errors.validFrom}>
            <Input id="lic-f" type="date" value={v.validFrom} onChange={(e) => setV({ ...v, validFrom: e.target.value })} />
          </Field>
          <Field label={at("Valid until")} htmlFor="lic-u" hint={at("Empty = open-ended")}>
            <Input id="lic-u" type="date" value={v.validUntil} onChange={(e) => setV({ ...v, validUntil: e.target.value })} />
          </Field>
          <Field label={at("Contract document URL")} htmlFor="lic-d" error={errors.documentUrl} className="sm:col-span-2">
            <Input id="lic-d" type="url" value={v.documentUrl} onChange={(e) => setV({ ...v, documentUrl: e.target.value })} />
          </Field>
          <Field label={at("Notes")} htmlFor="lic-n" className="sm:col-span-2">
            <Textarea id="lic-n" rows={3} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
