import { Errors, ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { adapterFor } from "@/server/streams/providers";

/**
 * Admin playback test: the same playback URL the public player would receive, so an editor can
 * watch the source before (or while) it is attached to an event. Requires streams:write.
 */
export const GET = route<{ id: string }>(
  async (req, { params }) => {
    await requirePermission(req, "streams:write");
    const source = await prisma.streamSource.findUnique({ where: { id: params.id }, include: { events: { select: { eventId: true }, take: 1 } } });
    if (!source) throw Errors.notFound("Stream source not found");
    const adapter = adapterFor(source.kind);
    if (source.kind === "HLS_PROXY") throw Errors.conflict("Proxied sources can be tested from a linked event page only");
    try {
      const { url } = adapter.playbackUrl(source, { eventId: source.events[0]?.eventId ?? "admin-preview" });
      return ok({ player: adapter.player, url, providerName: source.providerName });
    } catch (err) {
      throw Errors.unprocessable((err as Error).message.slice(0, 200));
    }
  },
  { rateLimit: { name: "admin:stream-preview", limit: 30, windowSeconds: 60 } },
);
