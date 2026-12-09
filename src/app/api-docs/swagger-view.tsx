"use client";

import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";

const SwaggerUI = dynamic(() => import("swagger-ui-react"), { ssr: false, loading: () => <p className="p-8 text-sm text-neutral-500">Loading…</p> });

export function SwaggerView() {
  return (
    <div className="container-page py-4">
      <SwaggerUI url="/api/openapi.json" docExpansion="list" deepLinking tryItOutEnabled={false} />
    </div>
  );
}
