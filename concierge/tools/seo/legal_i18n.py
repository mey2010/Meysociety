#!/usr/bin/env python3
"""Legal pages in English, Italian, French and German: /en/legal/, /it/legal/, /fr/legal/, /de/legal/.

The Spanish pages in /legal/ are the originals. When one of them changes, change the same text here and run:
    python3 tools/seo/legal_i18n.py
It also adds the hreflang links between the five versions of each page (Spanish ones included).
"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SITE = "https://www.meysociety.com"
PAGES = ["aviso-legal", "privacidad", "cookies", "terminos"]
MAIL = '<a href="mailto:ibiza@meysociety.com">ibiza@meysociety.com</a>'

L = {}

# ------------------------------------------------------------------ English
L["en"] = {
 "foot": "Mey Society · Private concierge · Ibiza, Balearic Islands",
 "links": ["Legal notice", "Privacy policy", "Cookie policy", "Terms and conditions"],
 "aviso-legal": ("Legal notice", "Legal notice of Mey Society, private concierge in Ibiza: owner, terms of use and liability.", f"""
<h1>Legal notice</h1><p class="upd">Last updated: 9 November 2026</p>
<p>In accordance with article 10 of Spanish Law 34/2002 on Information Society Services and Electronic Commerce (LSSI-CE), the details of the owner of this website are set out below.</p>
<h2>Owner</h2>
<table><tr><th>Name</th><td>Mario Álvarez, owner of the Mey Society project</td></tr>
<tr><th>Tax ID (NIF)</th><td>****3282*</td></tr>
<tr><th>Location</th><td>Ibiza, Balearic Islands, Spain</td></tr>
<tr><th>Email</th><td>{MAIL}</td></tr>
<tr><th>Website</th><td>https://www.meysociety.com</td></tr></table>
<h2>Project status</h2>
<p>Mey Society is a project in preparation. For now it answers enquiries and does not yet handle bookings or charge any amount. When commercial activity begins, this notice will be completed with the owner's address.</p>
<h2>Purpose</h2>
<p>Mey Society provides a private concierge service: it designs and coordinates plans in Ibiza and Formentera and puts the client in touch with providers that hold the required licences (tourist accommodation, yacht charter, vehicle rental, transport, restaurants and leisure). Each provider supplies and invoices its own service. Mey Society charges the client no fee: it receives a commission from the provider, included in the price of the service.</p>
<h2>Terms of use</h2>
<p>Access to this site is free and implies acceptance of this notice. Users agree to use the site lawfully and not to give false information in the forms.</p>
<h2>Intellectual property</h2>
<p>The texts, design, logo and code of this site belong to its owner or are used under licence. The aerial photographs and terrain of the map come from the Spanish National Geographic Institute (PNOA and MDT25, CC BY 4.0) and the locations from Overture Maps Foundation (CDLA-Permissive-2.0). Sample images are identified as such.</p>
<h2>Liability</h2>
<p>Information about places, opening hours and services is for guidance only and may change. The final terms of each service are those of the provider that supplies it, which are sent in writing before payment.</p>
<h2>Applicable law</h2>
<p>This notice is governed by Spanish law. Any dispute will be submitted to the courts that are competent under consumer protection rules.</p>
"""),
 "privacidad": ("Privacy policy", "How Mey Society, private concierge in Ibiza, processes your personal data and how to exercise your rights.", f"""
<h1>Privacy policy</h1><p class="upd">Last updated: 30 December 2026</p>
<p>This policy explains how we process the personal data you give us when you use this website, in accordance with Regulation (EU) 2016/679 (GDPR) and Spanish Organic Law 3/2018 (LOPDGDD).</p>
<h2>Data controller</h2>
<p>Mario Álvarez, owner of the Mey Society project, Ibiza (Balearic Islands, Spain). Contact: {MAIL}.</p>
<h2>What data we process</h2>
<ul><li>What you write in the contact form: name, number of guests, dates, preferences and comments.</li>
<li>What you send us by WhatsApp or email when you ask for a proposal.</li>
<li>Your itinerary details if you are a client (bookings, times and places), to show them to you in the client area.</li></ul>
<h2>Why we use it and on what legal basis</h2>
<table><tr><th>Purpose</th><th>Legal basis</th></tr>
<tr><td>Replying to your request and preparing your proposal</td><td>Pre-contractual steps taken at your request (art. 6.1.b GDPR)</td></tr>
<tr><td>Organising and coordinating the services booked</td><td>Performance of the contract (art. 6.1.b GDPR)</td></tr>
<tr><td>Meeting accounting and tax obligations</td><td>Legal obligation (art. 6.1.c GDPR)</td></tr>
<tr><td>Website analytics, only if you accept it</td><td>Consent (art. 6.1.a GDPR)</td></tr>
<tr><td>Visit statistics without cookies (Cloudflare Web Analytics), to know how many people visit the website and whether it loads well</td><td>Legitimate interest (art. 6.1.f GDPR)</td></tr></table>
<h2>How long we keep it</h2>
<p>Requests that do not end in a booking are deleted after 12 months. Client data is kept for as long as the relationship lasts and then for the legal periods (up to 6 years for accounting and tax records).</p>
<h2>Who we share it with</h2>
<p>Only with the providers that supply the services you ask us for (villa, boat, restaurant, club, transport), and only the data needed for your booking. If you write to us by WhatsApp or email, those services (WhatsApp Ireland Ltd., Proton AG) process the messages under their own policies. The website is hosted by Cloudflare, Inc., which acts as data processor and handles technical connection data (such as your IP address) to serve the website, protect it and count visits in aggregate. Cloudflare may process it outside the European Union under the EU-U.S. Data Privacy Framework and standard contractual clauses. We do not sell your data or use it for third-party advertising.</p>
<h2>Your rights</h2>
<p>You can ask for access, rectification, erasure, objection, restriction and portability of your data, and withdraw your consent, by writing to {MAIL}. If you think we have not handled your request properly, you can complain to the Spanish Data Protection Agency (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>) or to the data protection authority of your country.</p>
<h2>Minors</h2>
<p>Nightlife services (VIP tables, guestlists) are for over-18s only. We do not knowingly collect data from children under 14.</p>
"""),
 "cookies": ("Cookie policy", "Which cookies and storage the Mey Society website uses and how to change your choice.", f"""
<h1>Cookie policy</h1><p class="upd">Last updated: 30 December 2026</p>
<p>This website keeps very little data in your browser, and almost all of it is needed for the site to work or to remember your preferences.</p>
<h2>Own storage (necessary or preference)</h2>
<table><tr><th>Name</th><th>What it is for</th><th>Duration</th></tr>
<tr><td>mey-lang</td><td>Remembering the language you chose</td><td>Until you delete it</td></tr>
<tr><td>mey-theme</td><td>Remembering light or dark mode</td><td>Until you delete it</td></tr>
<tr><td>mey-admin</td><td>Keeping the admin session open</td><td>Until you log out or close the browser</td></tr>
<tr><td>mey-itineraries-v1</td><td>Saving client-area itineraries in this browser</td><td>Until you delete it</td></tr>
<tr><td>mey-notify-*</td><td>Remembering which itinerary change alerts you have already seen</td><td>Until you delete it</td></tr>
<tr><td>mey-consent</td><td>Remembering whether you accepted or rejected analytics</td><td>Until you delete it</td></tr></table>
<p>This data is stored with localStorage or sessionStorage, is not sent to any server and needs no consent because it is necessary or requested by you (art. 22.2 LSSI-CE).</p>
<h2>Analytics (optional)</h2>
<p>If it is switched on, we use one of these options:</p>
<ul><li><b>Plausible Analytics</b>: uses no cookies and collects no personal data; it only counts visits in aggregate.</li>
<li><b>Google Analytics 4</b>: uses the cookies <code>_ga</code> and <code>_ga_*</code> (up to 2 years) to measure visits anonymously. It is only switched on if you tap “Accept” in the notice; if you tap “Reject”, it is not installed.</li></ul>
<h2>Visit statistics without cookies</h2>
<p>The provider that hosts the website, Cloudflare, measures visits with <b>Cloudflare Web Analytics</b>. It uses no cookies, stores nothing in your browser and does not identify people: it only counts, in aggregate, visits, pages viewed, country, device type, referring page and loading speed. That is why it does not need your consent.</p>
<h2>How to change your choice</h2>
<p>You can delete this site's data from your browser settings; the next time you visit we will ask you again. You can also write to us at {MAIL}.</p>
"""),
 "terminos": ("Terms and conditions", "Terms of the Mey Society concierge service in Ibiza: how we work, bookings, payments, cancellations and liability.", f"""
