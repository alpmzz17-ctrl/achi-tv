import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch, renderWithApp } from "./render";
import { TakedownForm } from "@/components/takedown-form";

describe("<TakedownForm>", () => {
  it("requires the sworn statement before submitting and posts the notice", async () => {
    const fetch = mockFetch((url) => (url.includes("/api/takedown") ? { ok: true, data: { id: "td_1" } } : { ok: true, data: [] }));
    renderWithApp(<TakedownForm />);
    const user = userEvent.setup();

    const field = (id: string) => document.getElementById(id) as HTMLInputElement;
    await user.type(field("td-name"), "Rights Owner");
    await user.type(field("td-email"), "legal@rights.example");
    await user.type(field("td-holder"), "Sample League");
    await user.type(field("td-url"), "https://achi.example/events/final");
    await user.type(field("td-desc"), "This broadcast is not licensed for distribution in any territory.");

    const submit = screen.getByRole("button", { name: /submit|send/i });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/takedown", expect.objectContaining({ method: "POST" })));
    const call = fetch.mock.calls.find(([u]) => String(u) === "/api/takedown")!;
    expect(JSON.parse(String(call[1]!.body))).toMatchObject({ name: "Rights Owner", rightsHolder: "Sample League", sworn: true });
  });
});
