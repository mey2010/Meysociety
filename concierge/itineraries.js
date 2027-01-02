/* Itinerary records: data, templates and live status.
   Storage is this browser's localStorage, behind a tiny adapter so it can be
   swapped for a real database (e.g. Supabase) without touching the UI. */

const KEY = "mey-itineraries-v1";

// Package templates. place = key of a known location (see PLACES in app.js).
export const TEMPLATES = {
  "Arrival": [
    { title: "Llegada", events: [["14:30", "Transfer privado", "airport", "car"], ["16:00", "Check-in en la villa", "cubells", "home"], ["21:00", "Cena del chef privado", "cubells", "dish"]] },
  ],
  "Sea & Sun": [
    { title: "Llegada", events: [["13:00", "Transfer privado", "airport", "car"], ["14:30", "Check-in en la villa", "cubells", "home"], ["20:30", "Cena al atardecer", "eivissa", "dish"]] },
    { title: "Mar", events: [["10:30", "Salida en barco", "botafoch", "boat"], ["13:30", "Comida a bordo", "savina", "dish"], ["19:30", "Regreso a puerto", "botafoch", "boat"]] },
    { title: "Costa oeste", events: [["11:00", "Ruta en moto de agua", "bassa", "wave"], ["15:00", "Beach club", "salines", "sun"], ["20:00", "Atardecer", "santantoni", "sun"]] },
  ],
  "Night Edition": [
    { title: "Llegada", events: [["18:00", "Transfer privado", "airport", "car"], ["19:30", "Check-in en la villa", "cubells", "home"], ["23:30", "Mesa VIP", "eivissa", "star"]] },
    { title: "Noche", events: [["17:00", "Beach club", "bossa", "sun"], ["23:30", "Mesa VIP", "bossa", "star"], ["04:00", "Chófer de vuelta", "cubells", "car"]] },
    { title: "Salida", events: [["12:00", "Check-out", "cubells", "home"], ["13:30", "Transfer al aeropuerto", "airport", "car"]] },
  ],
  "Completo": [
    { title: "Llegada", events: [["14:30", "Transfer privado", "airport", "car"], ["16:00", "Check-in en la villa", "cubells", "home"], ["21:00", "Cena del chef privado", "cubells", "dish"]] },
    { title: "Mar", events: [["10:30", "Salida en barco", "botafoch", "boat"], ["13:30", "Comida a bordo", "savina", "dish"], ["19:30", "Regreso a puerto", "botafoch", "boat"]] },
    { title: "Costa oeste", events: [["11:00", "Ruta en moto de agua", "bassa", "wave"], ["15:00", "Beach club", "salines", "sun"], ["20:00", "Atardecer", "santantoni", "sun"]] },
    { title: "Interior", events: [["10:00", "Coche descapotable", "cubells", "car"], ["12:30", "Mirador de Es Vedrà", "hort", "sun"], ["21:00", "Cena al atardecer", "eivissa", "dish"]] },
    { title: "Noche", events: [["17:00", "Beach club", "bossa", "sun"], ["23:30", "Mesa VIP", "bossa", "star"], ["04:00", "Chófer de vuelta", "cubells", "car"]] },
    { title: "Salida", events: [["11:00", "Check-out", "cubells", "home"], ["13:00", "Transfer al aeropuerto", "airport", "car"]] },
  ],
};

const iso = d => d.toISOString().slice(0, 10);
const daysFromToday = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
export function fromTemplate(name, start) {
  return TEMPLATES[name].map(d => ({ title: d.title, events: d.events.map(([time, title, place, icon]) => ({ time, title, place, icon })) }));
}
// 8 random characters from an alphabet without look-alikes (≈ 1 trillion combinations, not guessable)
const ALPH = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(8)); return "MEY-" + [...r].map((x, i) => (i === 4 ? "-" : "") + ALPH[x % ALPH.length]).join(""); };

function seed() {
  return [
    { id: "c1", verified: true, name: "Laura Martín", email: "laura@example.com", code: "MEY-2711", guests: 4, pack: "Completo", start: daysFromToday(-2), days: fromTemplate("Completo"), notes: "Celebración de cumpleaños el día 4." },
    { id: "c2", verified: true, name: "James Carter", email: "james@example.com", code: "MEY-2804", guests: 6, pack: "Night Edition", start: daysFromToday(5), days: fromTemplate("Night Edition"), notes: "Grupo de amigos, mesa para 6." },
    { id: "c3", verified: true, name: "Sofia Rossi", email: "sofia@example.com", code: "MEY-2620", guests: 2, pack: "Sea & Sun", start: daysFromToday(-12), days: fromTemplate("Sea & Sun"), notes: "" },
    { id: "demo", name: "Invitado", email: "", code: "MEY-DEMO", guests: 2, pack: "Completo", start: daysFromToday(-2), days: fromTemplate("Completo"), notes: "Itinerario de demostración.", demo: true },
  ];
}

