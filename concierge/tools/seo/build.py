#!/usr/bin/env python3
"""SEO build: service pages in 5 languages, translated home pages in /en/ /it/ /fr/ /de/, sitemap.xml and robots.txt.

Run from anywhere:  python3 tools/seo/build.py            (everything)
                    python3 tools/seo/build.py --pages    (service pages + sitemap only, no browser)
WARNING (Dec 2026): the generated pages were later edited by hand (tourist-licence wording removed, new alt texts,
reviews title, legal links per language). content_*.py still has the old texts: update them before running this again,
or it will bring them back.
When the domain is bought, change DOMAIN below (or run with --domain https://example.com) and run it again.
"""
import html, json, os, re, subprocess, sys, tempfile, importlib.util
from datetime import date

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DOMAIN = "https://DOMINIO.example"
for i, a in enumerate(sys.argv):
    if a == "--domain" and i + 1 < len(sys.argv): DOMAIN = sys.argv[i + 1].rstrip("/")
LANGS = ["es", "en", "it", "fr", "de"]
LOCALE = {"es": "es_ES", "en": "en_GB", "it": "it_IT", "fr": "fr_FR", "de": "de_DE"}
LANG_NAME = {"es": "Español", "en": "English", "it": "Italiano", "fr": "Français", "de": "Deutsch"}
ORDER = ["villas", "yates", "formentera", "motos", "juguetes", "coches", "transfer", "chef", "dj", "clubs"]
# per service: hero photo, home deep link (?abrir=) and contact-form service (?svc=)
META = {
    "villas": ("data/services/villa-privada.webp", "villas", "villas", (1050, 1400)),
    "yates": ("data/services/yates.webp", "yates", "yates", (1193, 1400)),
    "formentera": ("data/services/formentera.webp", "formentera", "formentera", (1280, 1280)),
    "motos": ("data/services/moto-de-agua.webp", "motos", "motos", (916, 568)),
    "juguetes": ("data/services/juguetes.webp", "juguetes", "motos", (1000, 569)),
    "coches": ("data/services/coches.webp", "coches", "coches", (1160, 1340)),
    "transfer": ("data/services/transfers.webp", "transfer", "transfers", (1236, 1284)),
    "chef": ("data/services/dining.webp", "chef", "dining", (1280, 1280)),
    "dj": ("data/services/dj.webp", "", "dj", (740, 494)),
    "clubs": ("data/services/clubs.webp", "clubs", "noche", (1300, 1300)),
}
esc = lambda s: html.escape(str(s), quote=True)
home_url = lambda l: "/" if l == "es" else f"/{l}/"


