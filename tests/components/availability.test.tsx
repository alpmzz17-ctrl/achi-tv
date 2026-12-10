import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventAvailability } from "@/components/event/availability";
import { getDictionary } from "@/lib/i18n";

describe("<EventAvailability>", () => {
  const t = getDictionary("en");

  it("states each video state honestly", () => {
    const { rerender } = render(<EventAvailability event={{ video: "AVAILABLE", liveData: true }} t={t} attribution="TheSportsDB" />);
    expect(screen.getByText("Authorized video available")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText(/TheSportsDB/)).toBeInTheDocument();

    rerender(<EventAvailability event={{ video: "PENDING", liveData: false }} t={t} />);
    expect(screen.getByText("Video integration awaiting credentials")).toBeInTheDocument();
    expect(screen.getByText(/credentials or licence are not active yet/)).toBeInTheDocument();
    expect(screen.getByText("Not connected")).toBeInTheDocument();

    rerender(<EventAvailability event={{ video: "NONE", liveData: false }} t={t} />);
    expect(screen.getByText("Broadcast unavailable")).toBeInTheDocument();
  });

  it("is translated in every locale", () => {
    const ru = getDictionary("ru");
    render(<EventAvailability event={{ video: "PENDING", liveData: true }} t={ru} />);
    expect(screen.getByText("Видеоинтеграция ожидает учётные данные")).toBeInTheDocument();
  });
});
