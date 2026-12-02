// Translates the static home page into one language with the site's own i18n.js and prints the HTML (used by build.py).
// Only i18n.js runs, so the result is exactly the text the live page shows in that language, and nothing else touches the DOM.
import { createRequire } from "module";
import { readFileSync } from "fs";
import { join } from "path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [root, out, ...langs] = process.argv.slice(2);
const types = { ".js": "text/javascript", ".html": "text/html; charset=utf-8" };
const b = await chromium.launch();
for (const l of langs) {
  const pg = await b.newPage();
  // served under another path so the page doesn't take itself for the live site's language folders
  await pg.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.pathname === "/__prerender/index.html") return r.fulfill({ body: readFileSync(join(root, "index.html")), contentType: types[".html"] });
    if (u.pathname === "/i18n.js") return r.fulfill({ body: readFileSync(join(root, "i18n.js")), contentType: types[".js"] });
    return r.abort();
  });
  await pg.goto("http://prerender.local/__prerender/index.html", { waitUntil: "domcontentloaded" });
  const html = await pg.evaluate(async l => { const m = await import("/i18n.js"); m.setLang(l); return "<!doctype html>\n" + document.documentElement.outerHTML; }, l);
  (await import("fs")).writeFileSync(join(out, l + ".html"), html);
  await pg.close();
}
await b.close();
