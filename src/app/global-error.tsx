"use client";

/** Last-resort boundary (renders without the root layout, so no providers or fonts). */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="uz">
      <body style={{ background: "#04060b", color: "#f3f6fc", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <p style={{ fontWeight: 800, letterSpacing: "0.1em" }}>ACHİ TV</p>
          <h1 style={{ fontSize: 22 }}>Something went wrong · Xatolik yuz berdi · Bir hata oluştu</h1>
          <button onClick={reset} style={{ marginTop: 16, background: "#2f7bff", color: "white", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 600, cursor: "pointer" }}>
            Retry
          </button>
        </div>
      </body>
    </html>
  );
}
