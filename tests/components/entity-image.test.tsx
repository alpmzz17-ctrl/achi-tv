import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EntityImage, entityInitials } from "@/components/entity-image";

describe("EntityImage", () => {
  it("shows the image with the entity name as alt text", () => {
    render(<EntityImage src="https://r2.thesportsdb.com/a.png" name="Arsenal" />);
    expect(screen.getByRole("img", { name: "Arsenal" })).toHaveAttribute("src", "https://r2.thesportsdb.com/a.png");
  });

  it("falls back to the same initials placeholder when the image fails to load", () => {
    const { container } = render(<EntityImage src="https://cdn.example/broken.png" name="Tottenham Hotspur" />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("[data-entity-image]")).toHaveAttribute("data-entity-image", "placeholder");
    expect(container.textContent).toBe("TH");
  });

  it("uses the short name when there is one", () => {
    expect(entityInitials("Samarkand Lions", "SAM")).toBe("SAM");
    expect(entityInitials("Laylo Rashidova")).toBe("LR");
    expect(entityInitials("Olympiacos")).toBe("OLY");
    render(<EntityImage src={null} name="Bukhara Falcons" shortName="BUK" />);
    expect(screen.getByLabelText("Bukhara Falcons")).toHaveTextContent("BUK");
  });
});
