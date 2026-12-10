import { msg } from "@/lib/i18n/admin";
/**
 * Role-based access control. Roles are stored in the Role table (seeded); the permission
 * strings below are the vocabulary checked by the server. "*" grants everything.
 */
export const PERMISSIONS = [
  "admin:access",
  "events:read",
  "events:write",
  "events:delete",
  "events:publish",
  "catalog:write",
  "streams:read",
  "streams:write",
  "media:upload",
  "content:write",
  "users:read",
  "users:write",
  "roles:manage",
  "notifications:send",
  "analytics:read",
  "audit:read",
  "takedown:manage",
  "settings:write",
  "providers:read",
  "providers:write",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES: Record<string, { label: string; permissions: string[] }> = {
  USER: { label: msg("User"), permissions: [] },
  EDITOR: {
    label: msg("Editor"),
    permissions: ["admin:access", "events:read", "events:write", "events:publish", "catalog:write", "streams:read", "media:upload", "content:write", "analytics:read", "providers:read"],
  },
  ADMIN: {
    label: msg("Administrator"),
    permissions: [
      "admin:access",
      "events:read",
      "events:write",
      "events:delete",
      "events:publish",
      "catalog:write",
      "streams:read",
      "streams:write",
      "media:upload",
      "content:write",
      "users:read",
      "users:write",
      "notifications:send",
      "analytics:read",
      "audit:read",
      "takedown:manage",
      "settings:write",
      "providers:read",
      "providers:write",
    ],
  },
  SUPER_ADMIN: { label: msg("Super administrator"), permissions: ["*"] },
};

export function hasPermission(permissions: readonly string[] | undefined, required: Permission): boolean {
  if (!permissions) return false;
  return permissions.includes("*") || permissions.includes(required);
}
