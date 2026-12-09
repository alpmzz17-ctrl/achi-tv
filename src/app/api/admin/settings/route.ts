import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { settingsInput } from "@/server/validation";
import { saveSettings, siteSettings } from "@/server/services/content";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "content:write");
  return ok(await siteSettings());
});

export const PUT = route(async (req) => {
  const input = await parseBody(req, settingsInput);
  // homepage content is editorial; platform-wide policy needs settings:write
  const needsSettings = input.playbackRequireAuth !== undefined || input.contactEmail !== undefined || input.socialLinks !== undefined;
  const user = await requirePermission(req, needsSettings ? "settings:write" : "content:write");
  return ok(await saveSettings(input, actor(user, req)));
});
