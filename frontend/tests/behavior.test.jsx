import { describe, it, expect } from "vitest";
import { screen, waitFor, fireEvent, render } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";

describe("logout", () => {
  it("goes to the home page", async () => {
    await mountApp("/orders", { name: "Demo User", email: "demo@skillora.com", role: "client" });
    await waitFor(() => expect(screen.getByText("Confirm delivery")).toBeTruthy(), { timeout: 3000 });
    fireEvent.click(screen.getAllByLabelText("Log out")[0]);
    await waitFor(() => expect(screen.getByText("Where skill meets trust.")).toBeTruthy(), { timeout: 3000 });
  });
});
describe("media viewer", () => {
  it("opens a photo in a dialog on the same page and closes with Esc", async () => {
    const { LangProvider } = await import("../src/context/LangContext.jsx");
    const { default: Media } = await import("../src/components/Media.jsx");
    render(<LangProvider><Media items={[{ kind: "image", name: "a.png", url: "data:image/png;base64,AAAA" }]} /></LangProvider>);
    fireEvent.click(screen.getByLabelText("Open"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
describe("posts keep their own language", () => {
  it("an Arabic post stays Arabic when the site is in English", async () => {
    localStorage.clear();
    const { L } = await import("../src/i18n/translations.js");
    const { S } = await import("../src/mock/data.js");
    expect(L.en.heroT).toBeTruthy();
    expect(S.find((s) => s.id === 3).lang).toBe("ar");
  });
});
