import { ok, route } from "@/server/http";
import { getAuth } from "@/server/auth/session";
import { authorizePlayback, viewerCountry } from "@/server/streams/playback";

/**
 * Returns a playable URL for one authorized source of a live event.
 * 409 EVENT_NOT_LIVE / NO_AUTHORIZED_SOURCE drive the player's empty states.
 */
export const GET = route<{ id: string }>(
  async (req, { params }) => {
    const user = await getAuth(req);
    const playback = await authorizePlayback({
      eventIdOrSlug: params.id,
      sourceId: req.nextUrl.searchParams.get("source"),
      user,
      country: viewerCountry(req),
      preview: req.nextUrl.searchParams.get("preview") === "1",
    });
    return ok(playback, { headers: { "cache-control": "private, no-store" } });
  },
  { rateLimit: { name: "api:playback", limit: 60, windowSeconds: 60 } },
);
