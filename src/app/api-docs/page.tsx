import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SwaggerView } from "./swagger-view";

export const metadata: Metadata = { title: "API documentation" };

export default function ApiDocsPage() {
  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="border-b border-neutral-200 bg-ink-950 text-fg">
        <div className="container-page flex h-14 items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-fg/80 hover:text-white">
            <ArrowLeft className="size-4" />
            ACHİ TV
          </Link>
          <a href="/api/openapi.json" className="text-sm font-semibold text-accent-300 hover:text-accent-400">
            openapi.json
          </a>
        </div>
      </div>
      <SwaggerView />
    </div>
  );
}
