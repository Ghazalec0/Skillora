import { describe, it, expect } from "vitest";
import { L } from "../src/i18n/translations.js";

// A later translation block once overwrote a text key with an object, which crashed a page. These checks prevent that.
describe("translations", () => {
  it("keeps the same kind of value (text, list or object) in English and Arabic", () => {
    const kind = (v) => (Array.isArray(v) ? "list" : typeof v);
    for (const k of Object.keys(L.en)) if (k in L.ar) expect(kind(L.ar[k]), k).toBe(kind(L.en[k]));
  });
  it("keeps the keys that are used as button text as plain text", () => {
    for (const k of ["conf", "rev", "dsp", "send", "budget"]) { expect(typeof L.en[k], k).toBe("string"); expect(typeof L.ar[k], k).toBe("string"); }
  });
});
