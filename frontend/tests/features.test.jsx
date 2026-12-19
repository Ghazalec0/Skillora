import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";

const MONA = { name: "Mona Adel", email: "talent@skillora.com", role: "talent", tstatus: "approved" };
const fresh = async () => { vi.resetModules(); localStorage.clear(); sessionStorage.clear(); const a = await import("../src/api/auth.js"); await a.auth.me(); return { api: (await import("../src/api/index.js")).api, auth: a.auth, utils: await import("../src/utils.js") }; };

describe("commission tiers", () => {
  it("20% under 1000, 15% from 1000 to 4999, 10% from 5000", async () => {
    const { utils } = await fresh();
    expect(utils.commissionOf(500)).toBe(100); expect(utils.commissionOf(1000)).toBe(150); expect(utils.commissionOf(4999)).toBe(750); expect(utils.commissionOf(5000)).toBe(500);
  });
});
describe("orders rules", () => {
  it("the first payment must be at least 25%, and a paid order cannot be cancelled", async () => {
    const { api } = await fresh();
    await expect(api.payOrder(2, 100)).rejects.toThrow("errDeposit");   // order 2 costs 9000, minimum 2250
    await expect(api.orderAction(4, "cancel")).rejects.toThrow("errPerm"); // order 4 is already paid
    await api.payOrder(2, 2250);
    const o = await api.order(2); expect(o.status).toBe("in_escrow"); expect(o.paid).toBe(2250);
  });
  it("a revision request puts the order back in progress with the note", async () => {
    const { api } = await fresh();
    await api.reviseOrder(1, "Make the logo bigger");
    const o = await api.order(1); expect(o.status).toBe("in_escrow"); expect(o.revision.text).toBe("Make the logo bigger");
  });
});
describe("ratings and profiles", () => {
  it("shows the received ratings and a profile exists for every post author", async () => {
    const { api } = await fresh();
    const p = await api.profileOf("talent@skillora.com"); expect(p.stats.count).toBe(3); expect(p.posts.length).toBeGreaterThan(0);
    const feed = await api.feed({}); for (const i of feed) await expect(api.profileOf(i.by)).resolves.toBeTruthy();
  });
});
describe("timeline (Skillora Deals)", () => {
  it("shows 7 posts per page with page buttons", async () => {
    await mountApp("/timeline", null);
    await waitFor(() => expect(document.querySelectorAll("article.post").length).toBe(7), { timeout: 3000 });
    expect(screen.getByLabelText("Next page")).toBeTruthy();
  });
  it("the author name opens the author's profile", async () => {
    await mountApp("/timeline", null);
    await waitFor(() => expect(document.querySelector(".pname")).toBeTruthy(), { timeout: 3000 });
    fireEvent.click(document.querySelector(".pname"));
    await waitFor(() => expect(screen.getByText("Reviews")).toBeTruthy(), { timeout: 3000 });
  });
  it("an Arabic post can be translated while the site is in English", async () => {
    await mountApp("/timeline", null);
    await waitFor(() => expect(screen.getAllByText("See translation").length).toBeGreaterThan(0), { timeout: 3000 });
  });
  it("the owner can delete their post (with a confirm dialog)", async () => {
    await mountApp("/timeline", MONA);
    await waitFor(() => expect(screen.getAllByText("Delete").length).toBeGreaterThan(0), { timeout: 3000 });
    const btn = screen.getAllByText("Delete")[0], title = btn.closest("article").querySelector("h3").textContent;
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("alertdialog")).toBeTruthy());
    fireEvent.click(screen.getByText("Yes, delete"));
    await waitFor(() => expect(screen.queryByText(title)).toBeNull(), { timeout: 3000 });
  });
});
describe("site footer", () => {
  it.each(["/explore", "/gallery"])("shows the footer on %s", async (path) => {
    await mountApp(path, null);
    expect(screen.getByRole("contentinfo")).toBeTruthy();
  });
});
describe("my orders (demo client)", () => {
  it("uses a vertical stepper and the Contact the Talent button", async () => {
    await mountApp("/orders", { name: "Demo User", email: "demo@skillora.com", role: "client" });
    await waitFor(() => expect(document.querySelector("ol.vs")).toBeTruthy(), { timeout: 3000 });
    expect(screen.getAllByText(/Contact the Talent/).length).toBeGreaterThan(0);
  });
});
