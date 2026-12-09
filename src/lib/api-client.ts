"use client";

import type { ApiEnvelope } from "./types";

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Maps a 422 response's `details: [{ path, message }]` to `{ [path]: message }` for form fields. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiClientError) || err.status !== 422 || !Array.isArray(err.details)) return {};
  const out: Record<string, string> = {};
  for (const d of err.details as { path?: unknown; message?: unknown }[]) {
    const key = String(d?.path ?? "");
    if (key && !out[key]) out[key] = String(d?.message ?? "");
  }
  return out;
}

const TOKEN_KEY = "achi_tg_token";

/** Mini App inside Telegram Web may not keep cookies (third-party iframe): keep a Bearer token in sessionStorage. */
export function setBearerToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

function bearer(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  const token = bearer();
  if (token && !headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(path, {
    ...init,
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    credentials: "same-origin",
  });
  let body: ApiEnvelope<T> | null = null;
  try {
    body = (await res.json()) as ApiEnvelope<T>;
  } catch {
    /* non-JSON */
  }
  if (!res.ok || !body || !body.ok) {
    const err = body && !body.ok ? body.error : { code: "HTTP_ERROR", message: res.statusText || "Request failed" };
    throw new ApiClientError(res.status, err.code, err.message, "details" in err ? err.details : undefined);
  }
  return { data: body.data, meta: body.meta };
}
