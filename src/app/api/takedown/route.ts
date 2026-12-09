import { ok, parseBody, route } from "@/server/http";
import { takedownSchema } from "@/server/validation";
import { createTakedown } from "@/server/services/content";

export const POST = route(
  async (req) => {
    const input = await parseBody(req, takedownSchema);
    const t = await createTakedown(input);
    return ok({ id: t.id, status: t.status }, { status: 201 });
  },
  { rateLimit: { name: "api:takedown", limit: 5, windowSeconds: 3600 } },
);
