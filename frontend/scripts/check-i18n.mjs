// Checks the translations: (1) every t("key") used in the code exists in English and Arabic, (2) no key is overwritten by a later block with a different kind of value.
import fs from "fs"; import path from "path";
const raw = fs.readFileSync("src/i18n/translations.js", "utf8").replace(/export const /g, "");
const out = [];
const body = raw.replace(/Object\.assign\(L\.(en|ar),/g, "__assign('$1',");
new Function("__out", `var __assign=function(l,o){for(const k in o){if(k in L[l]&&typeof L[l][k]!==typeof o[k]){__out.push('KIND CLASH '+l+': '+k)}};Object.assign(L[l],o)};${body};globalThis.__L=L;`)(out);
const L = globalThis.__L, used = new Set();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.jsx?$/.test(p) && !p.includes("i18n")) { const s = fs.readFileSync(p, "utf8");
  for (const m of s.matchAll(/\bt\(\s*["']([A-Za-z0-9_]+)["']\s*\)/g)) used.add(m[1]);
  for (const m of s.matchAll(/(?:setErr|setPwErr|fail|Err k)\(?\s*["']([a-zA-Z0-9]+)["']/g)) used.add(m[1]);
  for (const m of s.matchAll(/"(err[A-Z][A-Za-z0-9]*|needText|needAgree|needOrder|needReason)"/g)) used.add(m[1]); } });
walk("src");
for (const k of used) for (const l of ["en", "ar"]) if (!(k in L[l])) out.push("MISSING " + l + ": " + k);
console.log(out.length ? out.join("\n") : "i18n ok (" + used.size + " keys checked)");
process.exit(out.length ? 1 : 0);
