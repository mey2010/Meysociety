// Usage (once you have the domain):  node tools/set-domain.mjs https://www.tudominio.com
// Replaces the placeholder in every page that needs the absolute address (canonical, hreflang,
// Open Graph, structured data, sitemap, robots, legal pages and the landing pages in every language).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const url = (process.argv[2] || "").replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(url)) { console.error("Give the full https address, e.g. https://www.tudominio.com"); process.exit(1); }
const SKIP = new Set(["tools", "data", "vendor", "fonts", "assets", "node_modules", ".git"]);
let n = 0;
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); continue; }
    if (!/\.(html|xml|txt|webmanifest|json)$/.test(e.name)) continue;
    const s = readFileSync(p, "utf8"); if (!s.includes("https://DOMINIO.example")) continue;
    writeFileSync(p, s.split("https://DOMINIO.example").join(url)); n++; console.log("✓", relative(root, p));
  }
})(root);
console.log(`${n} files updated → ${url}`);
