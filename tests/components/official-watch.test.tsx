import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithApp } from "./render";
import { OfficialWatch } from "@/components/event/official-watch";

describe("OfficialWatch", () => {
  it("links to the rights holder's platform in a new tab and says it is external", () => {
    renderWithApp(<OfficialWatch links={[{ platform: "ufc-fight-pass-uz", name: "UFC Fight Pass Uzbekistan", url: "https://fightpass.uz/", access: "SUBSCRIPTION", territories: ["UZ"] }]} />);
    const link = screen.getByRole("link", { name: /UFC Fight Pass Uzbekistan/ });
    expect(link).toHaveAttribute("href", "https://fightpass.uz/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(link).toHaveTextContent("subscription");
    expect(screen.getByText(/does not play this broadcast/)).toBeInTheDocument();
  });

  it("renders nothing without links", () => {
    renderWithApp(<OfficialWatch links={[]} />);
    expect(screen.queryByTestId("official-watch")).toBeNull();
  });

  it("is translated", () => {
    renderWithApp(<OfficialWatch links={[{ platform: "zor-tv", name: "ZO'R TV", url: "https://www.youtube.com/channel/UCisKdSbTsPt16yGuN4iNgrA/live", access: "FREE", territories: ["UZ"] }]} />, { locale: "uz" });
    expect(screen.getByText("Rasmiy platformada koʻrish")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ZO'R TV/ })).toHaveTextContent("bepul");
  });
});
