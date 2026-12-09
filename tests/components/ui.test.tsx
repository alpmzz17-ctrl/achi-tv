import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch } from "@/components/ui/form";
import { HealthBadge, StatusBadge } from "@/components/ui/badge";
import { ViewsChart } from "@/components/admin/views-chart";

describe("UI primitives", () => {
  it("disables a loading button and keeps its label", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const btn = screen.getByRole("button", { name: /save/i });
    expect(btn).toBeDisabled();
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("toggles a switch and exposes its state to assistive technology", async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <Switch checked={on} onChange={setOn} label="Published" />;
    }
    render(<Harness />);
    const sw = screen.getByRole("switch");
    expect(sw).toHaveAttribute("aria-checked", "false");
    await userEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
  });

  it("associates field errors with the input", () => {
    render(
      <Field label="Email" htmlFor="email" error="Invalid email">
        <Input id="email" />
      </Field>,
    );
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByText("Invalid email")).toBeInTheDocument();
  });

  it("labels statuses with text, not colour alone", () => {
    render(
      <>
        <StatusBadge status="LIVE" label="LIVE" />
        <StatusBadge status="POSTPONED" label="Postponed" />
        <HealthBadge health="OFFLINE" label="Offline" />
      </>,
    );
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    expect(screen.getByText("Postponed")).toBeInTheDocument();
    expect(screen.getByText("Offline")).toBeInTheDocument();
  });
});

describe("<ViewsChart>", () => {
  it("shows an honest empty state when there are no views", () => {
    render(<ViewsChart data={[]} />);
    expect(screen.getByText(/no views recorded/i)).toBeInTheDocument();
  });

  it("renders 30 days with an accessible data table", () => {
    const today = new Date().toISOString().slice(0, 10);
    render(<ViewsChart data={[{ day: today, views: 12 }]} />);
    expect(screen.getByRole("img", { name: /12 in total/ })).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(31); // header + 30 days
    expect(screen.getByRole("cell", { name: "12" })).toBeInTheDocument();
  });
});
