import { vi } from "vitest";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AppProviders } from "@/components/providers";
import type { Locale } from "@/lib/i18n/config";
import type { EventCardDTO, MeDTO } from "@/lib/types";

export const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

/** Renders inside the real app providers (i18n, session, toasts). */
export function renderWithApp(ui: ReactElement, opts: { locale?: Locale; user?: MeDTO | null; timezone?: string } = {}) {
  return render(
    <AppProviders locale={opts.locale ?? "en"} timezone={opts.timezone ?? "Asia/Tashkent"} user={opts.user ?? null}>
      {ui}
    </AppProviders>,
  );
}

export function mockFetch(handler: (url: string, init?: RequestInit) => unknown = () => ({ ok: true, data: [] })) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = handler(String(input), init);
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function cardEvent(overrides: Partial<EventCardDTO> = {}): EventCardDTO {
  return {
    id: "evt_1",
    slug: "tashkent-eagles-vs-khiva-wolves",
    title: "Tashkent Eagles vs Khiva Wolves",
    status: "SCHEDULED",
    startsAt: "2026-12-12T15:00:00.000Z",
    endsAt: null,
    timezone: "Asia/Tashkent",
    sport: { id: "sp_1", slug: "football", name: "Football", icon: "football", accent: "#2F7BFF" },
    competition: { id: "c_1", slug: "sample-league", name: "Sample League", shortName: null },
    imageUrl: null,
    participants: [
      { side: "HOME", name: "Tashkent Eagles", shortName: "TAS", logoUrl: null, score: null, teamId: "t1", athleteId: null, country: null },
      { side: "AWAY", name: "Khiva Wolves", shortName: "KHI", logoUrl: null, score: null, teamId: "t2", athleteId: null, country: null },
    ],
    isFeatured: false,
    viewCount: 0,
    hasStream: true,
    video: "AVAILABLE",
    liveData: false,
    officialWatch: [],
    ...overrides,
  };
}
