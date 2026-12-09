import { NextResponse } from "next/server";
import { buildOpenApi } from "@/server/openapi";
import { env } from "@/server/env";

let doc: ReturnType<typeof buildOpenApi> | null = null;

export function GET() {
  doc ??= buildOpenApi(env().APP_URL);
  return NextResponse.json(doc, { headers: { "cache-control": "public, max-age=300" } });
}