<h1>Terms and conditions</h1>
<p class="upd">Last updated: 19 November 2026</p>
<p>These terms govern the use of this website and the Mey Society concierge service. By asking for a proposal or confirming a booking, you accept them.</p>
<h2>1. Who we are</h2>
<p>Mario Álvarez, owner of the Mey Society project, based in Ibiza (Balearic Islands, Spain), hereinafter “Mey Society”. Contact: {MAIL}. The owner's full details are in the <a href="aviso-legal.html">legal notice</a>.</p>
<h2>2. What we do (and what we don't)</h2>
<p>Mey Society provides a <b>concierge service</b>: it advises you, designs your plan and handles bookings with third-party providers on your behalf (tourist accommodation, yacht charter, vehicle rental, transport, restaurants, beach clubs and nightlife venues).</p>
<ul>
<li>Each service is <b>supplied and invoiced by the provider</b> that offers it, which holds the licences required for its activity. Your contract for that service is with the provider and is governed by its terms, which we send you before you pay.</li>
<li>Mey Society <b>is not</b> a travel agency, does not organise package travel and does not sell tickets. It does not own the villas, boats, vehicles or venues.</li>
<li>Guestlists and other perks at nightlife venues are a <b>courtesy</b>, never a product for sale, and always depend on the venue's capacity and right of admission. Their terms are in <a href="#guestlists">section 5</a>.</li>
</ul>
<h2>3. Proposals and bookings</h2>
<ul>
<li>The proposal we send you shows each service, its provider and its final price. It is valid for the period stated in it; if none is stated, 48 hours.</li>
<li>Availability is not guaranteed until the provider confirms the booking and receives the payment or deposit it requires.</li>
<li>The information you give us must be true. For some services the provider may ask for documents (ID, boating licence, driving licence) or a security deposit.</li>
</ul>
<h2>4. Prices and payments</h2>
<ul>
<li>The price of each service is the provider's, with the applicable taxes, and is paid to the provider or through the method it indicates.</li>
<li>The Mey Society service <b>has no separate cost</b> for you: Mey Society receives a commission from the provider, included in the price of the service.</li>
<li>Fuel, deposits, minimum spends, tourist taxes and extras not included are detailed in the proposal for each service.</li>
</ul>
<h2 id="guestlists">5. Complimentary guestlist promotion</h2>
<p>When you book services through Mey Society you may receive complimentary guestlists for clubs and beach clubs in Ibiza, on this scale:</p>
<ul>
<li><b>1 service booked:</b> 1 guestlist.</li>
<li><b>2 services booked:</b> 3 guestlists.</li>
<li><b>3 or more services booked:</b> 4 guestlists or more, depending on the stay.</li>
</ul>
<ul>
<li><b>What counts as a service:</b> each service confirmed and paid to the provider, of these types: villa or accommodation, boat, jet ski, motorbike, car, transfer, private chef, club tables, DJ or Formentera Experience.</li>
<li><b>Free of charge:</b> guestlists are a gift. They have no added cost, are not included in the price of any service and cannot be exchanged for money, discounts or other services.</li>
<li><b>What a guestlist is:</b> your name (and your companions', if agreed) on a club's entry list for a specific night. The exact perks (priority entry, free or discounted entry, latest arrival time) are set by each club and we confirm them before the date.</li>
<li><b>Availability:</b> places are limited and depend on each club, the date, capacity and its right of admission. If the chosen club has no availability, we will suggest another club or date; if that is not possible either, the courtesy is not replaced by any financial compensation.</li>
<li><b>Age and entry:</b> over-18s only, with valid ID. Each club may apply its own dress code and entry rules.</li>
<li><b>Use:</b> guestlists are personal to the stay booked and cannot be resold or passed to third parties. If you cancel the services that gave rise to the courtesy, the related guestlists no longer apply.</li>
<li><b>Validity:</b> this promotion may be changed or ended at any time; courtesies already confirmed in writing will be honoured.</li>
</ul>
<h2 id="amigos">5a. Mey Friends programme (refer a friend)</h2>
<ul>
<li><b>How it works:</b> each client can create a personal code on the website (for example, MEY-ANA-7K2) and a link to share. A referral counts when the referred person contacts us through that link or quotes the code.</li>
<li><b>When it counts:</b> the referred person must be a new Mey Society client, over 18, and confirm and pay for at least one of the services listed in section 5. Cancelled bookings and self-referrals do not count.</li>
<li><b>What the referrer receives:</b> 2 complimentary guestlists for each friend whose booking meets the above. From the third friend, access to “Mey Club”: line-up alerts as soon as they are published, exclusive attention and priority access to guestlists.</li>
<li><b>What the friend receives:</b> 1 complimentary welcome guestlist on their first booking.</li>
<li><b>Guestlist terms:</b> those in section 5 (free of charge, availability, age and use). They cannot be exchanged for money, discounts or other services.</li>
<li><b>Verification:</b> Mey Society checks each referral before assigning the courtesies and may reject those that do not meet these terms or misuse the programme.</li>
<li><b>Validity:</b> the programme may be changed or ended at any time; courtesies already confirmed in writing will be honoured.</li>
</ul>
<h2>6. Changes and cancellations</h2>
<ul>
<li>Each booking is governed by the <b>provider's cancellation policy</b>, which you receive in writing before paying. We help you with any change or cancellation.</li>
<li>If a provider cancels or cannot supply the service (for example, because of bad weather on a boat trip), we find you an equivalent alternative or arrange with them the refund due under their terms.</li>
</ul>
<p class="note">Right of withdrawal: under article 103 of Spanish Royal Legislative Decree 1/2007, there is no right of withdrawal for accommodation, transport, vehicle rental, catering or leisure services booked for a specific date or period.</p>
<h2>7. Your obligations</h2>
<ul>
<li>Respecting the rules of each provider and each place (maximum capacity of villas and boats, schedules, house and navigation rules, dress code).</li>
<li>Being liable for damage that you or your companions cause to properties, boats or vehicles.</li>
<li>Nightlife services are for <b>over-18s only</b>. No services are arranged for unlawful activities.</li>
</ul>
<h2>8. Liability</h2>
<p>Mey Society is responsible for its own work: advising you diligently and handling your bookings correctly. The proper supply of each service (condition of the villa, boat or vehicle, quality of service, safety) is the responsibility of the provider that supplies it. Mey Society is not liable for force majeure or for third-party decisions outside its control, such as a venue's right of admission or the weather.</p>
<p>Nothing above limits the rights the law gives you as a consumer.</p>
<h2>9. Use of the website and the client area</h2>
<p>Information about places, opening hours and services is for guidance only. Photos of the fleet and the villas are those supplied by the providers; content marked as “sample” is illustrative. The client-area access code is personal: do not share it.</p>
<h2>10. Personal data</h2>
<p>We process your data as explained in the <a href="privacidad.html">privacy policy</a>. To handle your bookings we give each provider only the data it needs.</p>
<h2>11. Complaints and applicable law</h2>
<p>You can write to us at {MAIL}; we reply within 10 working days at most. These terms are governed by Spanish law. If you are a consumer, the courts of your place of residence will have jurisdiction. You can also contact the Directorate-General for Consumer Affairs of the Government of the Balearic Islands or the consumer bodies of your country.</p>
<p class="note">This is a translation for your convenience. If there is any discrepancy, the Spanish version prevails.</p>
"""),
}

# ------------------------------------------------------------------ Italiano
L["it"] = {
 "foot": "Mey Society · Concierge privato · Ibiza, Isole Baleari",
 "links": ["Note legali", "Informativa sulla privacy", "Cookie policy", "Termini e condizioni"],
 "aviso-legal": ("Note legali", "Note legali di Mey Society, concierge privato a Ibiza: titolare, condizioni d'uso e responsabilità.", f"""
<h1>Note legali</h1><p class="upd">Ultimo aggiornamento: 9 novembre 2026</p>
<p>Ai sensi dell'articolo 10 della legge spagnola 34/2002 sui servizi della società dell'informazione e sul commercio elettronico (LSSI-CE), si riportano i dati del titolare di questo sito web.</p>
<h2>Titolare</h2>
<table><tr><th>Nome</th><td>Mario Álvarez, titolare del progetto Mey Society</td></tr>
<tr><th>Codice fiscale (NIF)</th><td>****3282*</td></tr>
<tr><th>Sede</th><td>Ibiza, Isole Baleari, Spagna</td></tr>
<tr><th>Email</th><td>{MAIL}</td></tr>
<tr><th>Sito web</th><td>https://www.meysociety.com</td></tr></table>
<h2>Stato del progetto</h2>
<p>Mey Society è un progetto in preparazione. Per ora risponde alle richieste e non gestisce ancora prenotazioni né incassa alcun importo. Quando inizierà l'attività commerciale, queste note saranno completate con l'indirizzo del titolare.</p>
<h2>Oggetto</h2>
<p>Mey Society offre un servizio di concierge privato: progetta e coordina piani a Ibiza e Formentera e mette in contatto il cliente con fornitori in possesso delle licenze necessarie (alloggi turistici, noleggio di imbarcazioni, noleggio di veicoli, trasporto, ristorazione e intrattenimento). Ogni fornitore presta e fattura il proprio servizio. Mey Society non applica alcuna tariffa al cliente: riceve una commissione dal fornitore, inclusa nel prezzo del servizio.</p>
<h2>Condizioni d'uso</h2>
<p>L'accesso a questo sito è gratuito e implica l'accettazione di queste note. L'utente si impegna a usare il sito in modo lecito e a non fornire dati falsi nei moduli.</p>
<h2>Proprietà intellettuale</h2>
<p>I testi, il design, il logo e il codice di questo sito appartengono al titolare o sono usati su licenza. Le fotografie aeree e il rilievo della mappa provengono dall'Istituto Geografico Nazionale spagnolo (PNOA e MDT25, CC BY 4.0) e le località da Overture Maps Foundation (CDLA-Permissive-2.0). Le immagini di esempio sono indicate come tali.</p>
<h2>Responsabilità</h2>
<p>Le informazioni su luoghi, orari e servizi sono indicative e possono cambiare. Le condizioni definitive di ogni servizio sono quelle del fornitore che lo presta, inviate per iscritto prima del pagamento.</p>
<h2>Legge applicabile</h2>
<p>Queste note sono regolate dalla legge spagnola. Per qualsiasi controversia sono competenti i tribunali previsti dalla normativa a tutela dei consumatori.</p>
"""),
 "privacidad": ("Informativa sulla privacy", "Come Mey Society, concierge privato a Ibiza, tratta i tuoi dati personali e come esercitare i tuoi diritti.", f"""
<h1>Informativa sulla privacy</h1><p class="upd">Ultimo aggiornamento: 30 dicembre 2026</p>
<p>Questa informativa spiega come trattiamo i dati personali che ci fornisci usando questo sito, ai sensi del Regolamento (UE) 2016/679 (GDPR) e della legge organica spagnola 3/2018 (LOPDGDD).</p>
<h2>Titolare del trattamento</h2>
<p>Mario Álvarez, titolare del progetto Mey Society, Ibiza (Isole Baleari, Spagna). Contatto: {MAIL}.</p>
<h2>Quali dati trattiamo</h2>
<ul><li>Quelli che scrivi nel modulo di contatto: nome, numero di persone, date, preferenze e commenti.</li>
<li>Quelli che ci invii via WhatsApp o email quando chiedi una proposta.</li>
<li>I dati del tuo itinerario se sei cliente (prenotazioni, orari e luoghi), per mostrarteli nell'area clienti.</li></ul>
<h2>Per cosa li usiamo e con quale base giuridica</h2>
<table><tr><th>Finalità</th><th>Base giuridica</th></tr>
<tr><td>Rispondere alla tua richiesta e preparare la tua proposta</td><td>Misure precontrattuali su tua richiesta (art. 6.1.b GDPR)</td></tr>
<tr><td>Organizzare e coordinare i servizi prenotati</td><td>Esecuzione del contratto (art. 6.1.b GDPR)</td></tr>
<tr><td>Adempiere agli obblighi contabili e fiscali</td><td>Obbligo di legge (art. 6.1.c GDPR)</td></tr>
<tr><td>Statistiche del sito, solo se le accetti</td><td>Consenso (art. 6.1.a GDPR)</td></tr>
<tr><td>Statistiche delle visite senza cookie (Cloudflare Web Analytics), per sapere quante persone visitano il sito e se si carica bene</td><td>Legittimo interesse (art. 6.1.f GDPR)</td></tr></table>
<h2>Per quanto tempo li conserviamo</h2>
<p>Le richieste che non si concludono con una prenotazione vengono cancellate dopo 12 mesi. I dati dei clienti sono conservati per tutta la durata del rapporto e, successivamente, per i termini di legge (fino a 6 anni per la documentazione contabile e fiscale).</p>
<h2>A chi li comunichiamo</h2>
<p>Solo ai fornitori che prestano i servizi che ci chiedi (villa, barca, ristorante, club, trasporto), e solo i dati necessari per la tua prenotazione. Se ci scrivi via WhatsApp o email, questi servizi (WhatsApp Ireland Ltd., Proton AG) trattano i messaggi secondo le proprie politiche. Il sito è ospitato da Cloudflare, Inc., che agisce come responsabile del trattamento e tratta i dati tecnici della connessione (come l'indirizzo IP) per servire il sito, proteggerlo e contare le visite in forma aggregata. Cloudflare può trattarli fuori dall'Unione europea con le garanzie del Data Privacy Framework UE-USA e delle clausole contrattuali tipo. Non vendiamo i tuoi dati né li usiamo per pubblicità di terzi.</p>
<h2>I tuoi diritti</h2>
<p>Puoi chiedere l'accesso, la rettifica, la cancellazione, l'opposizione, la limitazione e la portabilità dei tuoi dati, e revocare il consenso, scrivendo a {MAIL}. Se ritieni che non abbiamo gestito correttamente la tua richiesta, puoi presentare reclamo all'Agenzia spagnola per la protezione dei dati (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>) o all'autorità del tuo paese.</p>
<h2>Minori</h2>
<p>I servizi di vita notturna (tavoli VIP, guestlist) sono riservati ai maggiorenni. Non raccogliamo consapevolmente dati di minori di 14 anni.</p>
"""),
 "cookies": ("Cookie policy", "Quali cookie e quale memoria usa il sito di Mey Society e come cambiare la tua scelta.", f"""
<h1>Cookie policy</h1><p class="upd">Ultimo aggiornamento: 30 dicembre 2026</p>
<p>Questo sito salva pochissimi dati nel tuo browser, e quasi tutti sono necessari per farlo funzionare o per ricordare le tue preferenze.</p>
<h2>Memoria propria (necessaria o di preferenza)</h2>
<table><tr><th>Nome</th><th>A cosa serve</th><th>Durata</th></tr>
<tr><td>mey-lang</td><td>Ricordare la lingua che hai scelto</td><td>Finché non lo cancelli</td></tr>
<tr><td>mey-theme</td><td>Ricordare la modalità chiara o scura</td><td>Finché non lo cancelli</td></tr>
<tr><td>mey-admin</td><td>Mantenere aperta la sessione di amministrazione</td><td>Fino alla disconnessione o alla chiusura del browser</td></tr>
<tr><td>mey-itineraries-v1</td><td>Salvare gli itinerari dell'area clienti in questo browser</td><td>Finché non lo cancelli</td></tr>
<tr><td>mey-notify-*</td><td>Ricordare quali avvisi di modifica dell'itinerario hai già visto</td><td>Finché non lo cancelli</td></tr>
<tr><td>mey-consent</td><td>Ricordare se hai accettato o rifiutato le statistiche</td><td>Finché non lo cancelli</td></tr></table>
<p>Questi dati sono salvati con localStorage o sessionStorage, non vengono inviati a nessun server e non richiedono consenso perché necessari o richiesti da te (art. 22.2 LSSI-CE).</p>
<h2>Statistiche (facoltative)</h2>
<p>Se attivate, usiamo una di queste opzioni:</p>
<ul><li><b>Plausible Analytics</b>: non usa cookie né raccoglie dati personali; conta solo le visite in forma aggregata.</li>
<li><b>Google Analytics 4</b>: usa i cookie <code>_ga</code> e <code>_ga_*</code> (fino a 2 anni) per misurare le visite in forma anonima. Si attiva solo se tocchi «Accetta» nell'avviso; se tocchi «Rifiuta», non viene installato.</li></ul>
<h2>Statistiche delle visite senza cookie</h2>
<p>Il fornitore che ospita il sito, Cloudflare, misura le visite con <b>Cloudflare Web Analytics</b>. Non usa cookie, non salva nulla nel tuo browser e non identifica le persone: conta solo, in forma aggregata, visite, pagine viste, paese, tipo di dispositivo, pagina di provenienza e velocità di caricamento. Per questo non richiede il tuo consenso.</p>
<h2>Come cambiare la tua scelta</h2>
<p>Puoi cancellare i dati di questo sito dalle impostazioni del browser; alla prossima visita te lo chiederemo di nuovo. Puoi anche scriverci a {MAIL}.</p>
"""),
 "terminos": ("Termini e condizioni", "Condizioni del servizio di concierge di Mey Society a Ibiza: come lavoriamo, prenotazioni, pagamenti, cancellazioni e responsabilità.", f"""
<h1>Termini e condizioni</h1>
<p class="upd">Ultimo aggiornamento: 19 novembre 2026</p>
<p>Queste condizioni regolano l'uso di questo sito e il servizio di concierge di Mey Society. Chiedendo una proposta o confermando una prenotazione, le accetti.</p>
<h2>1. Chi siamo</h2>
<p>Mario Álvarez, titolare del progetto Mey Society, con sede a Ibiza (Isole Baleari, Spagna), di seguito «Mey Society». Contatto: {MAIL}. I dati completi del titolare sono nelle <a href="aviso-legal.html">note legali</a>.</p>
<h2>2. Cosa facciamo (e cosa no)</h2>
<p>Mey Society offre un <b>servizio di concierge</b>: ti consiglia, progetta il tuo piano e gestisce per tuo conto le prenotazioni con fornitori terzi (alloggi turistici, noleggio di imbarcazioni, noleggio di veicoli, trasporto, ristorazione, beach club e locali notturni).</p>
<ul>
<li>Ogni servizio è <b>prestato e fatturato dal fornitore</b> che lo offre, in possesso delle licenze richieste per la sua attività. Il tuo contratto per quel servizio è con il fornitore e si regola secondo le sue condizioni, che ti inviamo prima del pagamento.</li>
<li>Mey Society <b>non è</b> un'agenzia di viaggi, non organizza pacchetti turistici e non vende biglietti. Non è proprietaria di ville, imbarcazioni, veicoli o locali.</li>
<li>Le guestlist e gli altri vantaggi nei locali sono una <b>cortesia</b>, mai un prodotto in vendita, e dipendono sempre dalla capienza e dal diritto di ammissione del locale. Le loro condizioni sono nel <a href="#guestlists">punto 5</a>.</li>
</ul>
<h2>3. Proposte e prenotazioni</h2>
<ul>
<li>La proposta che ti inviamo indica ogni servizio, il suo fornitore e il prezzo finale. È valida per il periodo indicato; se non indicato, 48 ore.</li>
<li>La disponibilità non è garantita finché il fornitore non conferma la prenotazione e riceve il pagamento o l'acconto richiesto.</li>
<li>I dati che ci fornisci devono essere veritieri. Per alcuni servizi il fornitore può chiedere documenti (identità, patente nautica, patente di guida) o una cauzione.</li>
</ul>
<h2>4. Prezzi e pagamenti</h2>
<ul>
<li>I prezzi di ogni servizio sono quelli del fornitore, con le imposte applicabili, e si pagano al fornitore o tramite il mezzo da lui indicato.</li>
<li>Il servizio di Mey Society <b>non ha un costo a parte</b> per te: Mey Society riceve una commissione dal fornitore, inclusa nel prezzo del servizio.</li>
<li>Carburante, cauzioni, consumazioni minime, tasse di soggiorno ed extra non inclusi sono indicati nella proposta di ogni servizio.</li>
</ul>
<h2 id="guestlists">5. Promozione di guestlist in omaggio</h2>
<p>Prenotando servizi tramite Mey Society puoi ricevere guestlist in omaggio per club e beach club di Ibiza, secondo questa scala:</p>
<ul>
<li><b>1 servizio prenotato:</b> 1 guestlist.</li>
<li><b>2 servizi prenotati:</b> 3 guestlist.</li>
<li><b>3 o più servizi prenotati:</b> 4 guestlist o più, secondo il soggiorno.</li>
</ul>
<ul>
<li><b>Cosa conta come servizio:</b> ogni servizio confermato e pagato al fornitore, di questi tipi: villa o alloggio, barca, moto d'acqua, moto, auto, transfer, chef privato, tavoli nei club, DJ o Formentera Experience.</li>
<li><b>Gratuità:</b> le guestlist sono un regalo. Non hanno costi aggiuntivi, non sono incluse nel prezzo di alcun servizio e non sono convertibili in denaro, sconti o altri servizi.</li>
<li><b>Cos'è una guestlist:</b> l'inserimento del tuo nome (e di quello dei tuoi accompagnatori, se concordato) nella lista d'ingresso di un club per una serata precisa. I vantaggi esatti (accesso prioritario, ingresso gratuito o scontato, orario massimo di arrivo) li stabilisce ogni club e te li confermiamo prima della data.</li>
<li><b>Disponibilità:</b> i posti sono limitati e dipendono da ogni club, dalla data, dalla capienza e dal suo diritto di ammissione. Se il club scelto non ha disponibilità, ti proporremo un altro club o un'altra data; se nemmeno questo fosse possibile, la cortesia non è sostituita da alcun compenso economico.</li>
<li><b>Età e accesso:</b> solo per maggiorenni con documento d'identità valido. Ogni club può applicare il proprio dress code e le proprie regole d'ingresso.</li>
<li><b>Uso:</b> le guestlist sono personali per il soggiorno prenotato e non possono essere rivendute o cedute a terzi. Se cancelli i servizi che hanno dato diritto alla cortesia, le guestlist collegate perdono validità.</li>
<li><b>Validità:</b> questa promozione può essere modificata o terminare in qualsiasi momento; le cortesie già confermate per iscritto saranno rispettate.</li>
</ul>
<h2 id="amigos">5 bis. Programma Mey Friends (presenta un amico)</h2>
<ul>
<li><b>Come funziona:</b> ogni cliente può creare sul sito un codice personale (per esempio, MEY-ANA-7K2) e un link da condividere. Una presentazione conta quando la persona presentata ci contatta con quel link o indicando il codice.</li>
<li><b>Quando conta:</b> la persona presentata deve essere un nuovo cliente di Mey Society, maggiorenne, e confermare e pagare almeno uno dei servizi indicati nel punto 5. Non contano le prenotazioni cancellate né le autopresentazioni.</li>
<li><b>Cosa riceve chi presenta:</b> 2 guestlist in omaggio per ogni amico la cui prenotazione rispetta quanto sopra. Dal terzo amico, accesso a «Mey Club»: avvisi dei line-up appena pubblicati, attenzione esclusiva e accesso prioritario alle guestlist.</li>
<li><b>Cosa riceve l'amico:</b> 1 guestlist di benvenuto in omaggio alla prima prenotazione.</li>
<li><b>Condizioni delle guestlist:</b> quelle del punto 5 (gratuità, disponibilità, età e uso). Non sono convertibili in denaro, sconti o altri servizi.</li>
<li><b>Verifica:</b> Mey Society controlla ogni presentazione prima di assegnare le cortesie e può rifiutare quelle che non rispettano queste condizioni o fanno un uso fraudolento del programma.</li>
<li><b>Validità:</b> il programma può essere modificato o terminare in qualsiasi momento; le cortesie già confermate per iscritto saranno rispettate.</li>
</ul>
<h2>6. Modifiche e cancellazioni</h2>
<ul>
<li>Ogni prenotazione è regolata dalla <b>politica di cancellazione del fornitore</b>, che ricevi per iscritto prima del pagamento. Ti aiutiamo a gestire qualsiasi modifica o cancellazione.</li>
<li>Se un fornitore cancella o non può prestare il servizio (per esempio, per maltempo in un'uscita in barca), ti troviamo un'alternativa equivalente o gestiamo con lui il rimborso dovuto secondo le sue condizioni.</li>
</ul>
<p class="note">Diritto di recesso: ai sensi dell'articolo 103 del Regio Decreto Legislativo spagnolo 1/2007, non esiste diritto di recesso per i servizi di alloggio, trasporto, noleggio di veicoli, ristorazione o tempo libero prenotati per una data o un periodo precisi.</p>
<h2>7. I tuoi obblighi</h2>
<ul>
<li>Rispettare le regole di ogni fornitore e di ogni luogo (capienza massima di ville e imbarcazioni, orari, regole di convivenza e di navigazione, dress code).</li>
<li>Rispondere dei danni che tu o i tuoi accompagnatori causate a proprietà, imbarcazioni o veicoli.</li>
<li>I servizi di vita notturna sono solo per <b>maggiorenni</b>. Non si gestiscono servizi per attività illecite.</li>
</ul>
<h2>8. Responsabilità</h2>
<p>Mey Society risponde del proprio lavoro: consigliarti con diligenza e gestire correttamente le tue prenotazioni. La corretta prestazione di ogni servizio (stato della villa, dell'imbarcazione o del veicolo, qualità del servizio, sicurezza) è responsabilità del fornitore che lo presta. Mey Society non risponde di cause di forza maggiore né di decisioni di terzi fuori dal suo controllo, come il diritto di ammissione di un locale o le condizioni meteo.</p>
<p>Nulla di quanto sopra limita i diritti che la legge ti riconosce come consumatore.</p>
<h2>9. Uso del sito e dell'area clienti</h2>
<p>Le informazioni su luoghi, orari e servizi sono indicative. Le foto della flotta e delle ville sono quelle fornite dai fornitori; i contenuti indicati come «esempio» sono illustrativi. Il codice di accesso all'area clienti è personale: non condividerlo.</p>
<h2>10. Dati personali</h2>
<p>Trattiamo i tuoi dati come spiegato nell'<a href="privacidad.html">informativa sulla privacy</a>. Per gestire le tue prenotazioni comunichiamo a ogni fornitore solo i dati necessari.</p>
<h2>11. Reclami e legge applicabile</h2>
<p>Puoi scriverci a {MAIL}; rispondiamo entro 10 giorni lavorativi. Queste condizioni sono regolate dalla legge spagnola. Se sei un consumatore, sono competenti i tribunali del tuo luogo di residenza. Puoi rivolgerti anche alla Direzione generale del Consumo del Governo delle Isole Baleari o agli organismi per i consumatori del tuo paese.</p>
<p class="note">Questa è una traduzione per tua comodità. In caso di discrepanza prevale la versione in spagnolo.</p>
"""),
}

# ------------------------------------------------------------------ Français
L["fr"] = {
 "foot": "Mey Society · Concierge privé · Ibiza, îles Baléares",
 "links": ["Mentions légales", "Politique de confidentialité", "Politique de cookies", "Conditions générales"],
 "aviso-legal": ("Mentions légales", "Mentions légales de Mey Society, concierge privé à Ibiza : titulaire, conditions d'utilisation et responsabilité.", f"""
<h1>Mentions légales</h1><p class="upd">Dernière mise à jour : 9 novembre 2026</p>
<p>Conformément à l'article 10 de la loi espagnole 34/2002 sur les services de la société de l'information et le commerce électronique (LSSI-CE), voici les informations sur le titulaire de ce site.</p>
<h2>Titulaire</h2>
<table><tr><th>Nom</th><td>Mario Álvarez, titulaire du projet Mey Society</td></tr>
<tr><th>N° fiscal (NIF)</th><td>****3282*</td></tr>
<tr><th>Localisation</th><td>Ibiza, îles Baléares, Espagne</td></tr>
<tr><th>Email</th><td>{MAIL}</td></tr>
<tr><th>Site web</th><td>https://www.meysociety.com</td></tr></table>
<h2>État du projet</h2>
<p>Mey Society est un projet en préparation. Pour l'instant, il répond aux demandes et ne gère pas encore de réservations ni n'encaisse aucun montant. Lorsque l'activité commerciale commencera, ces mentions seront complétées par l'adresse du titulaire.</p>
<h2>Objet</h2>
<p>Mey Society propose un service de concierge privé : il conçoit et coordonne des séjours à Ibiza et Formentera et met le client en relation avec des prestataires disposant des licences nécessaires (hébergement touristique, location de bateaux, location de véhicules, transport, restauration et loisirs). Chaque prestataire fournit et facture son propre service. Mey Society ne facture aucun frais au client : il reçoit une commission du prestataire, incluse dans le prix du service.</p>
<h2>Conditions d'utilisation</h2>
<p>L'accès à ce site est gratuit et implique l'acceptation de ces mentions. L'utilisateur s'engage à utiliser le site de manière licite et à ne pas fournir de fausses informations dans les formulaires.</p>
<h2>Propriété intellectuelle</h2>
<p>Les textes, le design, le logo et le code de ce site appartiennent à son titulaire ou sont utilisés sous licence. Les photographies aériennes et le relief de la carte proviennent de l'Institut géographique national espagnol (PNOA et MDT25, CC BY 4.0) et les lieux d'Overture Maps Foundation (CDLA-Permissive-2.0). Les images d'exemple sont signalées comme telles.</p>
<h2>Responsabilité</h2>
<p>Les informations sur les lieux, horaires et services sont indicatives et peuvent changer. Les conditions définitives de chaque service sont celles du prestataire qui le fournit, envoyées par écrit avant le paiement.</p>
<h2>Droit applicable</h2>
<p>Ces mentions sont régies par le droit espagnol. Tout litige sera soumis aux tribunaux compétents selon la réglementation de protection des consommateurs.</p>
"""),
 "privacidad": ("Politique de confidentialité", "Comment Mey Society, concierge privé à Ibiza, traite vos données personnelles et comment exercer vos droits.", f"""
<h1>Politique de confidentialité</h1><p class="upd">Dernière mise à jour : 30 décembre 2026</p>
<p>Cette politique explique comment nous traitons les données personnelles que vous nous fournissez en utilisant ce site, conformément au Règlement (UE) 2016/679 (RGPD) et à la loi organique espagnole 3/2018 (LOPDGDD).</p>
<h2>Responsable du traitement</h2>
<p>Mario Álvarez, titulaire du projet Mey Society, Ibiza (îles Baléares, Espagne). Contact : {MAIL}.</p>
<h2>Quelles données nous traitons</h2>
<ul><li>Celles que vous saisissez dans le formulaire de contact : nom, nombre de personnes, dates, préférences et commentaires.</li>
<li>Celles que vous nous envoyez par WhatsApp ou par email en demandant une proposition.</li>
<li>Les données de votre itinéraire si vous êtes client (réservations, horaires et lieux), pour vous les afficher dans l'espace client.</li></ul>
<h2>Pourquoi nous les utilisons et sur quelle base légale</h2>
<table><tr><th>Finalité</th><th>Base légale</th></tr>
<tr><td>Répondre à votre demande et préparer votre proposition</td><td>Mesures précontractuelles prises à votre demande (art. 6.1.b RGPD)</td></tr>
<tr><td>Organiser et coordonner les services réservés</td><td>Exécution du contrat (art. 6.1.b RGPD)</td></tr>
<tr><td>Respecter les obligations comptables et fiscales</td><td>Obligation légale (art. 6.1.c RGPD)</td></tr>
<tr><td>Mesure d'audience du site, seulement si vous l'acceptez</td><td>Consentement (art. 6.1.a RGPD)</td></tr>
<tr><td>Statistiques de visites sans cookies (Cloudflare Web Analytics), pour savoir combien de personnes visitent le site et s'il se charge bien</td><td>Intérêt légitime (art. 6.1.f RGPD)</td></tr></table>
<h2>Durée de conservation</h2>
<p>Les demandes qui n'aboutissent pas à une réservation sont supprimées au bout de 12 mois. Les données des clients sont conservées pendant toute la relation puis pendant les délais légaux (jusqu'à 6 ans pour les documents comptables et fiscaux).</p>
<h2>À qui elles sont communiquées</h2>
<p>Uniquement aux prestataires qui fournissent les services que vous nous demandez (villa, bateau, restaurant, club, transport), et seulement les données nécessaires à votre réservation. Si vous nous écrivez par WhatsApp ou par email, ces services (WhatsApp Ireland Ltd., Proton AG) traitent les messages selon leurs propres politiques. Le site est hébergé par Cloudflare, Inc., qui agit en tant que sous-traitant et traite des données techniques de connexion (comme l'adresse IP) pour servir le site, le protéger et compter les visites de façon agrégée. Cloudflare peut les traiter hors de l'Union européenne avec les garanties du cadre de protection des données UE–États-Unis et des clauses contractuelles types. Nous ne vendons pas vos données et ne les utilisons pas pour la publicité de tiers.</p>
<h2>Vos droits</h2>
<p>Vous pouvez demander l'accès, la rectification, l'effacement, l'opposition, la limitation et la portabilité de vos données, et retirer votre consentement, en écrivant à {MAIL}. Si vous estimez que nous n'avons pas bien traité votre demande, vous pouvez saisir l'Agence espagnole de protection des données (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>) ou l'autorité de votre pays.</p>
<h2>Mineurs</h2>
<p>Les services de vie nocturne (tables VIP, guestlists) sont réservés aux plus de 18 ans. Nous ne collectons pas sciemment de données de mineurs de moins de 14 ans.</p>
"""),
 "cookies": ("Politique de cookies", "Quels cookies et quel stockage utilise le site de Mey Society et comment modifier votre choix.", f"""
<h1>Politique de cookies</h1><p class="upd">Dernière mise à jour : 30 décembre 2026</p>
<p>Ce site conserve très peu de données dans votre navigateur, et presque toutes sont nécessaires à son fonctionnement ou à la mémorisation de vos préférences.</p>
<h2>Stockage propre (nécessaire ou de préférence)</h2>
<table><tr><th>Nom</th><th>À quoi il sert</th><th>Durée</th></tr>
<tr><td>mey-lang</td><td>Mémoriser la langue choisie</td><td>Jusqu'à ce que vous l'effaciez</td></tr>
<tr><td>mey-theme</td><td>Mémoriser le mode clair ou sombre</td><td>Jusqu'à ce que vous l'effaciez</td></tr>
<tr><td>mey-admin</td><td>Garder la session d'administration ouverte</td><td>Jusqu'à la déconnexion ou la fermeture du navigateur</td></tr>
<tr><td>mey-itineraries-v1</td><td>Enregistrer les itinéraires de l'espace client dans ce navigateur</td><td>Jusqu'à ce que vous l'effaciez</td></tr>
<tr><td>mey-notify-*</td><td>Mémoriser les alertes de modification d'itinéraire déjà vues</td><td>Jusqu'à ce que vous l'effaciez</td></tr>
<tr><td>mey-consent</td><td>Mémoriser si vous avez accepté ou refusé la mesure d'audience</td><td>Jusqu'à ce que vous l'effaciez</td></tr></table>
<p>Ces données sont enregistrées avec localStorage ou sessionStorage, ne sont envoyées à aucun serveur et ne nécessitent pas de consentement car elles sont nécessaires ou demandées par vous (art. 22.2 LSSI-CE).</p>
<h2>Mesure d'audience (facultative)</h2>
<p>Si elle est activée, nous utilisons l'une de ces options :</p>
<ul><li><b>Plausible Analytics</b> : n'utilise pas de cookies et ne collecte pas de données personnelles ; il compte seulement les visites de façon agrégée.</li>
<li><b>Google Analytics 4</b> : utilise les cookies <code>_ga</code> et <code>_ga_*</code> (jusqu'à 2 ans) pour mesurer les visites de façon anonyme. Il ne s'active que si vous touchez « Accepter » dans l'avis ; si vous touchez « Refuser », il n'est pas installé.</li></ul>
<h2>Statistiques de visites sans cookies</h2>
<p>Le prestataire qui héberge le site, Cloudflare, mesure les visites avec <b>Cloudflare Web Analytics</b>. Il n'utilise pas de cookies, n'enregistre rien dans votre navigateur et n'identifie pas les personnes : il compte seulement, de façon agrégée, les visites, les pages vues, le pays, le type d'appareil, la page de provenance et la vitesse de chargement. C'est pourquoi il ne nécessite pas votre consentement.</p>
<h2>Comment modifier votre choix</h2>
<p>Vous pouvez effacer les données de ce site dans les réglages de votre navigateur ; à votre prochaine visite, nous vous redemanderons. Vous pouvez aussi nous écrire à {MAIL}.</p>
"""),
 "terminos": ("Conditions générales", "Conditions du service de concierge de Mey Society à Ibiza : notre fonctionnement, réservations, paiements, annulations et responsabilité.", f"""
<h1>Conditions générales</h1>
<p class="upd">Dernière mise à jour : 19 novembre 2026</p>
<p>Ces conditions régissent l'utilisation de ce site et le service de concierge de Mey Society. En demandant une proposition ou en confirmant une réservation, vous les acceptez.</p>
<h2>1. Qui nous sommes</h2>
<p>Mario Álvarez, titulaire du projet Mey Society, basé à Ibiza (îles Baléares, Espagne), ci-après « Mey Society ». Contact : {MAIL}. Les coordonnées complètes du titulaire figurent dans les <a href="aviso-legal.html">mentions légales</a>.</p>
<h2>2. Ce que nous faisons (et ce que nous ne faisons pas)</h2>
<p>Mey Society propose un <b>service de concierge</b> : il vous conseille, conçoit votre programme et gère en votre nom les réservations auprès de prestataires tiers (hébergement touristique, location de bateaux, location de véhicules, transport, restauration, beach clubs et lieux de sortie).</p>
<ul>
<li>Chaque service est <b>fourni et facturé par le prestataire</b> qui le propose, titulaire des licences exigées pour son activité. Votre contrat pour ce service est conclu avec le prestataire et régi par ses conditions, que nous vous envoyons avant le paiement.</li>
<li>Mey Society <b>n'est pas</b> une agence de voyages, n'organise pas de voyages à forfait et ne vend pas de billets. Il n'est propriétaire ni des villas, ni des bateaux, ni des véhicules, ni des établissements.</li>
<li>Les guestlists et autres avantages dans les lieux de sortie sont une <b>courtoisie</b>, jamais un produit vendu, et dépendent toujours de la capacité et du droit d'admission de l'établissement. Leurs conditions figurent à l'<a href="#guestlists">article 5</a>.</li>
</ul>
<h2>3. Propositions et réservations</h2>
<ul>
<li>La proposition que nous vous envoyons indique chaque service, son prestataire et son prix final. Elle est valable pendant la durée indiquée ; à défaut, 48 heures.</li>
<li>La disponibilité n'est garantie qu'une fois la réservation confirmée par le prestataire et le paiement ou l'acompte exigé reçu.</li>
<li>Les informations que vous nous donnez doivent être exactes. Pour certains services, le prestataire peut demander des documents (pièce d'identité, permis bateau, permis de conduire) ou une caution.</li>
</ul>
<h2>4. Prix et paiements</h2>
<ul>
<li>Les prix de chaque service sont ceux du prestataire, taxes applicables comprises, et se paient au prestataire ou par le moyen qu'il indique.</li>
<li>Le service de Mey Society <b>n'a pas de coût supplémentaire</b> pour vous : Mey Society reçoit une commission du prestataire, incluse dans le prix du service.</li>
<li>Carburant, cautions, consommations minimales, taxes de séjour et extras non inclus sont détaillés dans la proposition de chaque service.</li>
</ul>
<h2 id="guestlists">5. Offre de guestlists offertes</h2>
<p>En réservant des services via Mey Society, vous pouvez recevoir des guestlists offertes pour des clubs et beach clubs d'Ibiza, selon ce barème :</p>
<ul>
<li><b>1 service réservé :</b> 1 guestlist.</li>
<li><b>2 services réservés :</b> 3 guestlists.</li>
<li><b>3 services réservés ou plus :</b> 4 guestlists ou plus, selon le séjour.</li>
</ul>
<ul>
<li><b>Ce qui compte comme service :</b> chaque service confirmé et payé au prestataire, parmi : villa ou hébergement, bateau, jet-ski, moto, voiture, transfert, chef privé, tables en club, DJ ou Formentera Experience.</li>
<li><b>Gratuité :</b> les guestlists sont un cadeau. Elles n'ont aucun coût supplémentaire, ne sont incluses dans le prix d'aucun service et ne peuvent être échangées contre de l'argent, des réductions ou d'autres services.</li>
<li><b>Ce qu'est une guestlist :</b> l'inscription de votre nom (et de celui de vos accompagnants, si convenu) sur la liste d'entrée d'un club pour une soirée précise. Les avantages exacts (accès prioritaire, entrée gratuite ou réduite, heure limite d'arrivée) sont fixés par chaque club et nous vous les confirmons avant la date.</li>
<li><b>Disponibilité :</b> les places sont limitées et dépendent de chaque club, de la date, de la capacité et de son droit d'admission. Si le club choisi n'a pas de disponibilité, nous vous proposerons un autre club ou une autre date ; si ce n'est pas possible non plus, la courtoisie n'est remplacée par aucune compensation financière.</li>
<li><b>Âge et accès :</b> réservé aux plus de 18 ans munis d'une pièce d'identité valide. Chaque club peut appliquer son code vestimentaire et ses règles d'entrée.</li>
<li><b>Utilisation :</b> les guestlists sont personnelles pour le séjour réservé et ne peuvent être revendues ni cédées à des tiers. Si vous annulez les services qui ont donné droit à la courtoisie, les guestlists associées sont annulées.</li>
<li><b>Validité :</b> cette offre peut être modifiée ou prendre fin à tout moment ; les courtoisies déjà confirmées par écrit seront respectées.</li>
</ul>
<h2 id="amigos">5 bis. Programme Mey Friends (parrainez un ami)</h2>
<ul>
<li><b>Fonctionnement :</b> chaque client peut créer sur le site un code personnel (par exemple, MEY-ANA-7K2) et un lien à partager. Un parrainage compte lorsque la personne parrainée nous contacte via ce lien ou en indiquant le code.</li>
<li><b>Quand il compte :</b> la personne parrainée doit être un nouveau client de Mey Society, majeure, et confirmer et payer au moins un des services indiqués à l'article 5. Les réservations annulées et l'auto-parrainage ne comptent pas.</li>
<li><b>Ce que reçoit le parrain :</b> 2 guestlists offertes pour chaque ami dont la réservation remplit les conditions ci-dessus. À partir du troisième ami, accès au « Mey Club » : alertes des line-ups dès leur publication, attention exclusive et accès prioritaire aux guestlists.</li>
<li><b>Ce que reçoit l'ami :</b> 1 guestlist de bienvenue offerte lors de sa première réservation.</li>
<li><b>Conditions des guestlists :</b> celles de l'article 5 (gratuité, disponibilité, âge et utilisation). Elles ne peuvent être échangées contre de l'argent, des réductions ou d'autres services.</li>
<li><b>Vérification :</b> Mey Society vérifie chaque parrainage avant d'attribuer les courtoisies et peut refuser ceux qui ne respectent pas ces conditions ou font un usage frauduleux du programme.</li>
<li><b>Validité :</b> le programme peut être modifié ou prendre fin à tout moment ; les courtoisies déjà confirmées par écrit seront respectées.</li>
</ul>
<h2>6. Modifications et annulations</h2>
<ul>
<li>Chaque réservation est régie par la <b>politique d'annulation du prestataire</b>, que vous recevez par écrit avant de payer. Nous vous aidons pour toute modification ou annulation.</li>
<li>Si un prestataire annule ou ne peut pas fournir le service (par exemple, en cas de mauvais temps pour une sortie en bateau), nous vous trouvons une alternative équivalente ou gérons avec lui le remboursement dû selon ses conditions.</li>
</ul>
<p class="note">Droit de rétractation : conformément à l'article 103 du décret royal législatif espagnol 1/2007, il n'existe pas de droit de rétractation pour les services d'hébergement, de transport, de location de véhicules, de restauration ou de loisirs réservés pour une date ou une période précise.</p>
<h2>7. Vos obligations</h2>
<ul>
<li>Respecter les règles de chaque prestataire et de chaque lieu (capacité maximale des villas et des bateaux, horaires, règles de vie et de navigation, code vestimentaire).</li>
<li>Répondre des dommages que vous ou vos accompagnants causez aux propriétés, bateaux ou véhicules.</li>
<li>Les services de vie nocturne sont réservés aux <b>plus de 18 ans</b>. Aucun service n'est organisé pour des activités illicites.</li>
</ul>
<h2>8. Responsabilité</h2>
<p>Mey Society répond de son propre travail : vous conseiller avec diligence et gérer correctement vos réservations. La bonne exécution de chaque service (état de la villa, du bateau ou du véhicule, qualité du service, sécurité) relève de la responsabilité du prestataire qui le fournit. Mey Society ne répond pas des cas de force majeure ni des décisions de tiers indépendantes de sa volonté, comme le droit d'admission d'un établissement ou la météo.</p>
<p>Rien de ce qui précède ne limite les droits que la loi vous reconnaît en tant que consommateur.</p>
<h2>9. Utilisation du site et de l'espace client</h2>
<p>Les informations sur les lieux, horaires et services sont indicatives. Les photos de la flotte et des villas sont celles fournies par les prestataires ; les contenus marqués « exemple » sont illustratifs. Le code d'accès à l'espace client est personnel : ne le partagez pas.</p>
<h2>10. Données personnelles</h2>
<p>Nous traitons vos données comme expliqué dans la <a href="privacidad.html">politique de confidentialité</a>. Pour gérer vos réservations, nous ne communiquons à chaque prestataire que les données nécessaires.</p>
<h2>11. Réclamations et droit applicable</h2>
<p>Vous pouvez nous écrire à {MAIL} ; nous répondons sous 10 jours ouvrables maximum. Ces conditions sont régies par le droit espagnol. Si vous êtes consommateur, les tribunaux de votre domicile sont compétents. Vous pouvez aussi vous adresser à la Direction générale de la Consommation du gouvernement des îles Baléares ou aux organismes de consommation de votre pays.</p>
<p class="note">Cette traduction est fournie pour votre confort. En cas de divergence, la version espagnole fait foi.</p>
"""),
}

# ------------------------------------------------------------------ Deutsch
L["de"] = {
 "foot": "Mey Society · Privater Concierge · Ibiza, Balearen",
 "links": ["Impressum", "Datenschutzerklärung", "Cookie-Richtlinie", "AGB"],
 "aviso-legal": ("Impressum", "Impressum von Mey Society, privater Concierge auf Ibiza: Inhaber, Nutzungsbedingungen und Haftung.", f"""
<h1>Impressum</h1><p class="upd">Zuletzt aktualisiert: 9. November 2026</p>
<p>Gemäß Artikel 10 des spanischen Gesetzes 34/2002 über Dienste der Informationsgesellschaft und den elektronischen Geschäftsverkehr (LSSI-CE) werden hier die Angaben zum Inhaber dieser Website gemacht.</p>
<h2>Inhaber</h2>
<table><tr><th>Name</th><td>Mario Álvarez, Inhaber des Projekts Mey Society</td></tr>
<tr><th>Steuernummer (NIF)</th><td>****3282*</td></tr>
<tr><th>Ort</th><td>Ibiza, Balearen, Spanien</td></tr>
<tr><th>E-Mail</th><td>{MAIL}</td></tr>
<tr><th>Website</th><td>https://www.meysociety.com</td></tr></table>
<h2>Stand des Projekts</h2>
<p>Mey Society ist ein Projekt im Aufbau. Derzeit beantwortet es Anfragen und wickelt noch keine Buchungen ab und nimmt keine Zahlungen entgegen. Sobald die gewerbliche Tätigkeit beginnt, wird dieses Impressum um die Anschrift des Inhabers ergänzt.</p>
<h2>Gegenstand</h2>
<p>Mey Society bietet einen privaten Concierge-Service: Es plant und koordiniert Aufenthalte auf Ibiza und Formentera und vermittelt den Kunden an Anbieter mit den erforderlichen Lizenzen (Ferienunterkünfte, Yachtcharter, Fahrzeugvermietung, Transport, Gastronomie und Freizeit). Jeder Anbieter erbringt und berechnet seine eigene Leistung. Mey Society berechnet dem Kunden keine Gebühr: Es erhält vom Anbieter eine Provision, die im Preis der Leistung enthalten ist.</p>
<h2>Nutzungsbedingungen</h2>
<p>Der Zugang zu dieser Website ist kostenlos und setzt die Annahme dieses Impressums voraus. Nutzer verpflichten sich, die Website rechtmäßig zu nutzen und in den Formularen keine falschen Angaben zu machen.</p>
<h2>Geistiges Eigentum</h2>
<p>Texte, Design, Logo und Code dieser Website gehören dem Inhaber oder werden unter Lizenz genutzt. Die Luftbilder und das Relief der Karte stammen vom spanischen Nationalen Geografischen Institut (PNOA und MDT25, CC BY 4.0), die Orte von der Overture Maps Foundation (CDLA-Permissive-2.0). Beispielbilder sind als solche gekennzeichnet.</p>
<h2>Haftung</h2>
<p>Angaben zu Orten, Öffnungszeiten und Leistungen dienen der Orientierung und können sich ändern. Maßgeblich sind die Bedingungen des jeweiligen Anbieters, die vor der Zahlung schriftlich übermittelt werden.</p>
<h2>Anwendbares Recht</h2>
<p>Dieses Impressum unterliegt spanischem Recht. Für Streitigkeiten sind die nach den Verbraucherschutzvorschriften zuständigen Gerichte zuständig.</p>
"""),
 "privacidad": ("Datenschutzerklärung", "Wie Mey Society, privater Concierge auf Ibiza, deine personenbezogenen Daten verarbeitet und wie du deine Rechte ausübst.", f"""
<h1>Datenschutzerklärung</h1><p class="upd">Zuletzt aktualisiert: 30. Dezember 2026</p>
<p>Diese Erklärung beschreibt, wie wir die personenbezogenen Daten verarbeiten, die du uns bei der Nutzung dieser Website gibst, gemäß der Verordnung (EU) 2016/679 (DSGVO) und dem spanischen Organgesetz 3/2018 (LOPDGDD).</p>
<h2>Verantwortlicher</h2>
<p>Mario Álvarez, Inhaber des Projekts Mey Society, Ibiza (Balearen, Spanien). Kontakt: {MAIL}.</p>
<h2>Welche Daten wir verarbeiten</h2>
<ul><li>Die Angaben im Kontaktformular: Name, Anzahl der Personen, Daten, Wünsche und Kommentare.</li>
<li>Was du uns per WhatsApp oder E-Mail schickst, wenn du ein Angebot anfragst.</li>
<li>Die Daten deines Reiseplans, wenn du Kunde bist (Buchungen, Zeiten und Orte), um sie dir im Kundenbereich anzuzeigen.</li></ul>
<h2>Wofür wir sie nutzen und auf welcher Rechtsgrundlage</h2>
<table><tr><th>Zweck</th><th>Rechtsgrundlage</th></tr>
<tr><td>Deine Anfrage beantworten und dein Angebot erstellen</td><td>Vorvertragliche Maßnahmen auf deine Anfrage (Art. 6 Abs. 1 lit. b DSGVO)</td></tr>
<tr><td>Die gebuchten Leistungen organisieren und koordinieren</td><td>Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO)</td></tr>
<tr><td>Buchhalterische und steuerliche Pflichten erfüllen</td><td>Rechtliche Verpflichtung (Art. 6 Abs. 1 lit. c DSGVO)</td></tr>
<tr><td>Website-Analyse, nur wenn du zustimmst</td><td>Einwilligung (Art. 6 Abs. 1 lit. a DSGVO)</td></tr>
<tr><td>Besuchsstatistik ohne Cookies (Cloudflare Web Analytics), um zu wissen, wie viele Menschen die Website besuchen und ob sie gut lädt</td><td>Berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO)</td></tr></table>
<h2>Wie lange wir sie speichern</h2>
<p>Anfragen ohne Buchung werden nach 12 Monaten gelöscht. Kundendaten werden für die Dauer der Geschäftsbeziehung und danach für die gesetzlichen Fristen gespeichert (bis zu 6 Jahre für Buchhaltungs- und Steuerunterlagen).</p>
<h2>An wen wir sie weitergeben</h2>
<p>Nur an die Anbieter, die die von dir gewünschten Leistungen erbringen (Villa, Boot, Restaurant, Club, Transport), und nur die für deine Buchung nötigen Daten. Wenn du uns per WhatsApp oder E-Mail schreibst, verarbeiten diese Dienste (WhatsApp Ireland Ltd., Proton AG) die Nachrichten nach ihren eigenen Richtlinien. Die Website wird bei Cloudflare, Inc. gehostet, das als Auftragsverarbeiter technische Verbindungsdaten (etwa die IP-Adresse) verarbeitet, um die Website auszuliefern, zu schützen und Besuche zusammengefasst zu zählen. Cloudflare kann sie außerhalb der Europäischen Union verarbeiten, auf Grundlage des EU-US-Datenschutzrahmens und von Standardvertragsklauseln. Wir verkaufen deine Daten nicht und nutzen sie nicht für Werbung Dritter.</p>
<h2>Deine Rechte</h2>
<p>Du kannst Auskunft, Berichtigung, Löschung, Widerspruch, Einschränkung und Datenübertragbarkeit verlangen und deine Einwilligung widerrufen, indem du an {MAIL} schreibst. Wenn du meinst, dass wir deine Anfrage nicht richtig bearbeitet haben, kannst du dich bei der spanischen Datenschutzbehörde (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>) oder bei der Aufsichtsbehörde deines Landes beschweren.</p>
<h2>Minderjährige</h2>
<p>Nightlife-Leistungen (VIP-Tische, Gästelisten) gibt es nur ab 18 Jahren. Wir erheben nicht wissentlich Daten von Kindern unter 14 Jahren.</p>
"""),
 "cookies": ("Cookie-Richtlinie", "Welche Cookies und welchen Speicher die Website von Mey Society nutzt und wie du deine Wahl änderst.", f"""
<h1>Cookie-Richtlinie</h1><p class="upd">Zuletzt aktualisiert: 30. Dezember 2026</p>
<p>Diese Website speichert nur sehr wenige Daten in deinem Browser, und fast alle sind nötig, damit sie funktioniert oder sich deine Einstellungen merkt.</p>
<h2>Eigener Speicher (notwendig oder Einstellungen)</h2>
<table><tr><th>Name</th><th>Wofür</th><th>Dauer</th></tr>
<tr><td>mey-lang</td><td>Die gewählte Sprache merken</td><td>Bis du ihn löschst</td></tr>
<tr><td>mey-theme</td><td>Hellen oder dunklen Modus merken</td><td>Bis du ihn löschst</td></tr>
<tr><td>mey-admin</td><td>Die Admin-Sitzung offen halten</td><td>Bis zur Abmeldung oder zum Schließen des Browsers</td></tr>
<tr><td>mey-itineraries-v1</td><td>Reisepläne des Kundenbereichs in diesem Browser speichern</td><td>Bis du ihn löschst</td></tr>
<tr><td>mey-notify-*</td><td>Merken, welche Hinweise zu Änderungen deines Reiseplans du schon gesehen hast</td><td>Bis du ihn löschst</td></tr>
<tr><td>mey-consent</td><td>Merken, ob du die Analyse akzeptiert oder abgelehnt hast</td><td>Bis du ihn löschst</td></tr></table>
<p>Diese Daten werden mit localStorage oder sessionStorage gespeichert, an keinen Server gesendet und brauchen keine Einwilligung, weil sie notwendig sind oder von dir angefordert werden (Art. 22.2 LSSI-CE).</p>
<h2>Analyse (optional)</h2>
<p>Wenn sie aktiviert ist, nutzen wir eine dieser Optionen:</p>
<ul><li><b>Plausible Analytics</b>: nutzt keine Cookies und erhebt keine personenbezogenen Daten; es zählt Besuche nur zusammengefasst.</li>
<li><b>Google Analytics 4</b>: nutzt die Cookies <code>_ga</code> und <code>_ga_*</code> (bis zu 2 Jahre), um Besuche anonym zu messen. Es wird nur aktiviert, wenn du im Hinweis auf „Akzeptieren“ tippst; tippst du auf „Ablehnen“, wird es nicht installiert.</li></ul>
<h2>Besuchsstatistik ohne Cookies</h2>
<p>Der Anbieter, bei dem die Website gehostet ist, Cloudflare, misst die Besuche mit <b>Cloudflare Web Analytics</b>. Es nutzt keine Cookies, speichert nichts in deinem Browser und identifiziert keine Personen: Es zählt nur zusammengefasst Besuche, aufgerufene Seiten, Land, Gerätetyp, verweisende Seite und Ladegeschwindigkeit. Deshalb braucht es keine Einwilligung.</p>
<h2>So änderst du deine Wahl</h2>
<p>Du kannst die Daten dieser Website in den Einstellungen deines Browsers löschen; beim nächsten Besuch fragen wir dich erneut. Du kannst uns auch an {MAIL} schreiben.</p>
"""),
 "terminos": ("Allgemeine Geschäftsbedingungen", "Bedingungen des Concierge-Service von Mey Society auf Ibiza: wie wir arbeiten, Buchungen, Zahlungen, Stornierungen und Haftung.", f"""
<h1>Allgemeine Geschäftsbedingungen</h1>
<p class="upd">Zuletzt aktualisiert: 19. November 2026</p>
<p>Diese Bedingungen regeln die Nutzung dieser Website und den Concierge-Service von Mey Society. Mit der Anfrage eines Angebots oder der Bestätigung einer Buchung akzeptierst du sie.</p>
<h2>1. Wer wir sind</h2>
<p>Mario Álvarez, Inhaber des Projekts Mey Society, mit Sitz auf Ibiza (Balearen, Spanien), im Folgenden „Mey Society“. Kontakt: {MAIL}. Die vollständigen Angaben zum Inhaber stehen im <a href="aviso-legal.html">Impressum</a>.</p>
<h2>2. Was wir tun (und was nicht)</h2>
<p>Mey Society bietet einen <b>Concierge-Service</b>: Es berät dich, plant deinen Aufenthalt und wickelt in deinem Namen Buchungen bei Drittanbietern ab (Ferienunterkünfte, Yachtcharter, Fahrzeugvermietung, Transport, Gastronomie, Beach Clubs und Nachtlokale).</p>
<ul>
<li>Jede Leistung wird vom jeweiligen <b>Anbieter erbracht und abgerechnet</b>, der über die für seine Tätigkeit erforderlichen Lizenzen verfügt. Dein Vertrag über diese Leistung besteht mit dem Anbieter und richtet sich nach dessen Bedingungen, die wir dir vor der Zahlung schicken.</li>
<li>Mey Society ist <b>kein</b> Reisebüro, organisiert keine Pauschalreisen und verkauft keine Tickets. Es ist nicht Eigentümer der Villen, Boote, Fahrzeuge oder Lokale.</li>
<li>Gästelisten und andere Vorteile in Nachtlokalen sind eine <b>Gefälligkeit</b>, nie ein verkauftes Produkt, und hängen immer von der Kapazität und dem Hausrecht des Lokals ab. Ihre Bedingungen stehen in <a href="#guestlists">Abschnitt 5</a>.</li>
</ul>
<h2>3. Angebote und Buchungen</h2>
<ul>
<li>Das Angebot, das wir dir schicken, nennt jede Leistung, ihren Anbieter und den Endpreis. Es gilt für die darin angegebene Frist; ist keine angegeben, 48 Stunden.</li>
<li>Die Verfügbarkeit ist erst garantiert, wenn der Anbieter die Buchung bestätigt und die verlangte Zahlung oder Anzahlung erhalten hat.</li>
<li>Deine Angaben müssen wahr sein. Für manche Leistungen kann der Anbieter Dokumente (Ausweis, Bootsführerschein, Führerschein) oder eine Kaution verlangen.</li>
</ul>
<h2>4. Preise und Zahlungen</h2>
<ul>
<li>Die Preise jeder Leistung sind die des Anbieters, inklusive der geltenden Steuern, und werden an den Anbieter oder über den von ihm angegebenen Weg gezahlt.</li>
<li>Der Service von Mey Society <b>kostet dich nichts extra</b>: Mey Society erhält vom Anbieter eine Provision, die im Preis der Leistung enthalten ist.</li>
<li>Treibstoff, Kautionen, Mindestumsätze, Touristensteuern und nicht enthaltene Extras sind im Angebot jeder Leistung aufgeführt.</li>
</ul>
<h2 id="guestlists">5. Aktion: Gästelisten als Geschenk</h2>
<p>Wenn du Leistungen über Mey Society buchst, kannst du Gästelisten als Geschenk für Clubs und Beach Clubs auf Ibiza erhalten, nach dieser Staffel:</p>
<ul>
<li><b>1 gebuchte Leistung:</b> 1 Gästeliste.</li>
<li><b>2 gebuchte Leistungen:</b> 3 Gästelisten.</li>
<li><b>3 oder mehr gebuchte Leistungen:</b> 4 Gästelisten oder mehr, je nach Aufenthalt.</li>
</ul>
<ul>
<li><b>Was als Leistung zählt:</b> jede beim Anbieter bestätigte und bezahlte Leistung dieser Art: Villa oder Unterkunft, Boot, Jetski, Motorrad, Auto, Transfer, Privatkoch, Clubtische, DJ oder Formentera Experience.</li>
<li><b>Kostenlos:</b> Gästelisten sind ein Geschenk. Sie kosten nichts extra, sind im Preis keiner Leistung enthalten und können nicht gegen Geld, Rabatte oder andere Leistungen eingetauscht werden.</li>
<li><b>Was eine Gästeliste ist:</b> die Aufnahme deines Namens (und, falls vereinbart, deiner Begleiter) in die Einlassliste eines Clubs für eine bestimmte Nacht. Die genauen Vorteile (bevorzugter Einlass, freier oder ermäßigter Eintritt, späteste Ankunftszeit) legt jeder Club fest; wir bestätigen sie dir vor dem Termin.</li>
<li><b>Verfügbarkeit:</b> Die Plätze sind begrenzt und hängen vom Club, vom Datum, von der Kapazität und vom Hausrecht ab. Hat der gewählte Club keine Verfügbarkeit, schlagen wir einen anderen Club oder ein anderes Datum vor; ist auch das nicht möglich, wird die Gefälligkeit nicht durch eine finanzielle Entschädigung ersetzt.</li>
<li><b>Alter und Einlass:</b> nur ab 18 Jahren mit gültigem Ausweis. Jeder Club kann seinen Dresscode und seine Einlassregeln anwenden.</li>
<li><b>Nutzung:</b> Gästelisten sind persönlich für den gebuchten Aufenthalt und dürfen weder weiterverkauft noch an Dritte weitergegeben werden. Stornierst du die Leistungen, für die es die Gefälligkeit gab, entfallen die zugehörigen Gästelisten.</li>
<li><b>Gültigkeit:</b> Diese Aktion kann jederzeit geändert oder beendet werden; bereits schriftlich bestätigte Gefälligkeiten bleiben bestehen.</li>
</ul>
<h2 id="amigos">5a. Programm Mey Friends (Freunde werben)</h2>
<ul>
<li><b>So funktioniert es:</b> Jeder Kunde kann auf der Website einen persönlichen Code (zum Beispiel MEY-ANA-7K2) und einen Link zum Teilen erstellen. Eine Empfehlung zählt, wenn die empfohlene Person uns über diesen Link oder mit dem Code kontaktiert.</li>
<li><b>Wann sie zählt:</b> Die empfohlene Person muss Neukunde von Mey Society und volljährig sein und mindestens eine der in Abschnitt 5 genannten Leistungen bestätigen und bezahlen. Stornierte Buchungen und Selbstempfehlungen zählen nicht.</li>
<li><b>Was der Werbende erhält:</b> 2 Gästelisten als Geschenk für jeden Freund, dessen Buchung diese Bedingungen erfüllt. Ab dem dritten Freund Zugang zum „Mey Club“: Line-up-Hinweise, sobald sie veröffentlicht werden, exklusive Betreuung und bevorzugter Zugang zu Gästelisten.</li>
<li><b>Was der Freund erhält:</b> 1 Willkommens-Gästeliste als Geschenk bei seiner ersten Buchung.</li>
<li><b>Bedingungen der Gästelisten:</b> die aus Abschnitt 5 (kostenlos, Verfügbarkeit, Alter und Nutzung). Sie können nicht gegen Geld, Rabatte oder andere Leistungen eingetauscht werden.</li>
<li><b>Prüfung:</b> Mey Society prüft jede Empfehlung, bevor es die Gefälligkeiten vergibt, und kann Empfehlungen ablehnen, die diese Bedingungen nicht erfüllen oder das Programm missbrauchen.</li>
<li><b>Gültigkeit:</b> Das Programm kann jederzeit geändert oder beendet werden; bereits schriftlich bestätigte Gefälligkeiten bleiben bestehen.</li>
</ul>
<h2>6. Änderungen und Stornierungen</h2>
<ul>
<li>Für jede Buchung gilt die <b>Stornierungsrichtlinie des Anbieters</b>, die du vor der Zahlung schriftlich erhältst. Wir helfen dir bei jeder Änderung oder Stornierung.</li>
<li>Wenn ein Anbieter storniert oder die Leistung nicht erbringen kann (zum Beispiel wegen schlechten Wetters bei einem Bootsausflug), suchen wir dir eine gleichwertige Alternative oder regeln mit ihm die Erstattung, die nach seinen Bedingungen fällig ist.</li>
</ul>
<p class="note">Widerrufsrecht: Nach Artikel 103 des spanischen Königlichen Gesetzesdekrets 1/2007 besteht kein Widerrufsrecht für Unterkunft, Beförderung, Fahrzeugvermietung, Verpflegung oder Freizeitleistungen, die für ein bestimmtes Datum oder einen bestimmten Zeitraum gebucht wurden.</p>
<h2>7. Deine Pflichten</h2>
<ul>
<li>Die Regeln jedes Anbieters und jedes Ortes einhalten (Höchstbelegung von Villen und Booten, Zeiten, Haus- und Navigationsregeln, Dresscode).</li>
<li>Für Schäden haften, die du oder deine Begleiter an Immobilien, Booten oder Fahrzeugen verursachen.</li>
<li>Nightlife-Leistungen gibt es nur <b>ab 18 Jahren</b>. Für rechtswidrige Aktivitäten werden keine Leistungen vermittelt.</li>
</ul>
<h2>8. Haftung</h2>
<p>Mey Society haftet für die eigene Arbeit: dich sorgfältig zu beraten und deine Buchungen korrekt abzuwickeln. Für die ordnungsgemäße Erbringung jeder Leistung (Zustand der Villa, des Boots oder des Fahrzeugs, Servicequalität, Sicherheit) ist der Anbieter verantwortlich, der sie erbringt. Mey Society haftet nicht für höhere Gewalt oder für Entscheidungen Dritter außerhalb seiner Kontrolle, etwa das Hausrecht eines Lokals oder das Wetter.</p>
<p>Nichts davon schränkt die Rechte ein, die dir als Verbraucher gesetzlich zustehen.</p>
<h2>9. Nutzung der Website und des Kundenbereichs</h2>
<p>Angaben zu Orten, Öffnungszeiten und Leistungen dienen der Orientierung. Die Fotos der Flotte und der Villen stammen von den Anbietern; als „Beispiel“ gekennzeichnete Inhalte dienen der Veranschaulichung. Der Zugangscode zum Kundenbereich ist persönlich: Gib ihn nicht weiter.</p>
<h2>10. Personenbezogene Daten</h2>
<p>Wir verarbeiten deine Daten wie in der <a href="privacidad.html">Datenschutzerklärung</a> beschrieben. Für deine Buchungen geben wir jedem Anbieter nur die nötigen Daten weiter.</p>
<h2>11. Beschwerden und anwendbares Recht</h2>
<p>Du kannst uns an {MAIL} schreiben; wir antworten innerhalb von höchstens 10 Werktagen. Diese Bedingungen unterliegen spanischem Recht. Bist du Verbraucher, sind die Gerichte an deinem Wohnsitz zuständig. Du kannst dich auch an die Generaldirektion für Verbraucherschutz der Regierung der Balearen oder an die Verbraucherstellen deines Landes wenden.</p>
<p class="note">Diese Übersetzung dient deiner Bequemlichkeit. Bei Abweichungen gilt die spanische Fassung.</p>
"""),
}

LANG_ATTR = {"en": "en", "it": "it", "fr": "fr", "de": "de"}


def alternates(page):
    out = [f'<link rel="alternate" hreflang="es" href="{SITE}/legal/{page}.html">']
    out += [f'<link rel="alternate" hreflang="{l}" href="{SITE}/{l}/legal/{page}.html">' for l in L]
    out.append(f'<link rel="alternate" hreflang="x-default" href="{SITE}/legal/{page}.html">')
    return "\n".join(out)


def build(l, page):
    d = L[l]; title, desc, body = d[page]
    foot = "".join(f'<a href="{p}.html">{lbl}</a>' for p, lbl in zip(PAGES, d["links"]))
    return f"""<!doctype html>
<html lang="{LANG_ATTR[l]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | Mey Society</title>
<meta name="description" content="{desc}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{SITE}/{l}/legal/{page}.html">
{alternates(page)}
<meta name="theme-color" content="#0d0a38">
<link rel="icon" href="../../favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="../../assets/apple-touch-icon.png">
<link rel="stylesheet" href="../../legal/legal.css">
</head>
<body>
<header class="top"><img src="../../assets/favicon-32.png" alt="" width="36" height="36"><a href="../">Mey Society</a></header>
<main>{body}
</main>
<footer><span>{d["foot"]}</span>{foot}</footer>
</body>
</html>
"""


def main():
    for l in L:
        os.makedirs(os.path.join(ROOT, l, "legal"), exist_ok=True)
        for p in PAGES:
            with open(os.path.join(ROOT, l, "legal", p + ".html"), "w", encoding="utf-8") as f:
                f.write(build(l, p))
    # Spanish originals: add the hreflang links once, right after the canonical
    for p in PAGES:
        fp = os.path.join(ROOT, "legal", p + ".html"); s = open(fp, encoding="utf-8").read()
        s = re.sub(r'\n<link rel="alternate" hreflang="[^"]+" href="[^"]+">', "", s)
        s = re.sub(r'(<link rel="canonical" href="[^"]+">)', lambda m: m.group(1) + "\n" + alternates(p), s, count=1)
        open(fp, "w", encoding="utf-8").write(s)
    print("legal pages:", ", ".join(f"{l}/legal/{p}.html" for l in L for p in PAGES))


if __name__ == "__main__":
    main()
