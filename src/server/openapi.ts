import { z, type ZodType } from "zod";
import * as v from "./validation";

/**
 * OpenAPI 3.1 document generated from the same Zod schemas the route handlers validate with,
 * so the documentation cannot drift from the implementation's input rules.
 */

type Op = {
  method: "get" | "post" | "put" | "patch" | "delete";
  path: string;
  tag: string;
  summary: string;
  auth?: "user" | `perm:${string}`;
  body?: ZodType;
  query?: ZodType;
  multipart?: boolean;
  status?: number;
};

function schemaOf(s: ZodType): Record<string, unknown> {
  try {
    const out = z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
    delete out.$schema;
    return out;
  } catch {
    return { type: "object" };
  }
}

const P = (perm: string) => `perm:${perm}` as const;

const OPS: Op[] = [
  // System
  { method: "get", path: "/api/health", tag: "System", summary: "Liveness and dependency health (database, cache)" },
  { method: "get", path: "/api/openapi.json", tag: "System", summary: "This OpenAPI document" },

  // Auth
  { method: "post", path: "/api/auth/register", tag: "Auth", summary: "Register with email and password", body: v.registerSchema, status: 201 },
  { method: "post", path: "/api/auth/login", tag: "Auth", summary: "Sign in with email and password; sets the session cookie", body: v.loginSchema },
  { method: "post", path: "/api/auth/logout", tag: "Auth", summary: "Sign out (revokes the current session)", auth: "user" },
  { method: "post", path: "/api/auth/telegram", tag: "Auth", summary: "Sign in with Telegram Mini App initData or Login Widget data (HMAC-verified server-side). Returns a Bearer token for the Mini App.", body: v.telegramAuthSchema },
  { method: "post", path: "/api/auth/telegram/link", tag: "Auth", summary: "Create a one-time t.me deep link to connect Telegram to the signed-in account", auth: "user" },
  { method: "get", path: "/api/auth/me", tag: "Auth", summary: "Current user (or null)" },
  { method: "patch", path: "/api/auth/me", tag: "Auth", summary: "Update profile (name, language, time zone, avatar)", auth: "user", body: v.profileSchema },

  // Events
  { method: "get", path: "/api/events", tag: "Events", summary: "List published events with filters and pagination", query: v.eventListQuery },
  { method: "get", path: "/api/events/live", tag: "Events", summary: "Events that are live now" },
  { method: "get", path: "/api/events/upcoming", tag: "Events", summary: "Upcoming events" },
  { method: "get", path: "/api/events/today", tag: "Events", summary: "Today's events in the viewer's time zone" },
  { method: "get", path: "/api/events/schedule", tag: "Events", summary: "Schedule for a local day range (?day=YYYY-MM-DD&days=1..14&sport=&competition=)" },
  { method: "get", path: "/api/events/{id}", tag: "Events", summary: "Event detail by id or slug (stream sources are summarized, never exposed)" },
  { method: "get", path: "/api/events/{id}/playback", tag: "Playback", summary: "Authorize playback; returns a short-lived signed or proxied URL for a licensed source (?source=)" },
  { method: "post", path: "/api/events/{id}/view", tag: "Playback", summary: "Record a view (deduplicated per viewer for 30 minutes)", body: v.viewSchema },
  { method: "post", path: "/api/events/{id}/playback-error", tag: "Playback", summary: "Report a client playback error", body: v.playbackErrorSchema },
  { method: "get", path: "/api/stream/{token}/{path}", tag: "Playback", summary: "Signed HLS proxy for providers that require server-side credentials" },

  // Catalog
  { method: "get", path: "/api/categories", tag: "Catalog", summary: "Sport categories with live and upcoming counts" },
  { method: "get", path: "/api/categories/{slug}", tag: "Catalog", summary: "One sport category with its live and upcoming events" },
  { method: "get", path: "/api/competitions", tag: "Catalog", summary: "Competitions (?sport=)" },
  { method: "get", path: "/api/search", tag: "Catalog", summary: "Search events, teams, athletes, competitions and sports (?q=)" },

  // Me
  { method: "get", path: "/api/favorites", tag: "Favorites", summary: "My favorites", auth: "user" },
  { method: "post", path: "/api/favorites", tag: "Favorites", summary: "Add a favorite (event, sport, team, athlete or competition)", auth: "user", body: v.favoriteSchema, status: 201 },
  { method: "delete", path: "/api/favorites/{id}", tag: "Favorites", summary: "Remove a favorite by favorite id, or by target id with ?targetType=", auth: "user" },
  { method: "get", path: "/api/notifications", tag: "Notifications", summary: "My notification inbox (meta.unread)", auth: "user" },
  { method: "post", path: "/api/notifications/read", tag: "Notifications", summary: "Mark notifications read", auth: "user", body: v.markReadSchema },
  { method: "get", path: "/api/notifications/subscribe", tag: "Notifications", summary: "My reminders and subscriptions", auth: "user" },
  { method: "post", path: "/api/notifications/subscribe", tag: "Notifications", summary: "Subscribe to reminders for a target", auth: "user", body: v.subscribeSchema },
  { method: "delete", path: "/api/notifications/subscribe", tag: "Notifications", summary: "Unsubscribe", auth: "user", body: v.subscribeSchema },
  { method: "get", path: "/api/notifications/preferences", tag: "Notifications", summary: "My notification preferences", auth: "user" },
  { method: "put", path: "/api/notifications/preferences", tag: "Notifications", summary: "Update notification preferences", auth: "user", body: v.preferencesSchema },
  { method: "post", path: "/api/media", tag: "Media", summary: "Upload an image (multipart: file, purpose=avatar|media). Re-encoded to WebP, metadata stripped.", auth: "user", multipart: true, status: 201 },
  { method: "post", path: "/api/takedown", tag: "Legal", summary: "Submit a content removal request", body: v.takedownSchema, status: 201 },

  // Admin
  { method: "get", path: "/api/admin/dashboard", tag: "Admin", summary: "Dashboard statistics (real counts from the database)", auth: P("analytics:read") },
  { method: "get", path: "/api/admin/events", tag: "Admin · Events", summary: "List events (all states)", auth: P("events:read"), query: v.adminEventListQuery },
  { method: "post", path: "/api/admin/events", tag: "Admin · Events", summary: "Create event", auth: P("events:write"), body: v.eventInput, status: 201 },
  { method: "get", path: "/api/admin/events/{id}", tag: "Admin · Events", summary: "Event for editing", auth: P("events:read") },
  { method: "put", path: "/api/admin/events/{id}", tag: "Admin · Events", summary: "Update event", auth: P("events:write"), body: v.eventInput },
  { method: "delete", path: "/api/admin/events/{id}", tag: "Admin · Events", summary: "Archive event (?purge=1 deletes permanently)", auth: P("events:delete") },
  { method: "post", path: "/api/admin/events/{id}/status", tag: "Admin · Events", summary: "Change event status", auth: P("events:write"), body: v.eventStatusInput },
  { method: "post", path: "/api/admin/events/{id}/publish", tag: "Admin · Events", summary: "Publish or unpublish", auth: P("events:publish"), body: v.eventPublishInput },
  { method: "post", path: "/api/admin/events/{id}/restore", tag: "Admin · Events", summary: "Restore an archived event", auth: P("events:delete") },
  { method: "get", path: "/api/admin/streams", tag: "Admin · Streams", summary: "Stream sources (URLs masked, secrets never returned)", auth: P("streams:read") },
  { method: "post", path: "/api/admin/streams", tag: "Admin · Streams", summary: "Create stream source (URL and secret encrypted at rest)", auth: P("streams:write"), body: v.streamSourceInput, status: 201 },
  { method: "get", path: "/api/admin/streams/{id}", tag: "Admin · Streams", summary: "Source detail, licenses, health checks, errors", auth: P("streams:read") },
  { method: "put", path: "/api/admin/streams/{id}", tag: "Admin · Streams", summary: "Update source", auth: P("streams:write"), body: v.streamSourceInput },
  { method: "patch", path: "/api/admin/streams/{id}", tag: "Admin · Streams", summary: "Enable or disable source", auth: P("streams:write") },
  { method: "delete", path: "/api/admin/streams/{id}", tag: "Admin · Streams", summary: "Delete source", auth: P("streams:write") },
  { method: "post", path: "/api/admin/streams/{id}/check", tag: "Admin · Streams", summary: "Run a health check now", auth: P("streams:write") },
  { method: "post", path: "/api/admin/streams/{id}/licenses", tag: "Admin · Streams", summary: "Add a distribution license record", auth: P("streams:write"), body: v.licenseInput, status: 201 },
  { method: "delete", path: "/api/admin/streams/{id}/licenses/{licenseId}", tag: "Admin · Streams", summary: "Delete a license record", auth: P("streams:write") },
  { method: "get", path: "/api/admin/playback-errors", tag: "Admin · Streams", summary: "Recent client playback errors", auth: P("streams:read") },
  { method: "get", path: "/api/admin/categories", tag: "Admin · Catalog", summary: "All categories", auth: P("catalog:write") },
  { method: "post", path: "/api/admin/categories", tag: "Admin · Catalog", summary: "Create category", auth: P("catalog:write"), body: v.categoryInput, status: 201 },
  { method: "put", path: "/api/admin/categories/{id}", tag: "Admin · Catalog", summary: "Update category", auth: P("catalog:write"), body: v.categoryInput },
  { method: "delete", path: "/api/admin/categories/{id}", tag: "Admin · Catalog", summary: "Delete category (only when unused)", auth: P("catalog:write") },
  { method: "post", path: "/api/admin/categories/reorder", tag: "Admin · Catalog", summary: "Reorder categories", auth: P("catalog:write"), body: v.reorderInput },
  { method: "get", path: "/api/admin/catalog/{kind}", tag: "Admin · Catalog", summary: "List competitions | teams | athletes", auth: P("catalog:write") },
  { method: "post", path: "/api/admin/catalog/competitions", tag: "Admin · Catalog", summary: "Create competition", auth: P("catalog:write"), body: v.competitionInput, status: 201 },
  { method: "post", path: "/api/admin/catalog/teams", tag: "Admin · Catalog", summary: "Create team", auth: P("catalog:write"), body: v.teamInput, status: 201 },
  { method: "post", path: "/api/admin/catalog/athletes", tag: "Admin · Catalog", summary: "Create athlete", auth: P("catalog:write"), body: v.athleteInput, status: 201 },
  { method: "put", path: "/api/admin/catalog/{kind}/{id}", tag: "Admin · Catalog", summary: "Update competition | team | athlete", auth: P("catalog:write") },
  { method: "delete", path: "/api/admin/catalog/{kind}/{id}", tag: "Admin · Catalog", summary: "Delete competition | team | athlete", auth: P("catalog:write") },
  { method: "get", path: "/api/admin/users", tag: "Admin · Users", summary: "Search users", auth: P("users:read"), query: v.adminUserListQuery },
  { method: "get", path: "/api/admin/users/{id}", tag: "Admin · Users", summary: "User detail and activity", auth: P("users:read") },
  { method: "patch", path: "/api/admin/users/{id}", tag: "Admin · Users", summary: "Suspend/restore or change role", auth: P("users:write"), body: v.adminUserUpdate },
  { method: "get", path: "/api/admin/roles", tag: "Admin · Users", summary: "Roles and permissions", auth: P("users:read") },
  { method: "get", path: "/api/admin/announcements", tag: "Admin · Notifications", summary: "Announcements and delivery overview", auth: P("notifications:send") },
  { method: "post", path: "/api/admin/announcements", tag: "Admin · Notifications", summary: "Create, schedule or send an announcement", auth: P("notifications:send"), body: v.announcementInput, status: 201 },
  { method: "post", path: "/api/admin/announcements/{id}/{action}", tag: "Admin · Notifications", summary: "action = send | cancel", auth: P("notifications:send") },
  { method: "get", path: "/api/admin/content/pages", tag: "Admin · Content", summary: "Static pages", auth: P("content:write") },
  { method: "put", path: "/api/admin/content/pages/{slug}", tag: "Admin · Content", summary: "Save a static page", auth: P("content:write"), body: v.contentPageInput },
  { method: "get", path: "/api/admin/content/banners", tag: "Admin · Content", summary: "Banners", auth: P("content:write") },
  { method: "post", path: "/api/admin/content/banners", tag: "Admin · Content", summary: "Create banner", auth: P("content:write"), body: v.bannerInput, status: 201 },
  { method: "put", path: "/api/admin/content/banners/{id}", tag: "Admin · Content", summary: "Update banner", auth: P("content:write"), body: v.bannerInput },
  { method: "delete", path: "/api/admin/content/banners/{id}", tag: "Admin · Content", summary: "Delete banner", auth: P("content:write") },
  { method: "get", path: "/api/admin/settings", tag: "Admin · Content", summary: "Site settings (hero, footer, social, playback policy)", auth: P("settings:write") },
  { method: "put", path: "/api/admin/settings", tag: "Admin · Content", summary: "Update site settings", auth: P("settings:write"), body: v.settingsInput },
  { method: "get", path: "/api/admin/activity", tag: "Admin", summary: "Audit log of admin actions", auth: P("audit:read") },
  { method: "get", path: "/api/admin/takedowns", tag: "Admin · Legal", summary: "Takedown requests", auth: P("takedown:manage") },
  { method: "patch", path: "/api/admin/takedowns/{id}", tag: "Admin · Legal", summary: "Update takedown status and notes", auth: P("takedown:manage"), body: v.takedownUpdate },

  // Telegram
  { method: "post", path: "/api/telegram/webhook", tag: "Telegram", summary: "Bot webhook (verified with X-Telegram-Bot-Api-Secret-Token)" },
];

