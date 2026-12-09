import { beforeEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { cardEvent, mockFetch, renderWithApp } from "./render";
import { EventCard } from "@/components/event/event-card";

describe("<EventCard>", () => {
  beforeEach(() => {
    mockFetch();
  });

  it("links to the event and shows both competitors", () => {
    renderWithApp(<EventCard event={cardEvent()} />);
    expect(screen.getByRole("link", { name: "Tashkent Eagles vs Khiva Wolves" })).toHaveAttribute("href", "/events/tashkent-eagles-vs-khiva-wolves");
    expect(screen.getAllByText("Tashkent Eagles").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Khiva Wolves").length).toBeGreaterThan(0);
  });

  it("shows the start time in the viewer's time zone", () => {
    renderWithApp(<EventCard event={cardEvent()} />, { timezone: "Europe/Istanbul" });
    expect(screen.getAllByText(/18:00/).length).toBeGreaterThan(0);
  });

  it("marks live events with a LIVE label", () => {
    renderWithApp(<EventCard event={cardEvent({ status: "LIVE" })} />);
    expect(screen.getAllByText(/live/i).length).toBeGreaterThan(0);
  });

  it("localizes status labels", () => {
    renderWithApp(<EventCard event={cardEvent({ status: "POSTPONED" })} />, { locale: "tr" });
    expect(screen.getByText(/ertelendi/i)).toBeInTheDocument();
  });

  it("uses a custom base path (Mini App)", () => {
    renderWithApp(<EventCard event={cardEvent()} href="/tg/events/tashkent-eagles-vs-khiva-wolves" />);
    expect(screen.getByRole("link", { name: "Tashkent Eagles vs Khiva Wolves" })).toHaveAttribute("href", "/tg/events/tashkent-eagles-vs-khiva-wolves");
  });
});
