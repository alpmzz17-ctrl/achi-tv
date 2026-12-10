"use client";

import { useMemo, useState } from "react";
import { LOCALE_LABELS } from "@/lib/i18n/config";
import { useAdminT } from "./admin-i18n";

/**
 * Daily views, last 30 days (single series → no legend; the panel title names it).
 * Thin bars with 4px rounded data-ends on a recessive baseline, a 2px gap between bars,
 * per-bar hover tooltip with hit targets wider than the mark, and a table view for screen readers.
 */
export function ViewsChart({ data }: { data: { day: string; views: number }[] }) {
  const { at, locale } = useAdminT();
  const intl = locale === "uz" ? "en-GB" : LOCALE_LABELS[locale].intl;
  const days = useMemo(() => {
    const map = new Map(data.map((d) => [d.day, d.views]));
    const out: { day: string; views: number }[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
      const key = d.toISOString().slice(0, 10);
      out.push({ day: key, views: map.get(key) ?? 0 });
    }
    return out;
  }, [data]);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.views));
  const total = days.reduce((s, d) => s + d.views, 0);
  const W = 600;
  const H = 160;
  const slot = W / days.length;
  const barW = Math.max(2, slot - 2);
  const label = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(intl, { day: "numeric", month: "short", timeZone: "UTC" });

  if (total === 0) return <p className="py-10 text-center text-sm text-muted">{at("No views recorded in the last 30 days.")}</p>;

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H + 20}`} className="h-48 w-full" role="img" aria-label={at("Daily views over the last 30 days, {total} in total", { total })} onMouseLeave={() => setHover(null)}>
          <line x1={0} x2={W} y1={H} y2={H} stroke="var(--color-line-strong)" strokeWidth={1} />
          <text x={0} y={10} className="fill-subtle text-[10px]">
            {max}
          </text>
          {days.map((d, i) => {
            const h = d.views ? Math.max(3, (d.views / max) * (H - 18)) : 0;
            const x = i * slot + (slot - barW) / 2;
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" />
                {h > 0 ? (
                  <path
                    d={`M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + barW - r} Q${x + barW},${H - h} ${x + barW},${H - h + r} V${H} Z`}
                    fill={hover === null || hover === i ? "var(--color-accent)" : "rgb(47 123 255 / 0.45)"}
                  />
                ) : null}
              </g>
            );
          })}
          {[0, 14, 29].map((i) => (
            <text key={i} x={i * slot + slot / 2} y={H + 15} textAnchor={i === 0 ? "start" : i === 29 ? "end" : "middle"} className="fill-subtle text-[10px]">
              {label(days[i]!.day)}
            </text>
          ))}
        </svg>
        {hover !== null ? (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md bg-ink-700 px-2.5 py-1.5 text-xs shadow-[var(--shadow-pop)]"
            style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
          >
            <p className="text-muted">{label(days[hover]!.day)}</p>
            <p className="font-semibold tabular-nums text-white">{at("{n} views", { n: days[hover]!.views.toLocaleString(intl) })}</p>
          </div>
        ) : null}
      </div>
      <table className="sr-only">
        <caption>{at("Daily views (30 days)")}</caption>
        <thead>
          <tr>
            <th>{at("Day")}</th>
            <th>{at("Views")}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{d.day}</td>
              <td>{d.views}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
