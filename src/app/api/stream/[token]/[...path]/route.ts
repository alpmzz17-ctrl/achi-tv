import { fail, toApiError } from "@/server/http";
import { isPlaylist, resolveProxyTarget, rewritePlaylist } from "@/server/streams/proxy";
import { logger } from "@/server/logger";

export const dynamic = "force-dynamic";

/**
 * HLS proxy for HLS_PROXY sources. The signed token in the path authorizes one source of one
 * event for a limited time. Playlists are rewritten so every segment also goes through here;
 * the upstream URL (and any credentials in it) never reaches the browser.
 */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; path: string[] }> }) {
  try {
    const { token, path } = await ctx.params;
    const url = new URL(req.url);
    const { target } = await resolveProxyTarget(token, path, url.searchParams.get("u"));
    const upstream = await fetch(target, {
      headers: { "user-agent": "ACHI-TV-Proxy/1.0", ...(req.headers.get("range") ? { range: req.headers.get("range")! } : {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (!upstream.ok && upstream.status !== 206) {
      return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
    }
    const contentType = upstream.headers.get("content-type");
    if (isPlaylist(contentType, target)) {
      const body = await upstream.text();
      const rewritten = rewritePlaylist(body, target, `/api/stream/${token}`);
      return new Response(rewritten, {
        headers: { "content-type": "application/vnd.apple.mpegurl", "cache-control": "no-store", "x-content-type-options": "nosniff" },
      });
    }
    const headers = new Headers({ "content-type": contentType ?? "application/octet-stream", "cache-control": "private, max-age=30" });
    for (const h of ["content-length", "content-range", "accept-ranges"]) {
      const v = upstream.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (err) {
    const e = toApiError(err);
    if (e.status >= 500) logger.error({ err }, "stream proxy failure");
    return fail(e);
  }
}
