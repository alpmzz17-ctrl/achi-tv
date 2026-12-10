import { ok, parseBody, route } from "@/server/http";
import { getAuth } from "@/server/auth/session";
import { playbackErrorSchema } from "@/server/validation";
import { recordChannelError } from "@/server/services/channels";

/** Player-reported failures of a channel, shown on its stream source in the admin panel. */
export const POST = route<{ slug: string }>(
  async (req, { params }) => {
    const input = await parseBody(req, playbackErrorSchema);
    const user = await getAuth(req);
    const recorded = await recordChannelError(params.slug, { userId: user?.id, code: input.code, message: input.message, userAgent: req.headers.get("user-agent") });
    return ok({ recorded }, { status: 202 });
  },
  { rateLimit: { name: "api:playback-error", limit: 20, windowSeconds: 60 } },
);
