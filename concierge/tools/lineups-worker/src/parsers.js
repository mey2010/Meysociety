/* Parsers for the clubs' official pages. They only read what each club publishes (party name, date, line-up and
   the link to its page). No posters, photos or texts are copied, and nothing is guessed: a night without a
   published line-up is simply not returned. Pure functions, so they can be tested on saved pages. */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function decodeEntities(s = "") {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k[0] === "#") return String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : +k.slice(1));
    return { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " }[k];
  });
}
export const clean = s => decodeEntities(String(s || "")).replace(/\s+/g, " ").trim();
const meta = (html, prop) => clean((html.match(new RegExp(`<meta[^>]+property="${prop}"[^>]+content="([^"]*)"`, "i")) || [])[1]);
const FILLER = /^(not apply|n\/?a|(and |& |\+ ?)?(more|others?|guests?|special guests?) (tba|tbc|to be announced)|tba|tbc|tbd|to be announced|coming soon|-+|\.+|null|none)$/i;   // placeholders, not artists
const uniq = a => [...new Set(a.map(clean).filter(x => x && !FILLER.test(x)))];

export function sitemapLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => decodeEntities(m[1]));
}

/* Night League sites (Hï Ibiza, [UNVRS], Ushuaïa): Nuxt pages whose __NUXT_DATA__ holds, for each night,
   { date: "2026-06-03", title, lineup: [{ room, lines: [[{ artist }]] }] } */
function hydrate(arr) {
  const memo = new Map();
  const R = i => {
    if (typeof i !== "number") return i;
    if (memo.has(i)) return memo.get(i);
    const v = arr[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === "string" && /^(Shallow)?(Reactive|Ref)$|^EmptyRef$/.test(v[0])) { const r = v.length > 1 ? R(v[1]) : null; memo.set(i, r); return r; }
      const o = []; memo.set(i, o); for (const x of v) o.push(R(x)); return o;
    }
    if (v && typeof v === "object") { const o = {}; memo.set(i, o); for (const k of Object.keys(v)) o[k] = R(v[k]); return o; }
    return v;
  };
  return R(0);
}
export function parseNightLeague(html, url, club) {
  const m = html.match(/<script[^>]+id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error("no __NUXT_DATA__");
  const root = hydrate(JSON.parse(m[1]));
  const og = meta(html, "og:title");
  const pageTitle = clean(og.split(/ · | \| /)[0]);
  const found = new Map(), seen = new Set();
  (function walk(o) {
    if (!o || typeof o !== "object" || seen.has(o)) return; seen.add(o);
    if (!Array.isArray(o) && typeof o.date === "string" && ISO.test(o.date) && (Array.isArray(o.lineup) || typeof o.line_up === "string")) {
      // Hï / [UNVRS]: lineup: [{ room, lines: [[{ artist }]] }]   Ushuaïa: line_up: "<p>Calvin Harris</p><p>More TBA</p>"
      const raw = Array.isArray(o.lineup) ? o.lineup.flatMap(r => (r?.lines || []).flat().map(x => x?.artist))
        : o.line_up.split(/<\/p>|<br\s*\/?>|\n/i).map(x => x.replace(/<[^>]+>/g, ""));
      const artists = uniq(raw);
      // a page can list every night of a residency: each night links to its own dated page
      const link = /\d{4}-\d{2}-\d{2}\/?$/.test(url) ? url.replace(/\d{4}-\d{2}-\d{2}(\/?)$/, o.date + "$1") : url;
      if (artists.length && !found.has(o.date)) found.set(o.date, { date: o.date, club, title: clean(o.title || o.name) || pageTitle, artists, url: link, time: (o.start_time || "").slice(0, 5) || undefined });
      return;
    }
    for (const v of Array.isArray(o) ? o : Object.values(o)) walk(v);
  })(root);
  return [...found.values()];
}

/* Pacha: /events links to /event/<slug>-DD-MM-YYYY; each page carries "showName" and "lineup" in its Next.js data */
export function pachaEventLinks(html, base = "https://pacha.com") {
  return uniq([...html.matchAll(/href="(\/event\/[^"#?]+)"/g)].map(m => base + m[1]));
}
export function pachaDate(url) {
  const m = url.match(/-(\d{2})-(\d{2})-(\d{4})\d*\/?$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
const jsonStr = s => { try { return JSON.parse(`"${s}"`); } catch { return s; } };
export function parsePacha(html, url) {
  const date = pachaDate(url); if (!date) return [];
  const flat = html.replace(/\\\\"/g, "\u0000").replace(/\\"/g, '"');
  const pick = k => { const m = flat.match(new RegExp(`"${k}":"((?:[^"\\\\]|\\\\.)*)"`)); return m ? clean(jsonStr(m[1])) : ""; };
  const title = pick("showName") || clean(meta(html, "og:title").split("|").slice(0, -2).join("|")) ;
  const artists = uniq(pick("lineup").split(/\s*[,\n]\s*|\s+b2b\s+/i));
  if (!title && !artists.length) return [];
  return [{ date, club: "Pacha", title: title || "Pacha", artists, url }];
}

/* which date a Night League date page is for: /events/2026/our-house/2026-06-03 */
export function urlDate(url) { const m = url.match(/(\d{4}-\d{2}-\d{2})\/?$/); return m ? m[1] : null; }