// ---- storage adapter ----
// Local mode (preview without a backend): this browser's localStorage.
// Remote mode (Supabase configured): an in-memory copy of what the server let this session see; every save is
// pushed to the server, which enforces who may read and write (see secure.js and tools/supabase/schema.sql).
let cache = null;
export const remote = () => enabled();
export function setCache(list) { cache = list; }
export function loadAll() {
  if (remote()) return structuredClone(cache || []); // a copy, so saveAll can see what changed
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(r) && r.length) return r; } catch {}
  const s = seed(); saveAll(s); return s;
}
export function saveAll(list) {
  if (!remote()) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} return; }
  const prev = cache || []; cache = list;
  const byId = new Map(prev.map(r => [r.id, r]));
  const jobs = [];
  for (const r of list) {
    const o = byId.get(r.id);
    if (!o || JSON.stringify(o) !== JSON.stringify(r)) jobs.push(upsertItinerary(r));
    if (!o || !!o.verified !== !!r.verified) jobs.push(setAllowed(r.email, !!r.verified));
    byId.delete(r.id);
  }
  for (const id of byId.keys()) jobs.push(deleteItinerary(id));
  Promise.all(jobs).catch(e => document.dispatchEvent(new CustomEvent("mey-sync-error", { detail: e.message })));
}

// Client login: exact email + exact booking code, and only for emails Mey Society has verified.
// The demo itinerary is never reachable from the login form (only from the "ver ejemplo" button).
export function findForClient(email, code) {
  const c = (code || "").trim().toUpperCase(), e = (email || "").trim().toLowerCase();
  if (!c || !e) return null;
  return loadAll().find(r => !r.demo && r.email && r.email.toLowerCase() === e && r.code.toUpperCase() === c) || null;
}
export const demoItinerary = () => loadAll().find(r => r.demo) || null;

// ---- live status ----
// An event's moment is start date + day index + time; times before 06:00 belong to the night of that day.
export function eventDate(rec, d, time) {
  const [h, m] = time.split(":").map(Number); const t = new Date(rec.start + "T00:00:00");
  t.setDate(t.getDate() + d + (h < 6 ? 1 : 0)); t.setHours(h, m, 0, 0); return t;
}
export function timeline(rec, now = new Date()) {
  const flat = [];
  rec.days.forEach((day, d) => day.events.forEach((ev, i) => flat.push({ ...ev, d, i, at: eventDate(rec, d, ev.time) })));
  flat.sort((a, b) => a.at - b.at);
  let current = -1; flat.forEach((e, k) => { if (e.at <= now) current = k; });
  const lastEnd = flat.length ? new Date(flat[flat.length - 1].at.getTime() + 2 * 3600e3) : now;
  flat.forEach((e, k) => { e.status = k < current ? "done" : k === current ? (now > lastEnd ? "done" : "now") : "next"; });
  const done = flat.filter(e => e.status === "done").length;
  const state = !flat.length || now < flat[0].at ? "upcoming" : now > lastEnd ? "finished" : "active";
  const today = clampDay(rec, now);
  return { flat, done, total: flat.length, pct: flat.length ? Math.round((done + (current >= 0 && flat[current].status === "now" ? .5 : 0)) / flat.length * 100) : 0, state, current: flat[current] || null, next: flat[current + 1] || null, today };
}
function clampDay(rec, now) {
  const s = new Date(rec.start + "T00:00:00"); const d = Math.floor((now - s) / 864e5);
  return Math.max(0, Math.min(rec.days.length - 1, d));
}

/* ================= secure backend ================= */
/* Private client area on Supabase (free tier): passwordless email codes + a database protected server-side.
   - Only emails the concierge has verified (table allowed_emails) or admins can even receive a code: a database
     trigger refuses to create an account for any other email.
   - Row Level Security: a client can only read the itineraries for their own email; only admins can write.
   No library: plain fetch against Supabase's Auth and REST endpoints. The anon key is public by design. */

let CFG = null, session = null;
const SKEY = "mey-supa-session";

export function configure(cfg) {
  if (!cfg || !cfg.url || !cfg.anonKey) return false;
  CFG = { url: cfg.url.replace(/\/+$/, ""), key: cfg.anonKey };
  try { session = JSON.parse(sessionStorage.getItem(SKEY)); } catch { session = null; }
  if (session && session.expires_at * 1000 < Date.now() && !session.refresh_token) signOut();   // with a refresh token it is renewed on the next call
  return true;
}
export const enabled = () => !!CFG;
export const userEmail = () => session?.user?.email?.toLowerCase() || "";

