// Deploy build: copies the site to an output folder and minifies our own JS/CSS in place.
// File names and the module structure stay the same (no bundling), so behaviour does not change.
// Usage (from concierge/):  npm --prefix tools/deploy ci && node tools/deploy/build.mjs [outDir=../dist]
import { transform } from "esbuild";
import { cp, readdir, readFile, writeFile, rm, stat } from "node:fs/promises";
import { join, resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = resolve(process.argv[2] || join(ROOT, "../dist"));
const SKIP = new Set(["tools", ".git", "node_modules", "__pycache__", ".DS_Store", "preview.html"]);   // preview.html is only for the claude.ai preview: online it would be a duplicate of the home page
if (OUT === ROOT || OUT.startsWith(ROOT + "/")) throw new Error("outDir must be outside the site folder");

await rm(OUT, { recursive: true, force: true });
await cp(ROOT, OUT, { recursive: true, filter: src => !SKIP.has(src.split("/").pop()) });

let before = 0, after = 0, n = 0;
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { await walk(p); continue; }
    const rel = relative(OUT, p);
    if (rel.startsWith("vendor/") || /\.min\.(js|css)$/.test(e.name)) continue;   // already minified third-party code
    const loader = e.name.endsWith(".js") ? "js" : e.name.endsWith(".css") ? "css" : null;
    if (!loader) continue;
    const src = await readFile(p, "utf8");
    const { code } = await transform(src, { loader, minify: true, target: loader === "js" ? "es2022" : undefined, legalComments: "none" });
    await writeFile(p, code);
    before += src.length; after += code.length; n++;
  }
}
await walk(OUT);
const kb = b => (b / 1024).toFixed(0) + " KB";
console.log(`dist → ${OUT}\nminified ${n} files: ${kb(before)} → ${kb(after)}`);
