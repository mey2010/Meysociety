/* mey-lineups: a Cloudflare Worker that keeps the clubs' official line-ups up to date for the Mey Society agenda.
   - Every hour (cron) it reads the clubs' own sitemaps and event pages, a few dozen pages per run, and stores
     what it finds in KV. Pages of nights coming soon are re-read more often than far-away ones.
   - GET /lineups.json serves the result to the site (CORS open, cached for 15 minutes).
   - GET /status shows how each source is doing. If a source fails several runs in a row and ALERT_URL is set
     (for example an ntfy.sh topic), it posts a short warning there.
   It never invents anything: if a page cannot be read, the last good data stays and the agenda keeps linking
   to the club's official page. Only data (date, party name, artists, link) is kept: no posters or photos. */
import { sitemapLocs, parseNightLeague, pachaEventLinks, parsePacha, pachaDate, urlDate } from "./parsers.js";

const UA = "Mozilla/5.0 (compatible; MeySocietyLineups/1.0)";
const PAGES_PER_RUN = 35;           // stays well under the free plan's 50 subrequests per run
const FAIL_ALERT = 4;               // consecutive failed runs before a warning
const HOUR = 3600e3;

const NIGHT_LEAGUE = [
  { id: "hi", club: "Hï Ibiza", base: "https://www.hiibiza.com" },
  { id: "unvrs", club: "[UNVRS]", base: "https://www.unvrs.com" },
  { id: "ushuaia", club: "Ushuaïa Ibiza", base: "https://www.theushuaiaexperience.com/club", lang: "/en/" },
];

const today = () => new Date().toISOString().slice(0, 10);
async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "en" }, redirect: "follow", cf: { cacheTtl: 300 } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

/* 1. list the pages to read: [{ url, source, club, date, kind }] */
async function discover(state) {
  const pages = [], t = today(), year = +t.slice(0, 4);
  for (const s of NIGHT_LEAGUE) {
    try {
      const keep = u => !s.lang || u.includes(s.lang);
      const dates = sitemapLocs(await get(`${s.base}/__sitemap__/event-dates.xml`)).filter(keep);
      for (const url of dates) { const d = urlDate(url); if (d && d >= t) pages.push({ url, source: s.id, club: s.club, date: d, kind: "nl" }); }
      // the residency pages of this season and the next also carry their nights, in case the date pages lag behind
      const evs = sitemapLocs(await get(`${s.base}/__sitemap__/events.xml`)).filter(keep).filter(u => new RegExp(`/events/(${year}|${year + 1})/`).test(u));
      for (const url of evs) pages.push({ url, source: s.id, club: s.club, date: null, kind: "nl" });
      ok(state, s.id);
    } catch (e) { fail(state, s.id, e); }
  }
  try {
    for (const url of pachaEventLinks(await get("https://pacha.com/events"))) { const d = pachaDate(url); if (d && d >= t) pages.push({ url, source: "pacha", club: "Pacha", date: d, kind: "pacha" }); }
    ok(state, "pacha");
  } catch (e) { fail(state, "pacha", e); }
  return pages;
}

/* 2. pick which pages to (re)read this run: never read first, then the stalest; soon-to-come nights age faster */
function due(pages, state) {
  const now = Date.now(), soon = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  return pages.map(p => {
    const c = state.pages[p.url], maxAge = (p.date && p.date <= soon ? 6 : p.date ? 24 : 48) * HOUR;
    return { p, age: c ? now - c.t : Infinity, maxAge };
  }).filter(x => x.age >= x.maxAge)
    .sort((a, b) => (b.age === Infinity) - (a.age === Infinity) || !!b.p.date - !!a.p.date || (a.p.date || "").localeCompare(b.p.date || "") || b.age - a.age).slice(0, PAGES_PER_RUN).map(x => x.p);
}

function ok(state, id) { state.sources[id] = { ...(state.sources[id] || {}), ok: new Date().toISOString(), fails: 0, error: null }; }
function fail(state, id, e) { const s = state.sources[id] = { ...(state.sources[id] || {}) }; s.fails = (s.fails || 0) + 1; s.error = String(e?.message || e).slice(0, 200); s.failedAt = new Date().toISOString(); }

export async function run(env) {
  const state = (await env.LINEUPS.get("state", "json")) || { pages: {}, sources: {} };
  const pages = await discover(state);
  const listed = new Set(pages.map(p => p.url));
  for (const p of due(pages, state)) {
    try {
      const html = await get(p.url);
      const events = p.kind === "pacha" ? parsePacha(html, p.url) : parseNightLeague(html, p.url, p.club);
      state.pages[p.url] = { t: Date.now(), source: p.source, events };
    } catch (e) {
      // a page that is gone is dropped; any other error keeps the last good copy and counts against the source
      if (/^404 /.test(e.message)) delete state.pages[p.url]; else fail(state, p.source, e);
    }
  }
  // forget pages the clubs no longer list and nights already past
  const t = today();
  for (const [u, c] of Object.entries(state.pages)) if (!listed.has(u) || c.events.every(e => e.date < t) && c.events.length) delete state.pages[u];

  const map = new Map();
  for (const c of Object.values(state.pages)) for (const e of c.events) if (e.date >= t) {
    const k = `${e.date}|${e.club}|${e.title.toLowerCase()}`; const old = map.get(k);
    // a dated page wins over the residency page for the same night
    if (!old || /\d{4}-\d{2}-\d{2}\/?$/.test(e.url)) map.set(k, e);
  }
  const events = [...map.values()].sort((a, b) => a.date.localeCompare(b.date) || a.club.localeCompare(b.club));
  state.updated = new Date().toISOString();
  await env.LINEUPS.put("state", JSON.stringify(state));
  await env.LINEUPS.put("lineups", JSON.stringify({ updated: state.updated, events }));
  await alert(env, state);
  return { events: events.length, pages: Object.keys(state.pages).length };
}

async function alert(env, state) {
  if (!env.ALERT_URL) return;
  const bad = Object.entries(state.sources).filter(([, s]) => s.fails === FAIL_ALERT);
  if (bad.length) await fetch(env.ALERT_URL, { method: "POST", body: `Mey Society line-ups: no se pudo leer ${bad.map(([id, s]) => `${id} (${s.error})`).join(", ")}. Revisa /status.` }).catch(() => {});
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };
export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (pathname === "/lineups.json") {
      const body = (await env.LINEUPS.get("lineups")) || JSON.stringify({ updated: null, events: [] });
      return new Response(body, { headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=900" } });
    }
    if (pathname === "/status") {
      const s = (await env.LINEUPS.get("state", "json")) || {};
      return Response.json({ updated: s.updated || null, sources: s.sources || {}, pages: Object.keys(s.pages || {}).length }, { headers: CORS });
    }
    return new Response("Mey Society · line-ups oficiales de los clubs de Ibiza: /lineups.json", { headers: CORS });
  },
  async scheduled(_ev, env, ctx) { ctx.waitUntil(run(env)); },
};
