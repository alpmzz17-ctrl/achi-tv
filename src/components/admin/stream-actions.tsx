"use client";

import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/form";
import { api } from "@/lib/api-client";
import { ConfirmButton, useMutation } from "./kit";

export function SourceToggle({ id, enabled, disabled }: { id: string; enabled: boolean; disabled?: boolean }) {
  const { run } = useMutation();
  return <Switch checked={enabled} disabled={disabled} onChange={(v) => void run(() => api(`/api/admin/streams/${id}`, { method: "PATCH", json: { isEnabled: v } }), v ? "Enabled" : "Disabled")} label={<span className="sr-only">Enabled</span>} />;
}

export function HealthCheckButton({ id }: { id: string }) {
  const { run, busy } = useMutation();
  return (
    <Button size="sm" variant="secondary" loading={busy} onClick={() => void run(() => api(`/api/admin/streams/${id}/check`, { method: "POST" }), "Health check finished")}>
      <Activity className="size-3.5" /> Check now
    </Button>
  );
}

export function DeleteSourceButton({ id, name }: { id: string; name: string }) {
  const { run } = useMutation();
  return (
    <ConfirmButton
      title="Delete stream source?"
      body={`“${name}” will be removed from every event it is assigned to, together with its license records and health history.`}
      confirmLabel="Delete"
      onConfirm={async () => {
        const r = await run(() => api(`/api/admin/streams/${id}`, { method: "DELETE" }), "Source deleted");
        if (r) window.location.href = "/admin/streams";
      }}
    >
      Delete
    </ConfirmButton>
  );
}

export function DeleteLicenseButton({ sourceId, licenseId }: { sourceId: string; licenseId: string }) {
  const { run } = useMutation();
  return (
    <ConfirmButton title="Remove license record?" body="Without a valid license the source stops being playable for the affected territories." confirmLabel="Remove" onConfirm={() => run(() => api(`/api/admin/streams/${sourceId}/licenses/${licenseId}`, { method: "DELETE" }), "License removed")}>
      Remove
    </ConfirmButton>
  );
}
