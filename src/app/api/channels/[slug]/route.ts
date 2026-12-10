import { Errors, ok, route } from "@/server/http";
import { getPublicChannel } from "@/server/services/channels";
import { requestLocale } from "@/server/request";

export const GET = route<{ slug: string }>(async (req, { params }) => {
  const channel = await getPublicChannel(params.slug, requestLocale(req));
  if (!channel) throw Errors.notFound("Channel not found");
  return ok(channel);
});
