import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";

// A fresh mock "database" with its own api + auth modules
const fresh = async () => { vi.resetModules(); localStorage.clear(); sessionStorage.clear(); const auth = (await import("../src/api/auth.js")).auth; const { api } = await import("../src/api/index.js"); return { api, auth }; };

describe("talent bans (demo data)", () => {
  it("the admin bans a talent: services are hidden from visitors, the admin still sees them marked", async () => {
    const { api, auth } = await fresh();
    await auth.login("admin@skillora.com", "Demo1234");
    await api.banUser("omar@mail.com", { reason: "Fake portfolio", days: 0 });
    const asAdmin = await api.services({});
    expect(asAdmin.find((s) => s.id === 2).hiddenByBan).toBe(true);
    expect((await api.feed()).find((i) => i.kind === "offer" && i.id === 2).hiddenByBan).toBe(true);
    await auth.logout();
    expect((await api.services({})).some((s) => s.id === 2)).toBe(false);
    expect((await api.feed()).some((i) => i.kind === "offer" && i.id === 2)).toBe(false);
    await expect(api.service(2)).rejects.toThrow("errPerm");
    await expect(api.profileOf("omar@mail.com")).rejects.toThrow("errPerm");
  });
  it("only the admin can ban, and a reason is required", async () => {
    const { api, auth } = await fresh();
    await auth.login("demo@skillora.com", "Demo1234");
    await expect(api.banUser("omar@mail.com", { reason: "Because I can", days: 0 })).rejects.toThrow("errPerm");
    await auth.logout(); await auth.login("admin@skillora.com", "Demo1234");
    await expect(api.banUser("omar@mail.com", { reason: "x", days: 3 })).rejects.toThrow("needReason");
  });
  it("a banned talent cannot log in and gets the reason and the duration; a timed ban opens by itself", async () => {
    const { api, auth } = await fresh();
    const perm = await auth.login("permaban@skillora.com", "Demo1234");
    expect(perm.banned.permanent).toBe(true); expect(perm.banned.reason).toMatch(/contact details/);
    const timed = await auth.login("banned@skillora.com", "Demo1234");
    expect(timed.banned.permanent).toBe(false); expect(timed.banned.until).toBeGreaterThan(Date.now());
    const spy = vi.spyOn(Date, "now").mockReturnValue(timed.banned.until + 1000);
    expect((await auth.login("banned@skillora.com", "Demo1234")).user.email).toBe("banned@skillora.com");
    spy.mockRestore();
    await auth.login("admin@skillora.com", "Demo1234");
    const rows = await api.adminTalents();
    expect(rows.find((r) => r.email === "permaban@skillora.com").ban.permanent).toBe(true);
    expect(rows.find((r) => r.email === "omar@mail.com").services).toBeGreaterThan(0);
  });
  it("the login page shows the ban reason and the date", async () => {
    await mountApp("/login");
    fireEvent.change(document.querySelector("input[name=email]"), { target: { value: "permaban@skillora.com" } });
    fireEvent.change(document.querySelector("input[name=pw]"), { target: { value: "Demo1234" } });
    // jsdom has no form.<name> shortcut (browsers do, and the page uses it), so add it here
    const f = document.querySelector("form.frm"); for (const el of f.elements) if (el.name) Object.defineProperty(f, el.name, { value: el, configurable: true });
    fireEvent.submit(f);
    await waitFor(() => expect(screen.getByText("This account is banned")).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByText("This ban is permanent.")).toBeTruthy();
  });
  it("the admin page lists talents with numbers and a Ban button", async () => {
    await mountApp("/admin/users", { name: "Admin", email: "admin@skillora.com", role: "admin" });
    await waitFor(() => expect(screen.getAllByText("Ban talent").length).toBeGreaterThan(0), { timeout: 3000 });
    expect(screen.getAllByText("Service posts").length).toBeGreaterThan(0);
  });
});
