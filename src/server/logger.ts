import pino from "pino";

/**
 * Structured JSON logs (stdout). In production ship them with your log collector
 * (Docker logging driver, Loki/Promtail, Datadog agent...). Secrets are redacted.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: process.env.ACHI_SERVICE ?? "web" },
  redact: {
    paths: [
      "password",
      "*.password",
      "passwordHash",
      "*.passwordHash",
      "token",
      "*.token",
      "authorization",
      "*.authorization",
      "headers.cookie",
      "encryptedUrl",
      "*.encryptedUrl",
      "encryptedSecret",
      "*.encryptedSecret",
      "initData",
    ],
    censor: "[redacted]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
