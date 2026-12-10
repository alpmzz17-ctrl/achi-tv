"use client";

import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { ConfirmButton, useMutation } from "./kit";
import { useAdminT } from "./admin-i18n";

export function SourceToggle({ id, enabled, disabled }: { id: string; enabled: boolean; disabled?: boolean }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return <Switch checked={enabled} disabled={disabled} onChange={(v) => void run(() => api(`/api/admin/streams/${id}`, { method: "PATCH", json: { isEnabled: v } }), v ? at("Enabled") : at("Disabled"))} label={<span className="sr-only">{at("Enabled")}</span>} />;
}

export function HealthCheckButton({ id }: { id: string }) {
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  return (
    <Button size="sm" variant="secondary" loading={busy} onClick={() => void run(() => api(`/api/admin/streams/${id}/check`, { method: "POST" }), at("Health check finished"))}>
      <Activity className="size-3.5" /> {at("Check now")}
    </Button>
  );
}

export function DeleteSourceButton({ id, name }: { id: string; name: string }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <ConfirmButton
      title={at("Delete stream source?")}
      body={at("“{name}” will be removed from every event it is assigned to, together with its license records and health history.", { name })}
      confirmLabel={at("Delete")}
      onConfirm={async () => {
        const r = await run(() => api(`/api/admin/streams/${id}`, { method: "DELETE" }), at("Source deleted"));
        if (r) window.location.href = "/admin/streams";
      }}
    >
      {at("Delete")}
    </ConfirmButton>
  );
}

export function DeleteLicenseButton({ sourceId, licenseId }: { sourceId: string; licenseId: string }) {
  const { run } = useMutation();
  const { at } = useAdminT();
  return (
    <ConfirmButton title={at("Remove license record?")} body={at("Without a valid license the source stops being playable for the affected territories.")} confirmLabel={at("Remove")} onConfirm={() => run(() => api(`/api/admin/streams/${sourceId}/licenses/${licenseId}`, { method: "DELETE" }), at("License removed"))}>
      {at("Remove")}
    </ConfirmButton>
  );
}
