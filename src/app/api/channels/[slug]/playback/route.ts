import { ok, route } from "@/server/http";
import { getAuth } from "@/server/auth/session";
import { viewerCountry } from "@/server/streams/playback";
import { authorizeChannelPlayback } from "@/server/services/channels";

/** Player URL for an authorized, verified 24/7 channel. 409 CHANNEL_OFFLINE drives the offline state. */
export const GET = route<{ slug: string }>(
  async (req, { params }) => {
    const user = await getAuth(req);
    const playback = await authorizeChannelPlayback({ slug: params.slug, user, country: viewerCountry(req) });
    return ok(playback, { headers: { "cache-control": "private, no-store" } });
  },
  { rateLimit: { name: "api:channel-playback", limit: 60, windowSeconds: 60 } },
);
