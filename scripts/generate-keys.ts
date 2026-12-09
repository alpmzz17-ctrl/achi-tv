/** Prints fresh secrets for .env. Never reuse development values in production. */
import { randomBytes } from "node:crypto";

console.log(`ENCRYPTION_KEY=${randomBytes(32).toString("base64")}`);
console.log(`PLAYBACK_SIGNING_SECRET=${randomBytes(48).toString("base64url")}`);
console.log(`TELEGRAM_WEBHOOK_SECRET=${randomBytes(24).toString("hex")}`);
