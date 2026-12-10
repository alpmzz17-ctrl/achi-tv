"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { useMutation, useUrlFilters } from "./kit";
import { useAdminT } from "./admin-i18n";

export function UserFilters({ roles }: { roles: { name: string; label: string }[] }) {
  const { params, set } = useUrlFilters();
  const { at } = useAdminT();
  return (
    <>
      <Select value={params.get("role") ?? ""} onChange={(e) => set({ role: e.target.value })} className="w-44" aria-label={at("Role")}>
        <option value="">{at("All roles")}</option>
        {roles.map((r) => (
          <option key={r.name} value={r.name}>
            {r.label}
          </option>
        ))}
      </Select>
      <Select value={params.get("status") ?? ""} onChange={(e) => set({ status: e.target.value })} className="w-40" aria-label={at("Status")}>
        <option value="">{at("Any status")}</option>
        <option value="ACTIVE">{at("Active")}</option>
        <option value="SUSPENDED">{at("Suspended")}</option>
      </Select>
    </>
  );
}

/** Role selector + suspend/restore. The server enforces who may grant which role; the UI only offers what makes sense. */
export function UserControls({ user, roles, isSelf, canWrite }: { user: { id: string; role: string; status: "ACTIVE" | "SUSPENDED"; displayName: string }; roles: { name: string; label: string }[]; isSelf: boolean; canWrite: boolean }) {
  const { run, busy } = useMutation();
  const { at } = useAdminT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!canWrite) return null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label={at("Role")} htmlFor="user-role">
        <Select id="user-role" value={user.role} disabled={isSelf || busy} onChange={(e) => void run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { role: e.target.value } }), at("Role updated"))} className="w-48">
          {roles.map((r) => (
            <option key={r.name} value={r.name}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>
      {user.status === "ACTIVE" ? (
        <Button variant="danger" disabled={isSelf} onClick={() => setOpen(true)}>
          {at("Suspend")}
        </Button>
      ) : (
        <Button variant="secondary" loading={busy} onClick={() => void run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { status: "ACTIVE" } }), at("Account restored"))}>
          {at("Restore account")}
        </Button>
      )}
      {isSelf ? <p className="w-full text-xs text-subtle">{at("You cannot change your own role or suspend yourself.")}</p> : null}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={at("Suspend {name}?", { name: user.displayName })}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {at("Cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                const r = await run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { status: "SUSPENDED", suspendReason: reason.trim() || null } }), at("Account suspended"));
                if (r) setOpen(false);
              }}
            >
              {at("Suspend")}
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-fg/80">{at("All of the user's sessions are signed out immediately. They cannot sign in, and the bot stops sending them notifications, until the account is restored.")}</p>
        <Field label={at("Reason (internal)")} htmlFor="sus-reason">
          <Textarea id="sus-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
        </Field>
      </Modal>
    </div>
  );
}
