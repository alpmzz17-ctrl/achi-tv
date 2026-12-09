"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { api } from "@/lib/api-client";
import { useMutation, useUrlFilters } from "./kit";

export function UserFilters({ roles }: { roles: { name: string; label: string }[] }) {
  const { params, set } = useUrlFilters();
  return (
    <>
      <Select value={params.get("role") ?? ""} onChange={(e) => set({ role: e.target.value })} className="w-44" aria-label="Role">
        <option value="">All roles</option>
        {roles.map((r) => (
          <option key={r.name} value={r.name}>
            {r.label}
          </option>
        ))}
      </Select>
      <Select value={params.get("status") ?? ""} onChange={(e) => set({ status: e.target.value })} className="w-40" aria-label="Status">
        <option value="">Any status</option>
        <option value="ACTIVE">Active</option>
        <option value="SUSPENDED">Suspended</option>
      </Select>
    </>
  );
}

/** Role selector + suspend/restore. The server enforces who may grant which role; the UI only offers what makes sense. */
export function UserControls({ user, roles, isSelf, canWrite }: { user: { id: string; role: string; status: "ACTIVE" | "SUSPENDED"; displayName: string }; roles: { name: string; label: string }[]; isSelf: boolean; canWrite: boolean }) {
  const { run, busy } = useMutation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!canWrite) return null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Role" htmlFor="user-role">
        <Select id="user-role" value={user.role} disabled={isSelf || busy} onChange={(e) => void run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { role: e.target.value } }), "Role updated")} className="w-48">
          {roles.map((r) => (
            <option key={r.name} value={r.name}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>
      {user.status === "ACTIVE" ? (
        <Button variant="danger" disabled={isSelf} onClick={() => setOpen(true)}>
          Suspend
        </Button>
      ) : (
        <Button variant="secondary" loading={busy} onClick={() => void run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { status: "ACTIVE" } }), "Account restored")}>
          Restore account
        </Button>
      )}
      {isSelf ? <p className="w-full text-xs text-subtle">You cannot change your own role or suspend yourself.</p> : null}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Suspend ${user.displayName}?`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                const r = await run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { status: "SUSPENDED", suspendReason: reason.trim() || null } }), "Account suspended");
                if (r) setOpen(false);
              }}
            >
              Suspend
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-fg/80">All of the user&apos;s sessions are signed out immediately. They cannot sign in, and the bot stops sending them notifications, until the account is restored.</p>
        <Field label="Reason (internal)" htmlFor="sus-reason">
          <Textarea id="sus-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
        </Field>
      </Modal>
    </div>
  );
}