const errorSchema = {
  type: "object",
  properties: {
    ok: { const: false },
    error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: {} }, required: ["code", "message"] },
  },
  required: ["ok", "error"],
};

function queryParams(s: ZodType | undefined) {
  if (!s) return [];
  const js = schemaOf(s) as { properties?: Record<string, Record<string, unknown>>; required?: string[] };
  return Object.entries(js.properties ?? {}).map(([name, schema]) => ({ name, in: "query", required: js.required?.includes(name) ?? false, schema }));
}

export function buildOpenApi(serverUrl: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const op of OPS) {
    const pathParams = [...op.path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } }));
    const responses: Record<string, unknown> = {
      [String(op.status ?? 200)]: { description: "Success", content: { "application/json": { schema: { type: "object", properties: { ok: { const: true }, data: {}, meta: { type: "object" } } } } } },
      "4XX": { description: "Client error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
    };
    if (op.auth) responses["401"] = { description: "Authentication required" };
    if (op.auth?.startsWith("perm:")) responses["403"] = { description: `Requires permission ${op.auth.slice(5)}` };
    const operation: Record<string, unknown> = {
      tags: [op.tag],
      summary: op.summary,
      parameters: [...pathParams, ...queryParams(op.query)],
      responses,
      ...(op.auth ? { security: [{ cookieAuth: [] }, { bearerAuth: [] }], ...(op.auth.startsWith("perm:") ? { "x-permission": op.auth.slice(5) } : {}) } : {}),
    };
    if (op.body) operation.requestBody = { required: true, content: { "application/json": { schema: schemaOf(op.body) } } };
    if (op.multipart)
      operation.requestBody = {
        required: true,
        content: { "multipart/form-data": { schema: { type: "object", properties: { file: { type: "string", format: "binary" }, purpose: { type: "string", enum: ["avatar", "media"] }, alt: { type: "string" } }, required: ["file"] } } },
      };
    paths[op.path] = { ...(paths[op.path] ?? {}), [op.method]: operation };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "ACHİ TV API",
      version: "1.0.0",
      description:
        "REST API of the ACHİ TV sports streaming platform. Responses use the envelope `{ ok, data, meta }` or `{ ok: false, error }`. State-changing requests from browsers must be same-origin (CSRF protection); API clients authenticate with a Bearer session token. Rate limits apply per IP and route.",
    },
    servers: [{ url: serverUrl }],
    tags: [...new Set(OPS.map((o) => o.tag))].map((name) => ({ name })),
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "achi_session" },
        bearerAuth: { type: "http", scheme: "bearer" },
      },
      schemas: { Error: errorSchema },
    },
    paths,
  };
}
