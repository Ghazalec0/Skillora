import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";

const fresh = async () => { vi.resetModules(); localStorage.clear(); sessionStorage.clear(); const auth = (await import("../src/api/auth.js")).auth; const { api } = await import("../src/api/index.js"); return { api, auth }; };

describe("job status visibility", () => {
  it("a dispute is shown only to the admin, the job's client and the hired talent", async () => {
    const { api, auth } = await fresh();
    await auth.login("ahmed@mail.com", "x").catch(() => {}); // unknown user: still a visitor
    expect((await api.job(6)).status).toBe("in_progress");           // visitor
    expect((await api.jobs({ status: "disputed" })).length).toBe(0);
    await auth.login("demo@skillora.com", "Demo1234");               // client of job 4 (disputed), not of job 6
    expect((await api.job(4)).status).toBe("disputed");
    expect((await api.job(6)).status).toBe("in_progress");
    expect((await api.job(6)).dispute).toBeUndefined();
    await auth.logout(); await auth.login("admin@skillora.com", "Demo1234");
    expect((await api.job(6)).status).toBe("disputed");
  });
});
describe("admin all orders", () => {
  it("each order knows if its post still exists and who the people are", async () => {
    const { api, auth } = await fresh();
    await auth.login("admin@skillora.com", "Demo1234");
    const rows = await api.allOrders();
    expect(rows.some((o) => o.live)).toBe(true);
    expect(rows.find((o) => o.id === 1).clientEmail).toBe("demo@skillora.com");
    expect(rows.find((o) => o.id === 1).talentEmail).toBe("talent@skillora.com");
  });
  it("admin navigation starts with the dashboard and has no Explore", async () => {
    await mountApp("/admin", { name: "Admin", email: "admin@skillora.com", role: "admin" });
    await waitFor(() => expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0), { timeout: 3000 });
    const links = [...document.querySelectorAll("#main-nav a")].map((a) => a.textContent);
    expect(links[0]).toBe("Dashboard"); expect(links).not.toContain("Explore");
    expect(document.querySelector('#main-nav a[href="/explore?view=videos"]')).toBeTruthy();
  });
  it.each(["client", "talent"])("%s users have one Explore link and no separate gallery link", async (role) => {
    await mountApp("/explore", { name: "Demo", email: role === "client" ? "demo@skillora.com" : "talent@skillora.com", role });
    await waitFor(() => expect(document.querySelector('#main-nav a[href="/explore"]')).toBeTruthy());
    expect(document.querySelector('#main-nav a[href*="gallery"]')).toBeNull();
    expect(document.querySelector('#main-nav a[href*="view=videos"]')).toBeNull();
  });
  it("visitors see no menu links before logging in", async () => {
    await mountApp("/");
    await waitFor(() => expect(document.querySelector("#main-nav")).toBeTruthy());
    const links = [...document.querySelectorAll("#main-nav a")].map((a) => a.textContent);
    expect(links).toHaveLength(0);
    expect(document.querySelector(".sh-tools .sh-auth")).toBeTruthy();
    expect(document.querySelector(".sh-nav .sh-auth")).toBeNull();
  });
  it("the home-page menu toggle opens and closes the mobile navigation", async () => {
    await mountApp("/", { name: "Demo", email: "demo@skillora.com", role: "client" });
    const menuButton = await screen.findByRole("button", { name: "Menu" });
    const menu = document.querySelector("#main-nav");

    fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    expect(menu.classList.contains("open")).toBe(true);

    fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    expect(menu.classList.contains("open")).toBe(false);
  });
  it("keeps the home search icon inside the input field", async () => {
    await mountApp("/");
    const searchIcon = await screen.findByRole("button", { name: "Search" });
    const field = searchIcon.parentElement;

    expect(field.classList.contains("search-field")).toBe(true);
    expect(field.querySelector("input")).toBeTruthy();
  });
  it("opens job category selects downward", async () => {
    await mountApp("/jobs");
    fireEvent.click(await screen.findByRole("button", { name: "Skill Type" }));
    const menu = await screen.findByRole("listbox");

    expect(menu.classList.contains("up")).toBe(false);
    expect(menu.style.top).not.toBe("");
    expect(menu.style.bottom).toBe("");
  });
});
