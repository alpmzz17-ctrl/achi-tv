import { describe, expect, it } from "vitest";
import { PERMISSIONS, SYSTEM_ROLES, hasPermission } from "@/server/auth/rbac";

describe("RBAC", () => {
  it("grants everything to the wildcard", () => {
    for (const p of PERMISSIONS) expect(hasPermission(["*"], p)).toBe(true);
  });

  it("denies when permissions are missing", () => {
    expect(hasPermission(undefined, "admin:access")).toBe(false);
    expect(hasPermission([], "admin:access")).toBe(false);
  });

  it("only uses permissions from the known vocabulary", () => {
    const known = new Set<string>([...PERMISSIONS, "*"]);
    for (const role of Object.values(SYSTEM_ROLES)) for (const p of role.permissions) expect(known.has(p)).toBe(true);
  });

  it("gives regular users no admin access", () => {
    expect(hasPermission(SYSTEM_ROLES.USER!.permissions, "admin:access")).toBe(false);
  });

  it("lets editors run content but not users, deletion, stream secrets or settings", () => {
    const editor = SYSTEM_ROLES.EDITOR!.permissions;
    expect(hasPermission(editor, "events:write")).toBe(true);
    expect(hasPermission(editor, "events:publish")).toBe(true);
    for (const p of ["events:delete", "users:read", "users:write", "streams:write", "settings:write", "roles:manage", "notifications:send", "audit:read"] as const) {
      expect(hasPermission(editor, p)).toBe(false);
    }
  });

  it("reserves role management for super administrators", () => {
    expect(hasPermission(SYSTEM_ROLES.ADMIN!.permissions, "roles:manage")).toBe(false);
    expect(hasPermission(SYSTEM_ROLES.SUPER_ADMIN!.permissions, "roles:manage")).toBe(true);
  });
});
