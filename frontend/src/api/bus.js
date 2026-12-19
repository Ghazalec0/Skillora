// Counts the requests that are in flight, so a loading screen can appear when something takes longer than half a second.
let n = 0; const subs = new Set();
export const loadingBus = { subscribe(f) { subs.add(f); return () => subs.delete(f); }, get count() { return n; } };
export const track = (p) => { n++; subs.forEach((f) => f(n)); return Promise.resolve(p).finally(() => { n--; subs.forEach((f) => f(n)); }); };
// Background calls (the chat refresh every few seconds, automatic translation, the view counter) never show the loading screen:
// the person did not ask for them, so they must not block the page.
const QUIET = new Set(["chat", "translate", "viewService"]);
export const tracked = (obj) => Object.fromEntries(Object.entries(obj).map(([k, f]) => [k, (...a) => (QUIET.has(k) ? f(...a) : track(f(...a)))]));
