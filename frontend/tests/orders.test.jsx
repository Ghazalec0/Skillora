import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";

describe("My orders page", () => {
  it("opens for the demo client and shows the orders (including a delivered one)", async () => {
    await mountApp("/orders", { name: "Demo User", email: "demo@skillora.com", role: "client" });
    await waitFor(() => expect(screen.getByText("Confirm delivery")).toBeTruthy(), { timeout: 3000 });
  });
  it("shows an empty message for a client with no orders", async () => {
    const u = { name: "New Client", email: "new@example.com", role: "client" };
    await mountApp("/orders", u, [{ ...u, pw: "Aa123456", ok: 1 }]);
    await waitFor(() => expect(screen.getByText(/You have no orders yet/)).toBeTruthy(), { timeout: 3000 });
  });
});
