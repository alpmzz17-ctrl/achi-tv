/** Admin date formatting in an explicit time zone, so server render and client hydration agree. */
export function formatDateTime(iso: string | Date | null | undefined, timeZone: string, withTime = true) {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleString("en-GB", withTime ? { dateStyle: "medium", timeStyle: "short", timeZone } : { dateStyle: "medium", timeZone });
  } catch {
    return d.toISOString().slice(0, withTime ? 16 : 10).replace("T", " ") + " UTC";
  }
}
