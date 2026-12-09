import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy.
 * - telegram.org: Mini App SDK + Login Widget script; oauth.telegram.org: Login Widget iframe.
 * - media/connect `https:`: authorized HLS sources live on admin-configured provider hosts.
 * - frame-ancestors: the Mini App is embedded by Telegram web clients; the rest of the site is not framable.
 */
function csp(frameAncestors: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://telegram.org${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' blob: https:",
    `connect-src 'self' https:${isDev ? " ws: http://localhost:*" : ""}`,
    "frame-src https://oauth.telegram.org",
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

function imageRemotePatterns() {
  const patterns: NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> = [
    { protocol: "https", hostname: "t.me" },
    { protocol: "https", hostname: "*.telegram.org" },
  ];
  const publicUrl = process.env.S3_PUBLIC_URL;
  if (publicUrl) {
    try {
      const u = new URL(publicUrl);
      patterns.push({ protocol: u.protocol.replace(":", "") as "http" | "https", hostname: u.hostname, port: u.port });
    } catch {
      /* ignore invalid value; env validation reports it at runtime */
    }
  }
  return patterns;
}

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image; hosts like Render use `next start`.
  output: process.env.NEXT_OUTPUT_STANDALONE === "true" ? "standalone" : undefined,
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["@node-rs/argon2", "sharp", "pino", "ioredis", "pg", "@prisma/adapter-pg"],
  images: {
    remotePatterns: imageRemotePatterns(),
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        // Everything except the Mini App and the admin area (each has its own rule below).
        source: "/((?!tg(?:/|$)|admin(?:/|$)).*)",
        headers: [...commonHeaders, { key: "Content-Security-Policy", value: csp("'self'") }, { key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        // Telegram Mini App: Telegram web clients embed it in an iframe, so no X-Frame-Options here;
        // CSP frame-ancestors limits embedding to Telegram's own origins.
        source: "/tg/:path*",
        headers: [...commonHeaders, { key: "Content-Security-Policy", value: csp("'self' https://web.telegram.org https://*.telegram.org") }],
      },
      {
        source: "/admin/:path*",
        headers: [...commonHeaders, { key: "Content-Security-Policy", value: csp("'none'") }, { key: "X-Frame-Options", value: "DENY" }, { key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
