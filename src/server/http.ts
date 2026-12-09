import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType, z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { env } from "./env";
import { logger } from "./logger";
import { rateLimit } from "./rate-limit";

/**
 * Consistent API envelope:
 *   success → { ok: true, data, meta? }
 *   failure → { ok: false, error: { code, message, details? } }
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const Errors = {
  badRequest: (message = "Bad request", details?: unknown) => new ApiError(400, "BAD_REQUEST", message, details),
  unauthorized: (message = "Authentication required") => new ApiError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have permission to perform this action") => new ApiError(403, "FORBIDDEN", message),
  notFound: (message = "Not found") => new ApiError(404, "NOT_FOUND", message),
  conflict: (message = "Conflict", details?: unknown) => new ApiError(409, "CONFLICT", message, details),
  unprocessable: (message = "Validation failed", details?: unknown) => new ApiError(422, "VALIDATION_ERROR", message, details),
  tooMany: (message = "Too many requests") => new ApiError(429, "RATE_LIMITED", message),
  unavailable: (message = "Service unavailable") => new ApiError(503, "UNAVAILABLE", message),
};

export function ok<T>(data: T, init?: { status?: number; meta?: Record<string, unknown>; headers?: HeadersInit }) {
  return NextResponse.json(
    { ok: true, data, ...(init?.meta ? { meta: init.meta } : {}) },
    { status: init?.status ?? 200, headers: init?.headers },
  );
}

export function fail(err: ApiError) {
  return NextResponse.json(
    { ok: false, error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
    { status: err.status },
  );
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof ZodError) {
    return Errors.unprocessable(
      "Validation failed",
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return Errors.conflict("A record with these values already exists", { target: err.meta?.target });
    if (err.code === "P2025") return Errors.notFound();
    if (err.code === "P2003") return Errors.conflict("The record is referenced by other data");
  }
  return new ApiError(500, "INTERNAL_ERROR", "Something went wrong");
}

export function clientIp(req: Request): string {
  if (env().TRUST_PROXY) {
    const fwd = req.headers.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]!.trim();
    const real = req.headers.get("x-real-ip");
    if (real) return real;
  }
  return req.headers.get("x-real-ip") ?? "local";
}

/**
 * CSRF defence for cookie-authenticated, state-changing requests: the Origin (or Referer)
 * must match the app origin. Bearer-token requests (Telegram Mini App) are not CSRF-able.
 * Session cookies are also SameSite=Lax.
 */
export function assertSameOrigin(req: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  if (req.headers.get("authorization")?.startsWith("Bearer ")) return;
  const origin = req.headers.get("origin") ?? (req.headers.get("referer") ? new URL(req.headers.get("referer")!).origin : null);
  if (!origin) {
    // Non-browser clients (curl, server-to-server) send no Origin; they carry no ambient cookies of a victim.
    if (!req.headers.get("cookie")) return;
    throw Errors.forbidden("Missing request origin");
  }
  const allowed = new Set<string>([new URL(env().APP_URL).origin]);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
    allowed.add(`${proto}://${host}`);
  }
  if (!allowed.has(origin)) throw Errors.forbidden("Cross-origin request blocked");
}

type RouteOptions = {
  /** requests per window per client IP */
  rateLimit?: { name: string; limit: number; windowSeconds: number };
};

type Ctx<P> = { params: Promise<P> };

/** Wraps a route handler with origin checks, rate limiting and uniform error handling. */
export function route<P = Record<string, string>>(
  handler: (req: NextRequest, ctx: { params: P }) => Promise<Response>,
  options: RouteOptions = {},
) {
  return async (req: NextRequest, ctx: Ctx<P>): Promise<Response> => {
    try {
      assertSameOrigin(req);
      if (options.rateLimit) {
        const { name, limit, windowSeconds } = options.rateLimit;
        const r = await rateLimit(`${name}:${clientIp(req)}`, limit, windowSeconds);
        if (!r.allowed) {
          const res = fail(Errors.tooMany());
          res.headers.set("Retry-After", String(Math.ceil((r.resetAt - Date.now()) / 1000)));
          return res;
        }
      }
      const params = ctx?.params ? await ctx.params : ({} as P);
      return await handler(req, { params });
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status >= 500) logger.error({ err, path: req.nextUrl?.pathname }, "unhandled API error");
      return fail(apiErr);
    }
  };
}

export async function parseBody<S extends ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw Errors.badRequest("Request body must be valid JSON");
  }
  return schema.parse(json);
}

export function parseQuery<S extends ZodType>(req: NextRequest, schema: S): z.infer<S> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
