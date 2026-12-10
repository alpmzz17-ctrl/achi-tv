import { ok, route } from "@/server/http";
import { recordChannelPlay } from "@/server/services/channels";

/** Sent by the player once playback has actually started. */
export const POST = route<{ slug: string }>(
  async (_req, { params }) => ok({ recorded: await recordChannelPlay(params.slug) }, { status: 202 }),
  { rateLimit: { name: "api:channel-view", limit: 30, windowSeconds: 60 } },
);