def load(lang):
    spec = importlib.util.spec_from_file_location(f"content_{lang}", os.path.join(ROOT, "tools", "seo", f"content_{lang}.py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


C = {l: load(l) for l in LANGS}


def page_path(key, l):
    return f"{home_url(l)}{C[l].PAGES[key]['slug']}/"


def fleet():
    """The fleet straight from fleet-data.js (the same data the site shows)."""
    with tempfile.TemporaryDirectory() as d:
        src = open(os.path.join(ROOT, "fleet-data.js"), encoding="utf-8").read()
        open(os.path.join(d, "fd.mjs"), "w", encoding="utf-8").write(src)
        open(os.path.join(d, "dump.mjs"), "w").write('import { FLEET } from "./fd.mjs"; console.log(JSON.stringify(FLEET));')
        out = subprocess.run(["node", os.path.join(d, "dump.mjs")], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


FLEET = fleet()
BOAT_TYPES = ["sin-licencia", "lancha", "open", "yate", "gran-yate", "superyate", "catamaran"]
BOATS = sum(1 for b in FLEET if b["type"] in BOAT_TYPES)


def card_img(b):
    p = f"data/fleet/card/{b['id']}.webp"
    return p if os.path.exists(os.path.join(ROOT, p)) else None


def spec(b, ui):
    bits = [b.get("len"), f"{b['pax']} {ui['pax']}" if b.get("pax") else None]
    return " · ".join(x for x in bits if x)


def fleet_block(types, ui):
    items = [b for b in FLEET if b["type"] in types]
    if not items: return ""
    # a few photo cards (up to 2 per type, max 12), then every unit grouped by type
    cards, per = [], {}
    for b in items:
        if card_img(b) and per.get(b["type"], 0) < (2 if len(types) > 1 else 12) and len(cards) < 12:
            per[b["type"]] = per.get(b["type"], 0) + 1; cards.append(b)
    h = [f'<section class="sec fleet"><div class="wrap"><h2>{esc(ui["fleetH"])}</h2><p class="fleet__note">{esc(ui["fleetP"])}</p><div class="cards">']
    for b in cards:
        s = spec(b, ui)
        h.append(f'<article class="card{" card--cut" if b["type"] in ("transfer", "juguete") else ""}"><img src="/{card_img(b)}" alt="{esc(b["name"])}" loading="lazy" decoding="async" width="640" height="480">'
                 f'<div><h3>{esc(b["name"])}</h3>{f"<p>{esc(s)}</p>" if s else ""}</div></article>')
    h.append("</div>")
    if len(items) > len(cards):
        h.append('<div class="types">')
        for t in types:
            group = [b for b in items if b["type"] == t]
            if not group: continue
            lis = "".join(f'<li>{esc(b["name"])}{(" — " + esc(spec(b, ui))) if spec(b, ui) else ""}</li>' for b in group)
            h.append(f'<details{" open" if len(types) == 1 else ""}><summary>{esc(ui["types"].get(t, t))} ({len(group)})</summary><ul>{lis}</ul></details>')
        h.append("</div>")
    h.append("</div></section>")
    return "".join(h)


def jsonld(key, l, p, ui):
    url = DOMAIN + page_path(key, l)
    g = [
        {"@type": "Service", "@id": url + "#service", "name": p["h1"], "description": p["desc"], "url": url, "inLanguage": l,
         "image": f"{DOMAIN}/{META[key][0]}", "provider": {"@id": f"{DOMAIN}/#org"},
         "areaServed": [{"@type": "Place", "name": "Ibiza"}, {"@type": "Place", "name": "Formentera"}]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Mey Society", "item": DOMAIN + home_url(l)},
            {"@type": "ListItem", "position": 2, "name": p["h1"], "item": url}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faq"]]},
    ]
    return json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False).replace("</", "<\\/")


def render(key, l):
    ui, p = C[l].UI, C[l].PAGES[key]
    img, opn, svc, (w, hgt) = META[key]
    home = home_url(l)
    url = DOMAIN + page_path(key, l)
    alts = "".join(f'<link rel="alternate" hreflang="{x}" href="{DOMAIN + page_path(key, x)}">' for x in LANGS)
    alts += f'<link rel="alternate" hreflang="x-default" href="{DOMAIN + page_path(key, "es")}">'
    langs = "".join(f'<a href="{page_path(key, x)}" hreflang="{x}" lang="{x}"{" aria-current=\"page\"" if x == l else ""} title="{LANG_NAME[x]}">{x}</a>' for x in LANGS)
    contact = f"{home}?svc={svc}#contacto"
    btn2 = f'<a class="btn btn--ghost" href="{home}?abrir={opn}">{esc(p["open"])}</a>' if opn and p.get("open") else ""
    secs = "".join(
        f'<article class="panel"><h2>{esc(s["h"])}</h2><p>{esc(s["p"].replace("{boats}", str(BOATS)))}</p>'
        + (f'<ul class="ticks">{"".join(f"<li>{esc(x)}</li>" for x in s["li"])}</ul>' if s.get("li") else "") + "</article>"
        for s in p["secs"])
    faq = "".join(f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in p["faq"])
    more = "".join(f'<li><a href="{page_path(k, l)}">{esc(C[l].PAGES[k]["nav"])}</a></li>' for k in ORDER if k != key)
    legal = "".join(f'<a href="/{h}">{esc(t)}</a>' for h, t in ui["legal"])
    desc = p["desc"]
    return f"""<!doctype html>
<html lang="{l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(p["title"])}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="{url}">
{alts}
<meta name="theme-color" content="#0d0a38">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mey Society"><meta property="og:locale" content="{LOCALE[l]}">
<meta property="og:url" content="{url}"><meta property="og:title" content="{esc(p["title"])}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{DOMAIN}/{img}"><meta property="og:image:alt" content="{esc(p["alt"])}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/assets/favicon-32.png" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/fonts/geist-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/{img}" as="image" fetchpriority="high">
<link rel="stylesheet" href="/seo.css">
<script type="application/ld+json">{jsonld(key, l, p, ui)}</script>
</head>
<body>
<header class="top"><div class="wrap">
  <a class="top__logo" href="{home}"><img src="/assets/apple-touch-icon.png" alt="" width="38" height="38">Mey Society</a>
  <nav class="top__langs" aria-label="{esc(ui["lang"])}">{langs}</nav>
  <a class="btn btn--primary top__cta" href="{contact}">{esc(ui["contact"])}</a>
</div></header>
<main>
  <nav class="crumbs wrap" aria-label="Breadcrumb"><ol><li><a href="{home}">{esc(ui["home"])}</a></li><li aria-current="page">{esc(p["nav"])}</li></ol></nav>
  <section class="hero wrap">
    <div>
      <p class="eyebrow">Mey Society · Ibiza</p>
      <h1>{esc(p["h1"])}</h1>
      <p class="lead">{esc(p["lead"])}</p>
      <div class="hero__btns"><a class="btn btn--primary" href="{contact}">{esc(ui["contact"])}</a>{btn2}</div>
    </div>
    <div class="hero__media"><img src="/{img}" alt="{esc(p["alt"])}" width="{w}" height="{hgt}" fetchpriority="high"></div>
  </section>
  <section class="sec"><div class="wrap panels">{secs}</div></section>
  {fleet_block(p["fleet"], ui) if p.get("fleet") else ""}
  <section class="sec faq"><div class="wrap"><h2>{esc(ui["faq"])}</h2>{faq}</div></section>
  <section class="sec"><div class="wrap"><div class="cta"><h2>{esc(ui["ctaH"])}</h2><p>{esc(ui["reply"])}</p><a class="btn btn--primary" href="{contact}">{esc(ui["contact"])}</a></div></div></section>
  <section class="sec more"><div class="wrap"><h2>{esc(ui["others"])}</h2><ul>{more}</ul></div></section>
</main>
<footer class="foot"><div class="wrap">{esc(ui["foot"])}<nav aria-label="Legal">{legal}</nav></div></footer>
</body>
</html>
"""


def svc_nav(l):
    """The service links in the home page footer (crawlable internal links), one block per language."""
    ui = C[l].UI
    # data-abrir / data-svc: on the home page a tap opens the same page as the service's card (the href stays for Google)
    links = "".join(f'<a href="{page_path(k, l)}" data-abrir="{META[k][1]}" data-svc="{META[k][2]}">{esc(C[l].PAGES[k]["nav"])}</a>' for k in ORDER)
    label = {"es": "Nuestros servicios", "en": "Our services", "it": "I nostri servizi", "fr": "Nos services", "de": "Unsere Leistungen"}[l]
    return (f'<!--seo-svc--><details class="foot__more" data-no-i18n><summary>{esc(label)}</summary>'
            f'<nav class="foot__legal foot__svc" aria-label="{esc(ui["services"])}">{links}</nav></details><!--/seo-svc-->')


def home_head(htmltext, l):
    """Language alternates of the home page as /en/ /it/... folders."""
    alts = "\n".join(f'<link rel="alternate" hreflang="{x}" href="{DOMAIN}{home_url(x)}">' for x in LANGS)
    alts += f'\n<link rel="alternate" hreflang="x-default" href="{DOMAIN}/">'
    htmltext = re.sub(r'(<link rel="alternate" hreflang="[^"]+" href="[^"]*">\n?)+', alts + "\n", htmltext, count=1)
    htmltext = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{DOMAIN}{home_url(l)}">', htmltext, count=1)
    htmltext = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{DOMAIN}{home_url(l)}">', htmltext, count=1)
    return htmltext


def put_nav(htmltext, l):
    nav = svc_nav(l)
    if "<!--seo-svc-->" in htmltext:
        return re.sub(r"<!--seo-svc-->.*?<!--/seo-svc-->", lambda m: nav, htmltext, count=1, flags=re.S)
    return htmltext.replace('<nav class="foot__legal" aria-label="Legal">', nav + '\n      <nav class="foot__legal" aria-label="Legal">', 1)


def write(rel, text):
    path = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
    if old != text: open(path, "w", encoding="utf-8").write(text)


def build_pages():
    for key in ORDER:
        for l in LANGS:
            write(page_path(key, l).lstrip("/") + "index.html", render(key, l))
    # the Spanish home page: folder alternates + service links in the footer
    idx = os.path.join(ROOT, "index.html")
    t = open(idx, encoding="utf-8").read()
    write("index.html", put_nav(home_head(t, "es"), "es"))


# text inside the agenda and planner sections (which the live script renders itself, so i18n.js skips them)
NOSCRIPT = {
    ">Agenda de clubs Ibiza 2027<": [">Ibiza club calendar 2027<", ">Calendario dei club di Ibiza 2027<", ">Agenda des clubs d'Ibiza 2027<", ">Clubkalender Ibiza 2027<"],
    "Line-ups de Pacha, Hï Ibiza, Ushuaïa, DC10, Amnesia y [UNVRS] en cuanto se anuncian, con mesas VIP y guestlists.": [
        "Line-ups for Pacha, Hï Ibiza, Ushuaïa, DC10, Amnesia and [UNVRS] as soon as they're announced, with VIP tables and guestlists.",
        "I line-up di Pacha, Hï Ibiza, Ushuaïa, DC10, Amnesia e [UNVRS] appena vengono annunciati, con tavoli VIP e guestlist.",
        "Les line-ups du Pacha, Hï Ibiza, Ushuaïa, DC10, Amnesia et [UNVRS] dès leur annonce, avec tables VIP et guestlists.",
        "Die Line-ups von Pacha, Hï Ibiza, Ushuaïa, DC10, Amnesia und [UNVRS], sobald sie angekündigt werden, mit VIP-Tischen und Gästelisten."],
    'aria-label="Agenda de clubs 2027"': ['aria-label="Club calendar 2027"', 'aria-label="Calendario dei club 2027"', 'aria-label="Agenda des clubs 2027"', 'aria-label="Clubkalender 2027"'],
    'aria-label="Diseña tu Ibiza"': ['aria-label="Design your Ibiza"', 'aria-label="Disegna la tua Ibiza"', 'aria-label="Imaginez votre Ibiza"', 'aria-label="Gestalte dein Ibiza"'],
    ">Diseña tu Ibiza<": [">Design your Ibiza<", ">Disegna la tua Ibiza<", ">Imaginez votre Ibiza<", ">Gestalte dein Ibiza<"],
    "Planificador de viaje día a día con villa, barco, Formentera, motos de agua, chef, DJ y mesas VIP.": [
        "Day-by-day trip planner with villa, boat, Formentera, jet skis, chef, DJ and VIP tables.",
        "Pianificatore di viaggio giorno per giorno con villa, barca, Formentera, moto d'acqua, chef, DJ e tavoli VIP.",
        "Planificateur de voyage jour par jour avec villa, bateau, Formentera, jet-skis, chef, DJ et tables VIP.",
        "Tag-für-Tag-Reiseplaner mit Villa, Boot, Formentera, Jetskis, Koch, DJ und VIP-Tischen."],
}


def build_homes():
    """/en/ /it/ /fr/ /de/: the home page with its text already translated in the HTML, using the site's own i18n.js."""
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["node", os.path.join(ROOT, "tools", "seo", "prerender.mjs"), ROOT, d, *LANGS[1:]], check=True)
        for l in LANGS[1:]:
            out = open(os.path.join(d, l + ".html"), encoding="utf-8").read()
            out = out.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">', 1)
            out = re.sub(r'href="#', f'href="/{l}/#', out)
            out = re.sub(r'href="legal/', f'href="{l}/legal/', out)  # each language links to its own legal pages
            out = home_head(out, l)
            out = re.sub(r'<meta property="og:locale" content="[^"]*">', f'<meta property="og:locale" content="{LOCALE[l]}">', out, count=1)
            out = put_nav(out, l)
            for es, tr in NOSCRIPT.items(): out = out.replace(es, tr[LANGS.index(l) - 1])
            write(f"{l}/index.html", out)
            print("home", l, len(out))


def build_sitemap():
    today = date.today().isoformat()
    urls = []
    def entry(paths, prio, imgs=()):
        for l in LANGS:
            alts = "".join(f'\n    <xhtml:link rel="alternate" hreflang="{x}" href="{DOMAIN}{paths[x]}"/>' for x in LANGS)
            alts += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{DOMAIN}{paths["es"]}"/>'
            im = "".join(f"\n    <image:image><image:loc>{DOMAIN}/{i}</image:loc></image:image>" for i in imgs)
            urls.append(f"  <url>\n    <loc>{DOMAIN}{paths[l]}</loc>\n    <lastmod>{today}</lastmod>\n    <priority>{prio if l == 'es' else round(prio - .1, 1)}</priority>{alts}{im}\n  </url>")
    entry({l: home_url(l) for l in LANGS}, 1.0, ["assets/og-image.jpg"])
    for k in ORDER:
        entry({l: page_path(k, l) for l in LANGS}, .9, [META[k][0]])
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
           'xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + "\n".join(urls) + "\n</urlset>\n")
    write("sitemap.xml", xml)
    write("robots.txt", f"User-agent: *\nAllow: /\nDisallow: /tools/\n\nSitemap: {DOMAIN}/sitemap.xml\n")


if __name__ == "__main__":
    build_pages()
    if "--pages" not in sys.argv: build_homes()
    build_sitemap()
    print("ok", BOATS, "boats")
