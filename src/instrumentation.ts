/**
 * Runs once per Next.js server instance (Node.js runtime only).
 *  - TELEGRAM_BOT_MODE=webhook: registers the bot webhook, commands and Mini App button.
 *  - RUN_WORKER_IN_WEB=true: runs the notification/status worker inside the web process
 *    (for single-service hosting such as one Render web service; guarded by an advisory lock).
 * Both are skipped during `next build` and never block the server from starting.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.NODE_ENV === "test") return;

  if (process.env.TELEGRAM_BOT_MODE === "webhook" && process.env.TELEGRAM_BOT_TOKEN) {
    const { setupTelegramWebhook } = await import("./server/telegram-setup");
    void setupTelegramWebhook();
  }

  if (process.env.RUN_WORKER_IN_WEB === "true") {
    const { startWorkerLoop } = await import("./worker/runner");
    void startWorkerLoop().catch((err) => console.error("embedded worker failed to start", err));
  }
}
