import { ok, parseBody, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { subscribeSchema } from "@/server/validation";
import { listSubscriptions, subscribe, unsubscribe } from "@/server/services/notifications";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const subs = await listSubscriptions(user.id);
  return ok(
    subs.map((s) => ({
      id: s.id,
      targetType: s.targetType,
      targetId: s.eventId ?? s.sportId ?? s.teamId ?? s.athleteId ?? s.competitionId,
    })),
  );
});

export const POST = route(
  async (req) => {
    const user = await requireUser(req);
    const { targetType, targetId } = await parseBody(req, subscribeSchema);
    const s = await subscribe(user.id, targetType, targetId);
    return ok({ id: s.id, targetType, targetId }, { status: 201 });
  },
  { rateLimit: { name: "api:subscribe", limit: 60, windowSeconds: 60 } },
);

export const DELETE = route(async (req) => {
  const user = await requireUser(req);
  const { targetType, targetId } = await parseBody(req, subscribeSchema);
  await unsubscribe(user.id, targetType, targetId);
  return ok({ unsubscribed: true });
});