/* the sign-in lasts an hour: renew it quietly a minute before it ends, so a client reading their itinerary is never thrown out */
let renewing = null;
async function keepFresh() {
  if (!session || !session.refresh_token || session.expires_at * 1000 - Date.now() > 60000) return;
  renewing = renewing || fetch(CFG.url + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: session.refresh_token }) })
    .then(async r => { if (!r.ok) { if (r.status >= 400 && r.status < 500) signOut(); return; }
      const s = await r.json(); session = { ...session, ...s, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600) };
      try { sessionStorage.setItem(SKEY, JSON.stringify(session)); } catch {} })
    .catch(() => {}).finally(() => { renewing = null; });
  await renewing;
}
export const renew = () => keepFresh();
async function call(path, { method = "GET", body, auth = true, prefer } = {}) {
  if (auth) await keepFresh();
  const h = { apikey: CFG.key, "Content-Type": "application/json" };
  // the new publishable keys (sb_publishable_…) are not JWTs: they go only in "apikey"; a signed-in user adds their token.
  // An old-style anon key (a JWT) is still sent as the bearer too, as Supabase expects for it.
  if (auth && session) h.Authorization = "Bearer " + session.access_token; else if (CFG.key.startsWith("eyJ")) h.Authorization = "Bearer " + CFG.key;
  if (prefer) h.Prefer = prefer;
  const r = await fetch(CFG.url + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!r.ok) { const e = new Error((data && (data.msg || data.message || data.error_description)) || r.statusText); e.status = r.status; throw e; }
  return data;
}

// 1) ask for a 6-digit code by email. Refused by the database for emails that are not verified.
export async function sendCode(email) {
  await call("/auth/v1/otp", { method: "POST", auth: false, body: { email: email.trim().toLowerCase(), create_user: true } });
}
// 2) exchange the code for a session
export async function verifyCode(email, token) {
  const s = await call("/auth/v1/verify", { method: "POST", auth: false, body: { type: "email", email: email.trim().toLowerCase(), token: token.trim() } });
  session = s; try { sessionStorage.setItem(SKEY, JSON.stringify(s)); } catch {}
  return s;
}
// admin: email + password (the password is set once in Supabase; it is never stored in this code)
export async function signInPassword(email, password) {
  const s = await call("/auth/v1/token?grant_type=password", { method: "POST", auth: false, body: { email: email.trim().toLowerCase(), password } });
  session = s; try { sessionStorage.setItem(SKEY, JSON.stringify(s)); } catch {}
  return s;
}
// signed-in admin changes their own password
export async function setPassword(password) {
  await call("/auth/v1/user", { method: "PUT", body: { password } });
}
export function signOut() {
  if (session && CFG) fetch(CFG.url + "/auth/v1/logout", { method: "POST", headers: { apikey: CFG.key, Authorization: "Bearer " + session.access_token } }).catch(() => {});
  session = null; try { sessionStorage.removeItem(SKEY); } catch {}
}
export const signedIn = () => !!session;
/* The email Supabase sends by default (no own mail server yet) carries a sign-in link instead of a code: it comes back to
   the website as #access_token=…&refresh_token=…&expires_in=…  Read it, ask Supabase who this is, keep the session. */
export const linkInUrl = () => /(^#|&)(access_token|error_description)=/.test(location.hash);
export async function fromLink() {
  const q = new URLSearchParams(location.hash.slice(1));
  try { history.replaceState(history.state, "", location.pathname + location.search); } catch {}
  if (q.get("error_description") || !q.get("access_token")) throw new Error(q.get("error_description") || "no token");
  const tok = q.get("access_token");
  const r = await fetch(CFG.url + "/auth/v1/user", { headers: { apikey: CFG.key, Authorization: "Bearer " + tok } });
  if (!r.ok) throw new Error("invalid link");
  const user = await r.json();
  session = { access_token: tok, refresh_token: q.get("refresh_token"), expires_at: +q.get("expires_at") || Math.floor(Date.now() / 1000) + (+q.get("expires_in") || 3600), user };
  try { sessionStorage.setItem(SKEY, JSON.stringify(session)); } catch {}
  return session;
}

export async function isAdmin() {
  const r = await call("/rest/v1/admins?select=email&email=eq." + encodeURIComponent(userEmail()));
  return Array.isArray(r) && r.length > 0;
}
// itineraries visible to this session (RLS decides: own email for clients, all for admins)
export async function fetchItineraries() {
  const r = await call("/rest/v1/itineraries?select=id,email,data&order=updated_at.desc");
  return r.map(x => ({ ...x.data, id: x.id, email: x.email }));
}
export async function fetchAllowed() {
  const r = await call("/rest/v1/allowed_emails?select=email");
  return new Set(r.map(x => x.email.toLowerCase()));
}
export async function upsertItinerary(rec) {
  const { id, email, verified, ...data } = rec;
  await call("/rest/v1/itineraries?on_conflict=id", { method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
    body: [{ id, email: (email || "").toLowerCase(), data, updated_at: new Date().toISOString() }] });
}
export async function deleteItinerary(id) {
  await call("/rest/v1/itineraries?id=eq." + encodeURIComponent(id), { method: "DELETE", prefer: "return=minimal" });
}
export async function setAllowed(email, on) {
  email = (email || "").toLowerCase(); if (!email) return;
  if (on) await call("/rest/v1/allowed_emails?on_conflict=email", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: [{ email }] });
  else await call("/rest/v1/allowed_emails?email=eq." + encodeURIComponent(email), { method: "DELETE", prefer: "return=minimal" });
}
