import { ok, parseBody, route } from "@/server/http";
import { getAuth } from "@/server/auth/session";
import { playbackErrorSchema } from "@/server/validation";
import { recordPlaybackError } from "@/server/streams/playback";
import { prisma } from "@/server/db";

/** Player-reported playback failures, surfaced in the admin streaming monitor. */
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, playbackErrorSchema);
    const user = await getAuth(req);
    const event = await prisma.event.findFirst({ where: { OR: [{ id: params.id }, { slug: params.id }] }, select: { id: true } });
    if (event) {
      await recordPlaybackError({ eventId: event.id, eventStreamId: input.sourceId, userId: user?.id, code: input.code, message: input.message, userAgent: req.headers.get("user-agent") });
    }
    return ok({ recorded: Boolean(event) }, { status: 202 });
  },
  { rateLimit: { name: "api:playback-error", limit: 20, windowSeconds: 60 } },
);
