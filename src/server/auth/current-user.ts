import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { resolveSession, SESSION_COOKIE, type AuthUser } from "./session";
import { hasPermission, type Permission } from "./rbac";

/** Current user for Server Components (deduplicated per request). */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const store = await cookies();
  return resolveSession(store.get(SESSION_COOKIE)?.value);
});

export async function requirePageUser(next = "/profile"): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requirePagePermission(permission: Permission, next = "/admin"): Promise<AuthUser> {
  const user = await requirePageUser(next);
  if (!hasPermission(user.permissions, permission)) redirect("/?denied=1");
  return user;
}
