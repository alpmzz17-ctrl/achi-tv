import { CheckCircle2, XCircle } from "lucide-react";
import { AdminHeader, Panel } from "@/components/admin/kit";
import { SettingsForm } from "@/components/admin/settings-form";
import { requirePagePermission } from "@/server/auth/current-user";
import { siteSettings } from "@/server/services/content";
import { env } from "@/server/env";
import { listRoles } from "@/server/services/admin/users";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requirePagePermission("settings:write");
  const [s, roles] = await Promise.all([siteSettings(), listRoles()]);
  const e = env();
  // Integration status only: whether each credential is present. Values are never rendered.
  const integrations = [
    { name: "Telegram bot", ok: Boolean(e.TELEGRAM_BOT_TOKEN), detail: "TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME" },
    { name: "Telegram webhook secret", ok: Boolean(e.TELEGRAM_WEBHOOK_SECRET), detail: "TELEGRAM_WEBHOOK_SECRET (needed in webhook mode)" },
    { name: "Redis (rate limits, cache)", ok: Boolean(e.REDIS_URL), detail: "REDIS_URL — falls back to in-memory on a single instance" },
    { name: "Stream credential encryption", ok: Boolean(e.ENCRYPTION_KEY), detail: "ENCRYPTION_KEY (32-byte base64)" },
  ];
  return (
    <>
      <AdminHeader title="Settings" description="Platform-wide policy. Changes are recorded in the activity log." />
      <SettingsForm initial={{ playbackRequireAuth: s.playbackRequireAuth, contactEmail: s.contactEmail, socialLinks: s.socialLinks as Parameters<typeof SettingsForm>[0]["initial"]["socialLinks"] }} />
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Integrations">
          <ul className="space-y-3 text-sm">
            {integrations.map((i) => (
              <li key={i.name} className="flex items-start gap-3">
                {i.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-subtle" />}
                <div>
                  <p className="font-semibold">
                    {i.name} <span className="font-normal text-muted">· {i.ok ? "configured" : "not configured"}</span>
                  </p>
                  <p className="font-mono text-[11px] text-subtle">{i.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-subtle">Credentials are read from environment variables on the server and are never editable or shown here.</p>
        </Panel>
        <Panel title="Roles">
          <ul className="divide-y divide-line text-sm">
            {roles.map((r) => (
              <li key={r.id} className="py-2.5">
                <p className="font-semibold">
                  {r.label} <span className="font-normal text-muted">· {r.userCount} users</span>
                </p>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-subtle">{r.permissions.join(" · ")}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
