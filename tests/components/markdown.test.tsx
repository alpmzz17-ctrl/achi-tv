import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Markdown } from "@/components/markdown";

describe("<Markdown>", () => {
  it("renders headings, paragraphs, lists, bold and links", () => {
    render(<Markdown source={"## Terms\n\nIntro with **bold** text.\n\n- first\n- second [contact](mailto:legal@achi.example)\n\n### Details\nSee [schedule](/schedule)."} />);
    expect(screen.getByRole("heading", { level: 2, name: "Terms" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Details" })).toBeInTheDocument();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "contact" })).toHaveAttribute("href", "mailto:legal@achi.example");
    expect(screen.getByRole("link", { name: "schedule" })).not.toHaveAttribute("target");
  });

  it("opens external links safely in a new tab", () => {
    render(<Markdown source="[League](https://league.example)" />);
    const a = screen.getByRole("link", { name: "League" });
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("never renders raw HTML or javascript: links", () => {
    const { container } = render(<Markdown source={'<img src=x onerror="alert(1)"> [click](javascript:alert(1)) <script>bad()</script>'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("<img");
  });
});
