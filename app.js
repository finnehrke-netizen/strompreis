// Strompreisvorschau: der Preis als Relief unter dem Himmel aus Wind und Sonne. Ohne Bibliotheken, ohne Netzabfragen.
'use strict';
try { (() => {
  const quelle = document.getElementById('daten');
  if (!quelle) return;
  document.documentElement.classList.add('js');
  const D = JSON.parse(quelle.textContent);
  // Gerechnet wird in Viertelstunden: i, N, T[j].start, T[j].n, dauer und dom zählen sie. S hält die Stundenwerte (Stelle i >> 2), V die Viertelstunden
  const Q = 4, S = D.stunden, V = D.viertel, T = D.tage, N = S.echt.length * Q, GRENZE = D.grenze * Q;
  T.forEach(t => { t.start *= Q; t.n *= Q; });
  const NS = 'http://www.w3.org/2000/svg';
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const schmal = matchMedia('(max-width: 640px)');
  const KNOPF = matchMedia('(pointer: coarse)').matches ? 44 : 36;   // Durchmesser der Blätterknöpfe (.blatt)
  const $ = s => document.querySelector(s);

  // ---------------------------------------------------------------- Zahlen (intern €/MWh)
  // Endpreis = Börsenpreis × 1,19 + Aufschlag (ct/kWh, brutto); Voreinstellung nach BDEW-Strompreisanalyse 10/2026:
  // Netzentgelte 9,24 + Stromsteuer 2,05 + Konzessionsabgabe 1,67 + Umlagen 2,95 = 15,9 ct netto, mit 19 % MwSt. 18,9 ct
  const MWST = 1.19, DAUER_MAX = 12;
  let eur = false, end = true, aufschlag = 19, wunsch = 3;           // wunsch: eingestellte Dauer in Stunden
  const leseAufschlag = s => {                                       // „18,95“ → 19: gerechnet wird mit der Stelle, die das Feld zeigt; sonst null
    const x = /^\s*\d+([.,]\d*)?\s*(ct)?\s*$/i.test(s) ? Math.round(parseFloat(s.replace(',', '.')) * 10) / 10 : NaN;
    return x <= 100 ? x : null;
  };
  try {
    eur = localStorage.getItem('einheit') === 'eur';
    end = localStorage.getItem('preisart') !== 'boerse';             // ohne eigene Wahl der Endpreis
    const a = leseAufschlag(localStorage.getItem('aufschlag') || ''), l = parseInt(localStorage.getItem('dauer'), 10);
    if (a != null) aufschlag = a;
    if (l >= 1 && l <= DAUER_MAX) wunsch = l;
  } catch (e) { /* Speicher gesperrt */ }
  const merke = () => {
    try {
      localStorage.setItem('einheit', eur ? 'eur' : 'ct');
      localStorage.setItem('aufschlag', String(aufschlag));
      localStorage.setItem('dauer', String(wunsch));
    } catch (e) { /* Speicher gesperrt */ }
  };
  const lv = v => end ? v * MWST + aufschlag * 10 : v;               // Preisniveau in €/MWh: Börse oder Endpreis
  const dv = d => end ? d * MWST : d;                                // Preisabstand
  const rund = v => Math.sign(v) * Math.round(Math.abs(v));          // wie Python: halbe Werte vom Nullpunkt weg
  const zahl = v => { const r = rund(v); return (eur ? String(r) : (r / 10).toFixed(1).replace('.', ',')).replace('-', '−'); };
  const fmt = v => v == null || !isFinite(v) ? '–' : zahl(lv(v));
  const fmtD = d => d == null || !isFinite(d) ? '–' : zahl(dv(d));
  const vzZ = r => (r > 0 ? '+' : r < 0 ? '−' : '±') + zahl(Math.abs(r));
  const echtName = () => end ? 'Endpreis' : 'Börsenpreis';
  const achse = v => { const x = eur ? v : v / 10; return (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ',')).replace('-', '−'); };
  const einh = () => eur ? '€/MWh' : 'ct';
  const einhLang = () => eur ? '€/MWh' : 'ct/kWh';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const setzText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const gw = v => v == null ? '–' : v < .95 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace('0,0', '0') : String(Math.round(v));
  const tagVon = new Int16Array(N);
  T.forEach((t, j) => tagVon.fill(j, t.start, t.start + t.n));
  // Zeitabhängige Netzentgelte (netz.js): Im Endpreis enthalten S, V und T den Abstand zum Standardtarif schon, ohne Mehrwertsteuer und je
  // Viertelstunde. So gelten sie überall: Zeitfenster, Kurven, Farben, Zahlen. Den Standardtarif enthält der Aufschlag. roh: Preise ohne sie
  const NZ = window.NETZ, roh = {
    S: { echt: S.echt, vorh: S.vorh, q10: S.q10, q90: S.q90 }, V: { echt: V.echt, vorh: V.vorh },
    T: T.map(t => ({ echt: t.echt, vorh: t.vorh, basis: t.basis, bereich: t.bereich }))
  };
  let zonen = false;                                                 // true: Der Preis hängt auch vom Netztarif ab
  const wert = i => V.echt[i] != null ? V.echt[i] : V.vorh[i];       // Börsenpreis, wo er feststeht, sonst die Vorhersage
  const stundenwert = i => S.echt[i >> 2] != null ? S.echt[i >> 2] : S.vorh[i >> 2];
  const wertBei = (i, l) => l === Q ? stundenwert(i) : wert(i);      // l: Länge der abgelesenen Zeit, eine Stunde oder eine Viertelstunde

  // Reliefstufen: Höhe einer Stufe und Farben (--s…: Fläche, --z…: Schrift darauf) rechnet webseite.py aus
  const STUFE = D.stufe, [k0, k1] = D.stufen;
  const stufe = v => {                                               // nach dem angezeigten, gerundeten Wert: gleiche Zahl, gleiche Farbe. Blau steht nur für negative Börsenpreise
    const r = rund(lv(v)), k = Math.floor(v / STUFE), n = rund(lv((k + 1) * STUFE)) <= r ? k + 1 : k;
    return n < 0 ? (zonen ? 0 : 'n') : Math.min(k1 - 1, n);
  };
  const stufenFarbe = k => `var(--s${k < 0 ? 'n' : k})`;

  // ---------------------------------------------------------------- Uhr und Zeitfenster
  const datumsuhr = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
  const jetztI = () => (Date.now() - D.start_ms) / 9e5;              // Viertelstunden seit Beginn der Zeitleiste
  const frueh = () => Math.max(0, Math.floor(jetztI()));             // laufende Viertelstunde: frühester Beginn jeder Empfehlung
  let heute = '', ih = -1;                                           // Datum und Spalte von heute (stelleUhr)
  const vorbei = j => T[j].datum < heute;
  const schnitt = t => t.fest ? t.echt : t.vorh;                     // Tagesdurchschnitt; fiel der nächste Lauf aus, bleibt es bei der Vorhersage
  const nah = j => ih >= 0 && (j === ih || j === ih + 1);
  const tagName = j => nah(j) ? (j === ih ? 'Heute' : 'Morgen') : T[j].lang.split(',')[0];
  const kurz = j => {                                                // „Heute“, „Mo 21.“, in einem anderen Monat „Fr 2.10.“
    const [, m, d] = T[j].datum.split('-');
    return nah(j) ? tagName(j) : `${T[j].lang.slice(0, 2)} ${+d}.${m === heute.slice(5, 7) ? '' : `${+m}.`}`;
  };

  // Summen vorab: Durchschnitt beliebiger Zeitfenster ohne Schleife. Werte auf 1e-6 gerundet, damit Gleichstand Gleichstand bleibt
  const summe = new Float64Array(N + 1), luecken = new Int16Array(N + 1);
  const mittel = (a, l) => a < 0 || a + l > N || luecken[a + l] - luecken[a] ? null : Math.round((summe[a + l] - summe[a]) / l * 1e6) / 1e6;
  // Zeitfenster beginnen frühestens mit der laufenden Viertelstunde, an vergangenen Tagen um 0 Uhr. Gleichstand: das frühere. vz −1: das teuerste
  const fenster = (von, bis, l, vz) => {
    let a = -1, w = null;
    for (let i = von; i < bis; i++) {
      const m = mittel(i, l);
      if (m != null && (w == null || (m - w) * vz < 0)) { a = i; w = m; }
    }
    return a < 0 ? null : { a, w, j: tagVon[a] };
  };
  // Das eines Tages liegt ganz in ihm, sonst stünde dort oft 23:45 Uhr, obwohl die Nacht danach gemeint ist. Reicht der Rest von heute nicht, geht es über Mitternacht
  const tagesFenster = (j, l, vz = 1) => {
    const t = T[j], von = vorbei(j) ? t.start : Math.max(t.start, frueh()), ende = t.start + t.n;
    return fenster(von, ende - l + 1, l, vz) || fenster(von, ende, l, vz);
  };
  let dauer = 0, guenstig = [], teuer = [], bestes = null, teuerstes = null, jetztW = null;   // Dauer und Fenster von jetzt an (rechne)
  let fristTag = '', fristJ = T.length - 1, fristen = [];          // „bis Mittwoch“: spätester Tag der Empfehlung; '' heißt alle Tage
  try { fristTag = sessionStorage.getItem('frist') || ''; } catch (e) { /* Speicher gesperrt */ }
  function rechne() {
    const rest = N - frueh();
    dauer = rest >= Q ? Math.min(wunsch * Q, rest - rest % Q) : wunsch * Q;   // volle Stunden, nie länger, als die Vorhersage noch reicht
    guenstig = T.map((t, j) => tagesFenster(j, dauer));
    const ohne = (f, g) => f && g && rund(lv(f.w)) === rund(lv(g.w)) ? null : f;   // kostet alles gleich viel oder bleibt nur ein Fenster übrig, gibt es kein teuerstes
    teuer = T.map((t, j) => ohne(tagesFenster(j, dauer, -1), guenstig[j]));
    if (fristTag < heute) fristTag = '';
    fristen = ih < 0 ? [] : T.map((t, j) => j).filter(j => j >= ih && T[j].start + T[j].n - frueh() >= dauer);   // Tage, bis zu deren Ende die Dauer noch passt
    fristJ = fristTag ? fristen.find(j => T[j].datum >= fristTag) ?? T.length - 1 : T.length - 1;
    bestes = fenster(frueh(), T[fristJ].start + T[fristJ].n - dauer + 1, dauer, 1); teuerstes = ohne(fenster(frueh(), N, dauer, -1), bestes);   // über alle Tage, auch über Mitternacht
    jetztW = jetztI() < N ? mittel(frueh(), dauer) : null;           // „jetzt“: dieselbe Dauer ab der laufenden Viertelstunde
    const wieJetzt = f => f && jetztW != null && rund(lv(jetztW)) === rund(lv(f.w)) ? { a: frueh(), w: jetztW, j: tagVon[frueh()] } : f;
    bestes = wieJetzt(bestes); if (ih >= 0) guenstig[ih] = wieJetzt(guenstig[ih]);   // spart Warten nichts, gilt jetzt
  }
  const stunden = l => l === 1 ? 'Stunde' : 'Stunden';
  const guenstigste = l => l === 1 ? 'Günstigste Stunde' : `Günstigste ${l} Stunden`;
  const teuerste = l => l === 1 ? 'Teuerste Stunde' : `Teuerste ${l} Stunden`;
  const std = () => dauer / Q;
  const zeitpunkt = (i, ende) => { const h = S.h[i >> 2], m = i % Q * 15 + (ende ? 15 : 0); return m === 60 ? `${h + 1}:00` : `${h}:${String(m).padStart(2, '0')}`; };
  const bisUhr = (a, l) => zeitpunkt(a + l - 1, true);
  const uhr = (a, l) => `${zeitpunkt(a)}–${bisUhr(a, l)}`;           // Zeitfenster: „13:45–16:45“
  const vonBis = a => `von ${zeitpunkt(a)} bis ${bisUhr(a, dauer)} Uhr`;
  const stundeText = (a, l = Q) => `${S.h[a >> 2]}–${S.h[(a + l - 1) >> 2] + 1}`;   // volle Stunden: „13–14“
  const inZeit = a => { const m = Math.round((a - jetztI()) * 15); return m <= 0 || m >= 1440 ? '' : `Start in ${m < 90 ? `${m} min` : m >= 600 ? `${Math.round(m / 60)} h` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`}`; };

  // Sonnenhöhe in Grad in der Mitte Deutschlands (51,16° N, 10,45° O), Näherung des Astronomical Almanac (Fehler unter 0,1°)
  const G = Math.PI / 180;
  const sonnenhoehe = ms => {
    const n = ms / 864e5 + 2440587.5 - 2451545, g = (357.528 + .9856003 * n) * G;
    const l = (280.46 + .9856474 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * G, e = (23.439 - 4e-7 * n) * G;
    const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dek = Math.asin(Math.sin(e) * Math.sin(l));
    const st = (280.46062 + 360.98564737 * n + 10.45) * G - ra, b = 51.16 * G;
    return Math.asin(Math.sin(b) * Math.sin(dek) + Math.cos(b) * Math.cos(dek) * Math.cos(st)) / G;
  };

  // ---------------------------------------------------------------- Bühne
  const knoepfe = [...document.querySelectorAll('.tag')];
  const box = $('#buehne'), svg = $('#bild'), zurueck = $('#zurueck'), zuHeute = $('#zu-heute'), fl = $('#flagge'), griff = $('#griff'), les = $('#ablesung');
  let W = 0, H = 0, yHi = 0, tief = 0, yFu = 0, O0 = 0, yB = 0, rand = 20;   // Himmelskante, Himmelstiefe, Unterkante der Fahne, Land oben/unten
  let druck = false, wahl = -1, akt = -1, aktL = Q, raf = 0, dom = [0, N];          // gewählter Tag, abgelesene Stelle und ihre Länge, sichtbarer Ausschnitt
  const schrittFuer = r => { const x = Math.max(1, r / 4), p = 10 ** Math.floor(Math.log10(x)), f = x / p; return p * (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10); };
  const ruck = () => wahl < 0 ? Q : 1;                               // Schritt beim Ablesen und Rücken: in der Übersicht Stunden, im Tag Viertelstunden
  // Höhenmaß nach dem sichtbaren Ausschnitt; es gleitet, wenn ein Berg hinein- oder hinausrollt.
  // Immer ab null: Die Höhen verhalten sich wie die Preise, beim Endpreis hebt der feste Anteil das Land an
  const skalaFuer = (a, b) => {
    let mn = 0, mx = -Infinity, berg = -Infinity;
    const f = feinheit(b - a) > 0, s = f ? 1 : Q, X = f ? V : S, L = f ? kLand.v : kLand.h;
    for (let i = Math.max(0, Math.floor(a / s)); i < Math.min(N / s, Math.ceil(b / s)); i++) {
      for (const A of [X.echt, X.vorh, X.q10, X.q90]) if (A[i] != null) { const v = lv(A[i]); if (v < mn) mn = v; if (v > mx) mx = v; }
      if (L[i] != null) berg = Math.max(berg, lv(L[i]));
    }
    if (!isFinite(mx)) mx = berg = 100;
    mx = Math.max(mx, mn + 20);                                      // gleichbleibender Preis: trotzdem ein Maß von 2 ct
    const st = schrittFuer(mx - mn);
    return { lo: mn < 0 ? mn - (mx - mn) * .04 : 0, hi: Math.max(mx + (mx - mn) * .03, berg + (berg - mn) * .12), st };   // über dem höchsten Berg ist Platz für seinen Namen
  };
  // Kurven: h je Stunde, v je Viertelstunde, g die glatte Stundenkurve an den Viertelstunden. Die Übersicht zeichnet h. Wer einen Tag
  // öffnet, sieht sie sich zu Viertelstunden entfalten (fein: 0 bis 1). Der Bereich wandert mit seiner Viertelstunde
  const jeViertel = A => Array.from({ length: N }, (_, i) => { const a = A[i >> 2], b = S.vorh[i >> 2]; return a == null || b == null ? null : a + V.vorh[i] - b; });
  // Die Vorschau setzt am letzten feststehenden Preis an: Nebel und Linie beginnen dort ohne Breite
  const abGrenze = (A, echt, g, q10) => {
    const B = A.map((v, i) => i < g ? null : v);
    if (g > 0 && g < A.length && echt[g - 1] != null && q10[g] != null) B[g - 1] = echt[g - 1];
    return B;
  };
  const kurve = (h, v) => ({ h, v, g: null });
  const kWind = kurve(S.wind), kSonne = kurve(S.sonne), [kLand, kVortag, kVorh, kQ10, kQ90] = Array.from({ length: 5 }, () => kurve());   // Preise: stelleNetz
  let fein = 0;
  const feinheit = b => { const q = Math.max(0, Math.min(1, (58 - b / Q) / 30)); return q * q * (3 - 2 * q); };
  const linie = k => k.v && fein > .5 ? [k.v, 1] : [k.h, Q];         // Werte und ihr Abstand, um Plätze und Höhen nachzuschlagen
  const gwMax = Math.max(20, ...S.wind, ...S.sonne);                 // ein Maß für Wind und Sonne: der höchste Wert füllt die Himmelstiefe
  let sk = null, skZiel = null, skRaf = 0, skT = 0, auf = null;

  const mk = (n, a, p) => { const e = document.createElementNS(NS, n); if (a) for (const k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; };
  const setz = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
  const zeig = (e, an) => { const d = an ? '' : 'none'; if (e.style.display !== d) e.style.display = d; };
  const defs = mk('defs');
  const reliefG = mk('linearGradient', { id: 'relief', gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0 }, defs);
  const unterNull = [];
  for (let k = k1 - 1; k >= k0; k--) for (const r of [k + 1, k]) {   // harte Kanten: Stufen statt Verlauf
    const e = mk('stop', { offset: ((k1 - r) / (k1 - k0)).toFixed(5) }, reliefG);
    e.style.setProperty('stop-color', stufenFarbe(k));
    if (k < 0) unterNull.push(e);
  }
  const landForm = mk('path', null, mk('clipPath', { id: 'landform' }, defs));
  const nebelForm = mk('path', null, mk('clipPath', { id: 'nebelform' }, defs));
  // Nacht: zum Horizont hin am kräftigsten, oben bleibt der Himmel ruhig
  const ruheG = mk('linearGradient', { id: 'abend', x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
  [[0, 1], [.16, .88], [.62, 0], [1, 0]].forEach(([o, a]) => mk('stop', { offset: o, class: 'himmelsfarbe', 'stop-opacity': a }, ruheG));
  const naechte = mk('g'), abend = mk('rect', { x: 0, y: 0, fill: 'url(#abend)' });
  const himmel = mk('g');
  // neun Fäden fächern sich mit der Windmenge auf (Unterkante = GW); wird es eng, enden die Zwischenfäden: Flaute heißt schmal und wenige
  const FAEDEN = 9, ENG = [0, 30, 14, 26, 0, 34, 17, 22, 0], wind = Array.from({ length: FAEDEN }, (_, k) => mk('path', { class: 'wind' + (k ? '' : ' kante') }, himmel));
  const sonne = mk('path', { class: 'sonne' }, himmel);
  himmel.append(wind[0]);                                            // die Himmelskante bleibt eine durchgehende Linie
  const achsen = mk('g'), ticks = [];
  const gelaende = mk('g');                                          // hebt sich beim Laden aus der Grundlinie
  const nebel = mk('rect', { class: 'nebel', fill: 'url(#relief)' }, mk('g', { 'clip-path': 'url(#nebelform)' }, gelaende));
  const landG = mk('g', { 'clip-path': 'url(#landform)' }, gelaende);
  const boden = mk('rect', { fill: 'url(#relief)' }, landG);
  // Dunst: Das Land verblasst mit der Tiefe unter dem Grat, in feinen Lagen derselben Form. So führt überall die oberste Stufe
  const landPfad = mk('path', { id: 'landpfad' }, defs), dunst = mk('g', { class: 'dunst' }, landG);
  for (let k = 0; k < 16; k++) mk('use', { href: '#landpfad' }, dunst);
  const hoehen = mk('path', { class: 'hoehen' }, landG);
  const fest = mk('path', { class: 'fest' }, landG);                 // Endpreis: Netzentgelte, Steuern und Umlagen als Sockel, mit Netztarif in Stufen
  const schleier = mk('path', { class: 'schleier' }, landG);
  const altland = mk('rect', { class: 'altland' }, landG);
  const licht = mk('rect', { class: 'licht', y: 0 }, landG);         // das Zeitfenster, vom Grat bis zum Boden
  const spalteHl = mk('rect', { class: 'spalte-hl' }, landG);
  const vortag = mk('path', { class: 'vortag' }, gelaende);
  const grat = mk('path', { class: 'grat' }, gelaende);
  const sockel = mk('rect', { class: 'sockel' }), null0 = mk('line', { class: 'null' });
  const tText = mk('g');
  const bodenmarken = T.map(() => mk('rect', { class: 'bodenmarke', height: 5, rx: 2.5 }));
  const teuerM = mk('rect', { class: 'bodenmarke teuer', height: 5, rx: 2.5 });
  const xt = [0, 3, 6, 9, 12, 15, 18, 21].map(h => { const e = mk('text', { class: 'ytext stunde-t', 'text-anchor': 'middle' }); e.textContent = h; return e; });
  const grenzeL = mk('line', { class: 'grenze' });
  // Marken: ein Strich in Höhe des Durchschnitts, so breit wie das Fenster, darüber der Preis und die Uhrzeit (u)
  const marken = [0, 1].map(() => { const g = mk('g', { class: 'marke-p' }), text = k => mk('text', { class: k, 'text-anchor': 'middle' }, g); return { g, l: mk('line', { class: 'pegel' }, g), t: text('preis'), u: text('zeit-t'), b: 0 }; });
  const jetztG = mk('g', { class: 'jetzt' }), jetztL = mk('line', null, jetztG), jetztT = mk('text', { 'text-anchor': 'middle' }, jetztG);
  const stab = mk('g', { class: 'stab' }), stabL = mk('path', null, stab), stabW = mk('line', { class: 'pegel' }, stab), stabP = mk('circle', { r: 5.5 }, stab);
  const zeiger = mk('g', { class: 'zeiger' }), zeigerL = mk('line', null, zeiger), zeigerP = mk('circle', { r: 4.5 }, zeiger);
  // Namen stehen im Bild, dort wo die Sache ist (setzeNamen)
  const namenG = mk('g', { class: 'namen' }), name = (k, anker) => mk('text', { class: 'name ' + k, 'text-anchor': anker || 'start' }, namenG);
  const nVorh = name('im-land'), nBand = name(''), nFest = name('im-land'), nVortag = name(''), nWind = name('wind-t'), nSonne = name('', 'middle');

  const xb = i => W * (i - dom[0]) / (dom[1] - dom[0]);
  const xm = (i, l) => xb(i + l / 2);                                // Mitte einer Stunde oder Viertelstunde
  const yd = w => O0 + (yB - O0) * (sk.hi - w) / (sk.hi - sk.lo);    // w schon in Anzeigewerten
  const ys = v => yd(lv(v));
  const ygw = v => yHi + tief * v / gwMax;
  // Glatte Kurve durch die Stundenwerte: monotone kubische Interpolation (wie d3 curveMonotoneX), ohne Ausschläge
  // über die Werte hinaus; funktioniert auch rückwärts (untere Nebelkante)
  const zf = v => v.toFixed(1);
  const steigungen = P => {
    const n = P.length;
    const sg = v => v < 0 ? -1 : 1, m = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const h0 = P[i][0] - P[i - 1][0], h1 = P[i + 1][0] - P[i][0];
      const s0 = (P[i][1] - P[i - 1][1]) / h0, s1 = (P[i + 1][1] - P[i][1]) / h1, q = (s0 * h1 + s1 * h0) / (h0 + h1);
      m[i] = (sg(s0) + sg(s1)) * Math.min(Math.abs(s0), Math.abs(s1), .5 * Math.abs(q)) || 0;
    }
    const rnd = (a, b, mb) => { const h = P[b][0] - P[a][0]; return h ? (3 * (P[b][1] - P[a][1]) / h - mb) / 2 : mb; };
    m[0] = rnd(0, 1, m[1]); m[n - 1] = rnd(n - 2, n - 1, m[n - 2]);
    return m;
  };
  const glatt = P => {
    const n = P.length;
    if (n < 3) return P.map((p, i) => (i ? 'L' : 'M') + zf(p[0]) + ' ' + zf(p[1])).join('');
    const m = steigungen(P);
    let d = 'M' + zf(P[0][0]) + ' ' + zf(P[0][1]);
    for (let i = 0; i < n - 1; i++) {
      const dx = (P[i + 1][0] - P[i][0]) / 3;
      d += 'C' + zf(P[i][0] + dx) + ' ' + zf(P[i][1] + dx * m[i]) + ' ' + zf(P[i + 1][0] - dx) + ' ' + zf(P[i + 1][1] - dx * m[i + 1]) + ' ' + zf(P[i + 1][0]) + ' ' + zf(P[i + 1][1]);
    }
    return d;
  };
  // Stundenkurve an den Mitten der Viertelstunden, einmal gerechnet; jenseits der äußersten Stundenmitte bleibt ihr Wert
  const glaette = k => {
    if (k.g) return k.g;
    const aus = k.g = new Array(N).fill(null), M = k.h.length;
    for (let a = 0; a < M; a++) {
      if (k.h[a] == null) continue;
      let b = a;
      while (b + 1 < M && k.h[b + 1] != null) b++;
      const P = [];
      for (let h = a; h <= b; h++) P.push([h, k.h[h]]);
      const m = P.length > 2 ? steigungen(P) : null;
      for (let i = a * Q; i < (b + 1) * Q; i++) {
        const x = Math.max(a, Math.min(b, (i + .5) / Q - .5)), l = Math.min(b, Math.floor(x)), o = Math.min(b, l + 1), q = x - l, y0 = k.h[l], y1 = k.h[o];
        const m0 = m ? m[l - a] : y1 - y0, m1 = m ? m[o - a] : y1 - y0;
        aus[i] = y0 + q * (m0 + q * (3 * (y1 - y0) - 2 * m0 - m1 + q * (m0 + m1 - 2 * (y1 - y0))));
      }
      a = b;
    }
    return aus;
  };
  // Preise mit oder ohne zeitabhängige Netzentgelte einsetzen, danach Summen und Kurven neu füllen. Gibt zurück, ob sich etwas geändert hat
  let netzStand = null, zone = new Float64Array(N);                  // zone: Abstand zum Standardtarif je Viertelstunde, €/MWh ohne Mehrwertsteuer
  function stelleNetz() {
    const z = new Float64Array(N);
    if (end && NZ) T.forEach(t => { for (let i = t.start; i < t.start + t.n; i++) z[i] = NZ.abstand(t.datum, S.h[i >> 2] * 60 + i % Q * 15); });
    const stand = z.join();
    if (stand === netzStand) return false;
    netzStand = stand; zone = z;
    zonen = z.some(x => x);
    const mit = (A, f) => A.map((v, i) => v == null ? null : v + f(i)), schnittZ = (a, n) => z.slice(a, a + n).reduce((x, y) => x + y, 0) / n;
    for (const n in roh.V) V[n] = mit(roh.V[n], i => z[i]);
    for (const n in roh.S) S[n] = mit(roh.S[n], h => schnittZ(h * Q, Q));
    V.q10 = jeViertel(S.q10); V.q90 = jeViertel(S.q90);
    T.forEach((t, j) => {
      const r = roh.T[j], d = schnittZ(t.start, t.n);
      for (const n of ['echt', 'vorh', 'basis']) if (r[n] != null) t[n] = r[n] + d;
      if (r.bereich) t.bereich = r.bereich.map(v => v + d);
    });
    for (let i = 0; i < N; i++) { const w = wert(i); summe[i + 1] = summe[i] + (w == null ? 0 : w); luecken[i + 1] = luecken[i] + (w == null); }
    unterNull.forEach(e => e.style.setProperty('stop-color', zonen ? stufenFarbe(0) : stufenFarbe(-1)));
    Object.assign(kLand, kurve(S.echt.map((v, h) => stundenwert(h * Q)), V.echt.map((v, i) => wert(i))));
    Object.assign(kVortag, kurve(S.vorh, V.vorh.slice()));
    [[kVorh, 'vorh'], [kQ10, 'q10'], [kQ90, 'q90']].forEach(([k, n]) => Object.assign(k, kurve(abGrenze(S[n], S.echt, D.grenze, S.q10), abGrenze(V[n], V.echt, GRENZE, V.q10))));
    // Tage, deren Viertelstunden fehlen (je Stunde vier gleiche Werte), folgen auch geöffnet der glatten Stundenkurve statt einer Treppe
    [kLand, kVortag, kVorh, kQ10, kQ90].forEach(k => T.forEach(t => {
      const tag = k.v.slice(t.start, t.start + t.n);
      if (tag.some(v => v != null) && tag.every((v, i) => v === tag[i - i % Q])) k.v.splice(t.start, t.n, ...glaette(k).slice(t.start, t.start + t.n));
    }));
    return true;
  }

  // Zusammenhängende Stücke einer Kurve als Punktfolgen; am Rand der Zeitleiste bis zur Kante verlängert
  const stuecke = (k, y, von, bis) => {
    const vf = k.v && fein > 0, s = vf ? 1 : Q, M = N / s, A = k.h, g = vf ? glaette(k) : null, aus = [];
    const bei = !vf ? i => A[i] : fein === 1 ? i => k.v[i] : i => k.v[i] == null || g[i] == null ? null : g[i] + (k.v[i] - g[i]) * fein;
    let P = [];
    bis = Math.ceil(bis / s);
    for (let i = Math.floor(von / s); i <= bis; i++) {
      const w = i < bis ? bei(i) : null;
      if (w != null) {
        if (!i) P.push([xb(0), y(w)]);
        P.push([xm(i * s, s), y(w)]);
        if (i === M - 1) P.push([xb(N), y(w)]);
        continue;
      }
      if (P.length) aus.push(P);
      P = [];
    }
    return aus;
  };
  const pfad = (k, von, bis) => stuecke(k, ys, von, bis).map(glatt).join('');
  const flaechePfad = (k, y, yG, von, bis) => stuecke(k, y, von, bis).map(P => glatt(P) + 'L' + zf(P[P.length - 1][0]) + ' ' + zf(yG) + 'L' + zf(P[0][0]) + ' ' + zf(yG) + 'Z').join('');
  const bandPfad = (u, o, von, bis) => {
    const oben = stuecke(o, ys, von, bis), unten = stuecke(u, ys, von, bis);
    return oben.map((P, k) => unten[k] && unten[k].length === P.length ? glatt(P) + 'L' + glatt(unten[k].slice().reverse()).slice(1) + 'Z' : '').join('');
  };

  // Nacht: je Tag ein Rechteck mit der Dunkelheit nach dem Sonnenstand: hell ab 12° über, ganz dunkel ab 18° unter dem Horizont (Ende der Dämmerung)
  const nacht = [];
  let nachtSicht = [];
  const nachtTag = j => {
    if (nacht[j]) return nacht[j];
    const t = T[j], g = mk('linearGradient', { id: 'n' + j }, defs), m = t.n / Q;
    for (let k = 0; k <= m; k++) {
      const h = sonnenhoehe(D.start_ms + (t.start / Q + k) * 36e5), q = Math.max(0, Math.min(1, (12 - h) / 30));
      mk('stop', { offset: (k / m).toFixed(4), 'stop-opacity': (q * q * (3 - 2 * q)).toFixed(3), class: 'nacht' }, g);
    }
    return (nacht[j] = mk('rect', { fill: `url(#n${j})`, y: 0 }, naechte));
  };

  // ---------------------------------------------------------------- Tagesleiste: scrollbar, die Bühne folgt ihr
  const rolle = $('#rolle');
  let sp = 0;                                                        // Breite einer Tagesspalte, gemessen (scrollWidth ist gerundet); miss setzt sie zurück
  const spalte = () => sp || (sp = (knoepfe[T.length - 1].getBoundingClientRect().left - knoepfe[0].getBoundingClientRect().left) / (T.length - 1));
  const stundeBei = p => { const j = Math.floor(p); return p <= 0 ? 0 : j >= T.length ? N : T[j].start + (p - j) * T[j].n; };
  const uebersicht = () => { const c = spalte(), a = rolle.scrollLeft / c; return c ? [stundeBei(a), stundeBei(a + rolle.clientWidth / c)] : [0, N]; };
  const sichtbar = () => [Math.max(0, Math.ceil(dom[0] - .5)), Math.min(N - 1, Math.floor(dom[1] - .5))];

  // Fährt das Bild (Zoom, Rollen, Höhenmaß), treten die Namen zurück und finden danach neuen Platz
  let fahrt = false, ruheT = 0;
  const fahre = () => {
    if (!fahrt) { fahrt = true; box.classList.add('fahrt'); }
    clearTimeout(ruheT);
    ruheT = setTimeout(() => { fahrt = false; box.classList.remove('fahrt'); setzeNamen(); }, 110);
  };

  function zeichne() {
    if (!W || !(dom[1] > dom[0])) return;
    fein = feinheit(dom[1] - dom[0]);
    skZiel = skalaFuer(dom[0], dom[1]);
    if (!sk || ruhig.matches) sk = { ...skZiel };
    else if (!skRaf && Math.abs(sk.lo - skZiel.lo) + Math.abs(sk.hi - skZiel.hi) > .5) { skT = performance.now(); skRaf = requestAnimationFrame(gleite); }
    const v0 = Math.max(0, Math.floor(dom[0]) - Q), v1 = Math.min(N, Math.ceil(dom[1]) + Q);   // nur der sichtbare Teil
    const ij = jetztI(), yN = yd(0);

    const j0 = tagVon[Math.min(N - 1, v0)], j1 = tagVon[Math.max(0, v1 - 1)];
    nachtSicht.forEach(j => { if (j < j0 || j > j1) nacht[j].style.display = 'none'; });
    nachtSicht = [];
    for (let j = j0; j <= j1; j++) {
      const r = nachtTag(j), t = T[j], a = xb(t.start);
      r.style.display = '';
      setz(r, { x: zf(a - .3), width: zf(Math.max(0, xb(t.start + t.n) - a + .6)), height: zf(yB) });
      nachtSicht.push(j);
    }
    // Himmel: Sonnen- und Windstrom hängen von der Himmelskante, beide im selben Maß (GW)
    sonne.setAttribute('d', flaechePfad(kSonne, ygw, yHi, v0, v1));
    const Wi = stuecke(kWind, v => v, v0, v1);
    wind.forEach((p, k) => {
      const ab = ENG[k] / 92 * gwMax, y = v => ygw(v * k / (FAEDEN - 1));
      let d = '';
      for (const P of Wi) for (let i = 0; i < P.length; i++) {
        if (P[i][1] < ab) continue;
        const Q = [];
        while (i < P.length && P[i][1] >= ab) { Q.push([P[i][0], y(P[i][1])]); i++; }
        if (Q.length > 2) d += glatt(Q);
      }
      p.setAttribute('d', d);
    });

    // Höhenlinien im Himmel: nur die runden Werte der Achse
    const st = (sk.hi - sk.lo) / skZiel.st <= 10 ? skZiel.st : schrittFuer(sk.hi - sk.lo);
    const daneben = k => k.hidden || getComputedStyle(k).display === 'none' ? 0 : KNOPF + 8, vorP = daneben(frueher), nachP = daneben(spaeter);   // Platz für die Pfeilknöpfe
    let n = 0;
    for (let k = Math.ceil(sk.lo / st - 1e-9); k * st <= sk.hi + 1e-9; k++) {
      const v = k * st;
      if (v <= sk.lo + 1e-6) continue;
      const t = ticks[n] || (ticks[n] = { l: mk('line', { class: 'ax', x1: 0 }, achsen), p: mk('rect', { class: 'plaettchen', height: 20, rx: 5 }, tText), t: mk('text', { class: 'ytext hoehe', 'text-anchor': 'end' }, tText) }), y = yd(v);
      const tiefer = y > yB - 12 - KNOPF - 2;                       // auf Höhe der Pfeilknöpfe
      t.rx = W - rand - (tiefer ? nachP : 0); t.lx = rand + (tiefer ? vorP : 0); t.y = y;
      setz(t.l, { x2: W, y1: y, y2: y }); t.t.setAttribute('y', y - 5);
      setzText(t.t, achse(v) + (n ? '' : ' ' + einh()));
      zeig(t.l, true); zeig(t.t, true);
      n++;
    }
    for (let k = n; k < ticks.length; k++) { zeig(ticks[k].l, false); zeig(ticks[k].t, false); zeig(ticks[k].p, false); }
    ticks.sichtbar = n;

    // Land: Stufen nach Preis, darüber der Nebel des 80-%-Bereichs, davor der Schleier über dem unsicheren Teil
    setz(reliefG, { y1: zf(ys(k1 * STUFE)), y2: zf(ys(k0 * STUFE)) });
    const form = flaechePfad(kLand, ys, yB + (yB - O0) * .35, v0, v1);
    for (const p of [landForm, landPfad]) p.setAttribute('d', form);
    nebelForm.setAttribute('d', bandPfad(kQ10, kQ90, v0, v1));
    schleier.setAttribute('d', bandPfad(kQ10, kVorh, v0, v1));
    grat.setAttribute('d', pfad(kLand, v0, v1));
    let hd = '';
    for (let k = k0 + 1; k < k1; k++) { const y = ys(k * STUFE); if (y > O0 - 40 && y < yB) hd += `M0 ${zf(y)}H${W}`; }
    hoehen.setAttribute('d', hd);
    let fd = '';
    if (end && aufschlag) {
      fd = `M${zf(xb(v0))} ${zf(yB)}`;
      for (let i = v0, e; i < v1; i = e) { for (e = i + 1; e < v1 && zone[e] === zone[i];) e++; fd += `V${zf(ys(zone[i]))}H${zf(xb(e))}`; }
      fd += `V${zf(yB)}Z`;
    }
    fest.setAttribute('d', fd);
    altland.setAttribute('width', Math.max(0, Math.min(W, xb(ij))));
    const s = fein > 0 ? 1 : Q;
    vortag.setAttribute('d', pfad(kVortag, v0, Math.min(v1, GRENZE, Math.max(0, Math.floor(ij / s + .5) * s))));
    setz(null0, { x1: 0, x2: W, y1: yN, y2: yN });
    null0.classList.toggle('tiefer', yN < yB - 1);
    // günstigste Zeit jedes Tages unter der Grundlinie, im Tag auch die teuerste; über den Tag hinaus läuft die Marke bis zum Rand
    const bodenmarke = (r, f) => {
      const an = !!f && f.a + dauer > dom[0] && f.a < dom[1];
      zeig(r, an);
      if (an) setz(r, { x: zf(xb(f.a) + 1), width: zf(Math.max(4, xb(f.a + dauer) - xb(f.a) - 2)), y: yB + 4 });
    };
    bodenmarken.forEach((r, j) => bodenmarke(r, j === wahl || wahl < 0 && !vorbei(j) && !schmal.matches ? guenstig[j] : null));   // am Telefon wären es in der Übersicht nur Punkte
    bodenmarke(teuerM, wahl < 0 ? null : teuer[wahl]);
    zeigeSpalte();
    const t = wahl >= 0 ? T[wahl] : null, je3 = W / (dom[1] - dom[0]) * 3 * Q, breit = je3 > (schmal.matches ? 34 : 60);   // Breite von drei Stunden
    xt.forEach((e, k) => {
      let i = -1;
      if (t && breit) for (let q = t.start; q < t.start + t.n; q++) if (S.h[q >> 2] === 3 * k) { i = q; break; }
      zeig(e, i >= 0);
      if (!k) setzText(e, schmal.matches ? '0' : '0 Uhr');
      if (k === 7) setzText(e, schmal.matches ? '21 Uhr' : '21');
      if (i >= 0) setz(e, { x: (e._x = k ? xb(i) : rand) - (k === 7 && schmal.matches ? 7 : 0), y: yB + 29, 'text-anchor': k === 7 && schmal.matches || !k ? 'start' : 'middle' });
    });

    const anJ = ij > dom[0] && ij < dom[1];
    zeig(jetztG, anJ);
    if (anJ) {
      setzText(jetztT, `jetzt ${fmt(wert(frueh()))}${schmal.matches ? '' : ' ' + einh()}`);
      const x = xb(ij), b = breite(jetztT.textContent) / 2, m = Math.max(b + 6, Math.min(W - b - 6, x));
      Object.assign(jetztG, { x: m, b, y: Math.max(O0 + 8, hoechste(m - b - 8, m + b + 8) - 14) });
      setz(jetztL, { x1: x, x2: x, y1: yB, y2: jetztG.y + 5 });
    }
    // Marken in der Höhe ihres Durchschnitts: das teuerste Zeitfenster, an vergangenen Tagen auch das günstigste
    const M = wahl < 0 ? [teuerstes] : vorbei(wahl) ? [teuer[wahl], guenstig[wahl]] : [teuer[wahl]];
    marken.forEach((m, k) => {
      const f = M[k], an = !!f && f.a + dauer > dom[0] + .01 && f.a < dom[1] - .01;
      zeig(m.g, an);
      if (!an) { m.x = -99; return; }
      setz(m.l, { x1: xb(f.a), x2: xb(f.a + dauer), y1: ys(f.w), y2: ys(f.w) });
      setzText(m.t, fmt(f.w));
      const zeit = uhr(f.a, dauer) + (schmal.matches ? '' : ' Uhr'), lang = (f.j === wahl && f === guenstig[wahl] ? 'günstigste ' : 'teuerste ') + zeit;
      m.texte = schmal.matches && (wahl < 0 || vorbei(wahl)) ? [lang, zeit] : [lang];   // am Telefon ohne das Wort, wo es nicht hinpasst
      const neben = b => W - rand - 38 - b;  // links neben der Preisstufe
      m.fasse = text => {
        setzText(m.u, text);
        m.b = Math.max(18, breite(text) / 2);
        m.x = Math.max(m.b + rand, Math.min(W - m.b - rand, mitte(f.a, dauer)));
        m.y = m.hoehe(m.x);
        const x = neben(m.b);
        if (!ticks.links) for (let k = 0; k < n; k++) if (m.x > x && mitte(f.a, dauer) - x <= m.b && Math.abs(ticks[k].y - 11 - m.y) < 24) m.x = x;   // aber nie weit von ihrem Zeitfenster
      };
      m.eng = Math.max(18 + rand, Math.min(W - 18 - rand, mitte(f.a, dauer)));   // Platz des Preises ohne Uhrzeit
      const ueber = (x, b) => Math.min(hoechste(x - b, x + b) ?? yB, f.a < Math.min(GRENZE, ij) ? aeusserste(kVortag, ys, x - b, x + b, Math.min) ?? yB : yB);   // höchste Stelle beider Verläufe
      m.hoehe = x => Math.max(O0 + 2, Math.min(ueber(x, 16) - 11, ys(f.w) - 11, ueber(x, m.b + 5) + 9));
      m.fasse(lang);
    });
    stelleFenster();
    zeigeAblesung();
    if (!fahrt) setzeNamen();
  }
  // Mitte des sichtbaren Teils eines Zeitfensters
  const mitte = (a, l) => (Math.max(0, Math.min(W, xb(a))) + Math.max(0, Math.min(W, xb(a + l)))) / 2;
  // Wert einer Kurve an einer Stelle des Bildes; höchster bzw. tiefster Punkt (kleinstes/größtes y) zwischen zwei Stellen
  const reiheBei = (k, x) => {
    const [A, s] = linie(k), p = (dom[0] + x / W * (dom[1] - dom[0])) / s - .5, a = Math.max(0, Math.min(A.length - 1, Math.floor(p))), b = Math.min(A.length - 1, a + 1), q = Math.max(0, Math.min(1, p - a));
    return A[a] == null || A[b] == null ? (A[a] == null ? A[b] : A[a]) : A[a] + (A[b] - A[a]) * q;
  };
  const aeusserste = (k, y, x0, x1, f) => {  // an beiden Rändern und an jedem Wert dazwischen
    const [A, s] = linie(k), je = (dom[1] - dom[0]) / W;
    let m = null;
    const nimm = v => { if (v != null) m = m == null ? y(v) : f(m, y(v)); };
    nimm(reiheBei(k, x0)); nimm(reiheBei(k, x1));
    for (let i = Math.max(0, Math.ceil((dom[0] + x0 * je) / s - .5)), e = Math.min(A.length - 1, (dom[0] + x1 * je) / s - .5); i <= e; i++) nimm(A[i]);
    return m;
  };
  const hoechste = (x0, x1) => aeusserste(kLand, ys, x0, x1, Math.min);

  // Tag unter dem Zeiger in der Leiste: sein Land hellt sich auf
  let ueber = -1;
  function zeigeSpalte() {
    const an = ueber >= 0 && wahl < 0;
    spalteHl.classList.toggle('an', an);
    if (an) { const t = T[ueber]; setz(spalteHl, { x: xb(t.start), width: Math.max(0, xb(t.start + t.n) - xb(t.start)), y: 0, height: H }); }
  }
  const gleite = jetzt => {
    const k = 1 - Math.exp(-(jetzt - skT) / 90);
    skT = jetzt;
    sk.lo += (skZiel.lo - sk.lo) * k; sk.hi += (skZiel.hi - sk.hi) * k;
    if (Math.abs(sk.lo - skZiel.lo) + Math.abs(sk.hi - skZiel.hi) < .5) { sk = { ...skZiel }; skRaf = 0; } else { skRaf = requestAnimationFrame(gleite); fahre(); }
    zeichne();
  };
  const FAHRZEIT = 620, gleich = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
  function gehe(ziel, animiert) {
    const von = dom.slice(), zeit = animiert && !ruhig.matches ? FAHRZEIT : 0, t0 = performance.now();
    cancelAnimationFrame(raf);
    const schritt = jetzt => {
      const q = zeit ? Math.min(1, Math.max(0, (jetzt - t0) / zeit)) : 1, e = gleich(q);
      dom = [von[0] + (ziel[0] - von[0]) * e, von[1] + (ziel[1] - von[1]) * e];
      if (zeit) fahre();
      zeichne();
      if (q < 1) raf = requestAnimationFrame(schritt);
    };
    if (zeit) raf = requestAnimationFrame(schritt); else schritt(t0);
  }

  // ---------------------------------------------------------------- Namen: Linien und Flächen heißen dort, wo sie liegen
  // Jeder Name probiert Fassungen (lang, kurz) und Plätze durch, bis er nichts verdeckt; ohne Platz bleibt er weg
  const mass = document.createElement('canvas').getContext('2d');
  const breite = text => mass.measureText(text).width;
  function setzeNamen() {
    if (!W || !sk) return;
    const belegt = [];                       // Rechtecke [x0, y0, x1, y1]
    const frei = r => r[0] >= rand - 1 && r[2] <= W - rand + 1 && r[1] > yFu + 2 && !belegt.some(b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]);
    const setze = (e, text, x, y, b = breite(text)) => {
      const anker = e.getAttribute('text-anchor');
      if (text) setzText(e, text);
      setz(e, { x: zf(x), y: zf(y) }); zeig(e, true);
      beschriftet.push([e, anker === 'end' ? x - b : anker === 'middle' ? x - b / 2 : x, y, b]);
    };
    beschriftet = [[jetztT, jetztG.tx - jetztG.b, jetztG.y, 2 * jetztG.b], ...marken.flatMap(m => [[m.t, m.tx - 18, m.y, 36], [m.u, m.tx - m.b, m.y - 17, 2 * m.b]])];
    const t = wahl >= 0 ? T[wahl] : null, xg = xb(GRENZE), xj = xb(jetztI()), fX = stabX;
    if (stab.style.display !== 'none') belegt.push([fX - 7, yFu, fX + 7, yB]);
    for (const [k, x] of [[frueher, rand], [spaeter, W - rand - KNOPF]]) if (!k.hidden && getComputedStyle(k).display !== 'none') belegt.push([x - 4, yB - 16 - KNOPF, x + KNOPF + 4, yB - 8]);
    if (jetztG.style.display !== 'none') belegt.push([jetztG.tx - jetztG.b - 4, jetztG.y - 13, jetztG.tx + jetztG.b + 4, jetztG.y + 5], [xj - 4, jetztG.y, xj + 4, yB]);
    for (const m of marken) if (m.g.style.display !== 'none') belegt.push([m.tx - m.b - 12, m.y - 44, m.tx + m.b + 12, m.y + 6]);
    for (const l of [stabW, ...marken.map(m => m.l)]) if (l.getAttribute('x1') && l.parentNode.style.display !== 'none') belegt.push([+l.getAttribute('x1') - 4, +l.getAttribute('y1') - 4, +l.getAttribute('x2') + 4, +l.getAttribute('y1') + 4]);

    // Preisstufen stehen immer rechts auf ihrer Linie. Läuft dort die Kurve durch, liegt ein Plättchen dahinter; steht dort schon etwas, weichen sie
    for (let k = 0; k < ticks.sichtbar; k++) {
      const e = ticks[k], b = e.b = breite(e.t.textContent);
      let o = e.y - 17, u = e.y - 1;
      if (ticks.links) e.x = e.lx + b;
      e.weg = belegt.some(r => e.x - b - 3 < r[2] && e.x + 3 > r[0] && o < r[3] && u > r[1]);
      const laeuft = () => hoechste(e.x - b - 2, e.x + 2) < u + 3 && aeusserste(kLand, ys, e.x - b - 2, e.x + 2, Math.max) > o - 1;
      let kurve = !e.weg && laeuft();
      if (kurve) {                           // dann unter die Linie, wenn dort Platz ist
        o += 18; u += 18;
        if (u < yB - 6 && !laeuft() && !belegt.some(r => e.x - b - 3 < r[2] && e.x + 3 > r[0] && o < r[3] && u > r[1])) kurve = false; else { o -= 18; u -= 18; }
      }
      e.u = u; e.t.setAttribute('y', u - 4);
      zeig(e.p, kurve);
      if (kurve) setz(e.p, { x: zf(e.x - b - 5), y: zf(e.y - 19), width: zf(b + 10) });
      weicheStab(e);
      if (e.weg) continue;
      beschriftet.push([e.t, e.x - b, u - 4, b]);
      belegt.push([e.x - b - 4, o, e.x + 4, u + 2]);
    }

    // Vorhersage: im Land, rechts der Grenze zu den feststehenden Preisen
    const knopf = frueher.hidden || getComputedStyle(frueher).display === 'none' ? 0 : KNOPF + 12, boden = Math.min(yB, yd(0)) - 10;
    const fester = end && aufschlag > 0;
    const festKante = (x0, x1, f) => {        // Oberkante des festen Anteils zwischen zwei Stellen: höchste (Math.min) oder tiefste (Math.max)
      const je = (dom[1] - dom[0]) / W;
      let m = null;
      for (let i = Math.max(0, Math.floor(dom[0] + x0 * je)), e = Math.min(N - 1, dom[0] + x1 * je); i <= e; i++) m = m == null ? ys(zone[i]) : f(m, ys(zone[i]));
      return m ?? yB;
    };
    // Platz für ein Wort: rechts oder links im Abschnitt, auf dem Grund oder knapp über dem festen Anteil
    const platzFuer = (text, seg, oben) => {
      const b = breite(text);
      for (let y = boden, runde = 0; runde < 2; runde++) {
        const stufen = ticks.slice(0, ticks.sichtbar).filter(e => !e.weg && e.y - 17 < y + 4 && e.u + 1 > y - 12), neben = y < boden - KNOPF ? 0 : knopf;
        const l = Math.max(seg[0] + 8, rand + neben, ...(ticks.links ? stufen.map(e => e.x + 8) : [])), r = Math.min(seg[1] - 8, W - rand - (spaeter.hidden ? 0 : neben), ...(ticks.links ? [] : stufen.map(e => e.x - e.b - 8)));
        let x = l;
        if (t && fs >= 0 && x < xb(fs + dauer) + 4 && x + b > xb(fs) - 4) x = xb(fs + dauer) + 8;   // im Tag neben dem Zeitfenster
        if (x < l - .5 || x + b > r + .5) return null;
        const kante = oben ? festKante(x, x + b, Math.min) - 8 : y;
        if (kante === y) { const tiefste = aeusserste(kLand, ys, x, x + b, Math.max); return tiefste != null && tiefste < y - 16 ? [x, y, b] : null; }
        y = kante;                             // oben: einmal neu messen, dort stehen andere Preisstufen im Weg
      }
      return null;
    };
    const seg = [Math.max(0, xg), W], vor = xg < W - 1 && (fester && platzFuer('Vorhersage', seg, true) || platzFuer('Vorhersage', seg, false));
    zeig(nVorh, !!vor); zeig(grenzeL, !!vor && xg > 1);
    if (vor) {
      setze(nVorh, 'Vorhersage', vor[0], vor[1]); belegt.push([vor[0], vor[1] - 12, vor[0] + vor[2], vor[1] + 4]);
      const kante = fester ? festKante(xg, xg, Math.min) : yB, u = vor[1] < kante ? kante : yB;   // steht der Name über dem festen Anteil, endet die Grenze dort
      setz(grenzeL, { x1: xg, x2: xg, y1: ys(reiheBei(kLand, xg)) + 6, y2: u });
      if (u > kante && xg > 1) belegt.push([xg - 2, kante, xg + 2, yB]);
    }

    // Endpreis: Name des festen Anteils unter dessen Oberkante, möglichst weit links
    let fx = null;
    if (fester) {
      const text = 'Netzentgelte, Steuern', b = breite(text), links = knopf ? rand + knopf : rand;
      for (let x = links; x + b <= W - rand && !fx; x += 8) {
        const y = festKante(x, x + b, Math.max) + 17;
        if (y < yB - 6 && aeusserste(kLand, ys, x, x + b, Math.max) < y - 14 && !belegt.some(r => x - 4 < r[2] && x + b + 4 > r[0] && y - 14 < r[3] && y + 4 > r[1])) fx = [x, y, text, b];
      }
    }
    zeig(nFest, !!fx);
    if (fx) { setze(nFest, fx[2], fx[0], fx[1]); belegt.push([fx[0], fx[1] - 12, fx[0] + fx[3], fx[1] + 4]); }

    // 80 %: im Nebel über dem Grat, sonst dicht neben seinem höchsten Berg
    const i0 = Math.max(GRENZE, Math.ceil(dom[0])), i1 = Math.min(N, Math.floor(dom[1])), [o90, so90] = linie(kQ90);
    let platz = null;
    for (const [text, ueberhang] of [['zu 80\u00a0% in diesem Bereich', 0], ['80-%-Bereich', 0], ['80-%-Bereich', .6], ['80-%-\nBereich', 0]]) {   // ueberhang: Teil, der links über die Vorhersage hinausragen darf
      const b = Math.max(...text.split('\n').map(breite)), h = text.includes('\n') ? 14 : 0;   // h: zweite Zeile
      let luft = 0;                          // innen: wo der Nebel am dicksten ist, auf halber Höhe, möglichst mit Abstand zu den Marken
      for (let x = Math.max(rand, xb(i0) + 6); x + b < Math.min(W - rand, xb(i1)); x += 8) {
        const u = hoechste(x - 2, x + b + 2), o = aeusserste(kQ90, ys, x - 2, x + b + 2, Math.max), y = (u + o - h) / 2 + 4, g = (u - o) * (marken.some(m => m.g.style.display !== 'none' && x < m.tx + m.b + 60 && x + b > m.tx - m.b - 60) ? .4 : 1);
        if (u - o > 18 + h && g > luft && frei([x, y - 12, x + b, y + h + 3])) { luft = g; platz = [x, y, text, true]; }
      }
      const gipfel = [];
      for (let i = Math.ceil(i0 / so90); i < i1 / so90; i++) if (o90[i] != null && !(o90[i - 1] > o90[i]) && !(o90[i + 1] >= o90[i])) gipfel.push(i);
      gipfel.sort((a, c) => o90[c] - o90[a]);
      for (const i of gipfel.slice(0, 4)) for (const s of [1, -1]) for (let y = ys(o90[i]) + 14; !platz && y < ys(linie(kLand)[0][i]); y += 10) {
        let x = xm(i * so90, so90);
        while (x > 0 && x < W && ys(reiheBei(kQ90, x) ?? 0) < y + h + 4) x += 3 * s;             // Rand des Nebels auf dieser Höhe
        x = s > 0 ? x + 7 : x - 7 - b;
        if (x > xb(i0) - ueberhang * b && aeusserste(kQ90, ys, x, x + b, Math.min) > y + h + 4 && frei([x - 3, y - 12, x + b + 3, y + h + 4])) platz = [x, y, text];
      }
      if (platz) break;
    }
    zeig(nBand, !!platz);
    if (platz) {
      const [x, y, text, innen] = platz, [z1, z2] = text.split('\n'), b = Math.max(breite(z1), breite(z2 || ''));
      if (nBand.dataset.text !== text) { nBand.dataset.text = text; nBand.textContent = z1; if (z2) mk('tspan', { dy: 14 }, nBand).textContent = z2; }
      nBand.classList.toggle('innen', !!innen); setze(nBand, '', x, y, b); belegt.push([x, y - 12, x + b, y + (z2 ? 18 : 4)]);
      if (z2) nBand.lastChild.setAttribute('x', zf(x));
    }

    // Vorhersage vom Vortag: über der gepunkteten Linie, wo sie ihr am nächsten kommt, sonst im Land darunter
    platz = null;
    const a0 = Math.max(0, Math.ceil(dom[0] / Q - .5)), a1 = Math.min(D.grenze, Math.floor(jetztI() / Q), Math.floor(dom[1] / Q + .5));   // Abweichung je Stunde
    let n = 0;
    for (let i = a0; i < a1; i++) if (S.echt[i] != null && S.vorh[i] != null) n++;
    if (n && !(t && t.fehler == null)) for (const text of [...(t ? [`Vorhersage vom Vortag · mittlere Abweichung ${fmtD(t.fehler)} ${einh()}`] : []), 'Vorhersage vom Vortag']) {
      const b = breite(text);
      let beste = Infinity;
      for (let x = Math.max(rand, xb(a0 * Q) + 4); x + b < Math.min(W - rand, xb(a1 * Q)); x += 10) {
        const o = aeusserste(kVortag, ys, x, x + b, Math.min), u = Math.min(o, hoechste(x, x + b)) - 9, abstand = ys(reiheBei(kVortag, x + b / 2)) - u;
        if (abstand < beste && frei([x - 3, u - 12, x + b + 3, u + 4])) { beste = abstand; platz = [x, u, text]; }
      }
      if (platz) break;
    }
    if (n && !platz && !(t && t.fehler == null)) for (const text of t || rueck ? ['Vorhersage vom Vortag', 'vom Vortag'] : ['Vorhersage vom Vortag']) {
      const b = breite(text);
      let beste = Infinity;
      for (let x = Math.max(rand, xb(a0 * Q) + 4); x + b < Math.min(W - rand, xb(a1 * Q)); x += 6) {
        const u = Math.max(aeusserste(kVortag, ys, x, x + b, Math.max), aeusserste(kLand, ys, x, x + b, Math.max)) + 18, abstand = u - ys(reiheBei(kVortag, x + b / 2));
        if (abstand < beste && u < (fester ? festKante(x, x + b, Math.min) : yB) - 5 && frei([x - 3, u - 12, x + b + 3, u + 4])) { beste = abstand; platz = [x, u, text, true]; }
      }
      if (platz) break;
    }
    zeig(nVortag, !!platz); vortag.classList.toggle('stumm', !platz && !t && !rueck);
    if (platz) { nVortag.classList.toggle('im-land', !!platz[3]); setze(nVortag, platz[2], platz[0], platz[1]); }

    // Himmel: Wind unter den Fäden, Sonne in der Sonne oder dicht darunter, beide an der Stelle ihres Höchstwerts im
    // Ausschnitt. Im Vorhersagetag links und mit der Wirkung auf den Preis, denselben Namen und Zahlen wie in den Einflüssen
    const gruende = t && t.gruende ? einfluesse(t) : [], [s2, s3] = sichtbar(), i2 = s2 >> 2, i3 = s3 >> 2;   // i2, i3: Stunden
    setz(svg, { 'aria-valuemin': s2, 'aria-valuemax': s3 });
    if (akt < 0) nenne(ersteStunde(), ruck());
    const himmelsname = (e, text, ic) => {
      const w = gruende.find(z => z.ic === ic), wirkung = w ? `${w.v} ${einh()}` : '';
      if (w) text = w.n;
      if (e.textContent !== text + wirkung) { e.textContent = text; if (w) mk('tspan', { dx: 6 }, e).textContent = wirkung; }
      if (w) e.lastChild.setAttribute('class', w.k);
      return breite(text) + (w ? 8 + breite(wirkung) * 1.07 : 0);
    };
    const unter = (x0, x1) => Math.min(Math.max(aeusserste(kWind, ygw, x0, x1, Math.max) ?? yHi, aeusserste(kSonne, ygw, x0, x1, Math.max) ?? yHi), druck ? 1e9 : fl.offsetTop - 22);   // nie bis in die Schrift der Fahne
    const spitze = (A, a, b) => { let m = a; for (let i = a; i <= b; i++) if (A[i] > A[m] || A[m] == null) m = i; return m; };
    const windH = spitze(S.wind, i2, i3), wb = himmelsname(nWind, t ? `Wind bis ${gw(S.wind[windH])}\u00a0GW` : 'Wind', 'wind');
    const wx = gruende.length ? rand : Math.max(rand, Math.min(W - rand - wb, xm(windH * Q, Q) - wb / 2)), wy = unter(wx, wx + wb) + 16;
    const himmelAn = t || !schmal.matches;   // am Telefon bleibt der Himmel in der Übersicht ohne Namen
    zeig(nWind, himmelAn);
    if (himmelAn) setze(nWind, '', wx, wy, wb);
    const sonneH = spitze(S.sonne, i2, i3), hoch = S.sonne[sonneH], sb = himmelsname(nSonne, t ? `Sonne bis ${gw(hoch)}\u00a0GW` : 'Sonne', 'sonne');
    let so = null;
    if (himmelAn && hoch >= .5) {
      const mitteS = xm(sonneH * Q, Q), rein = x => Math.max(rand + sb / 2, Math.min(W - rand - sb / 2, x));
      let x = rein(mitteS);
      const innen = aeusserste(kSonne, ygw, x - sb / 2 - 4, x + sb / 2 + 4, Math.min) ?? yHi, drin = innen > yHi + 21 && !gruende.length;
      let y = drin ? Math.min(innen - 6, yHi + (ygw(hoch) - yHi) * .5 + 5) : unter(x - sb / 2, x + sb / 2) + 16;
      if (!drin && x - sb / 2 < wx + wb + 14 && x + sb / 2 > wx - 14 && Math.abs(y - wy) < 16) {   // neben dem Wind, solange es noch bei seiner Sonne steht, sonst eine Zeile tiefer
        const [seite] = [wx + wb + 14 + sb / 2, wx - 14 - sb / 2].filter(u => u === rein(u)).sort((u, v) => Math.abs(u - mitteS) - Math.abs(v - mitteS));
        if (wy + 22 < fl.offsetTop && (seite == null || !t && Math.abs(seite - mitteS) >= sb / 2 + 10)) y = wy + 16; else x = seite;
      }
      if (x != null) so = { x, y, drin };
    }
    zeig(nSonne, !!so);
    if (so) { setze(nSonne, '', so.x, so.y, sb); nSonne.classList.toggle('drin', so.drin); }
  }

  // ---------------------------------------------------------------- Zeitfenster und Fahne
  // frei: Beginn, den der Besucher gewählt hat (−1: das günstigste, in der Übersicht ab jetzt, sonst das des Tages).
  // fs: gültiger Beginn; fa, fb: gezeichneter Beginn und Dauer, sie gleiten und folgen beim Ziehen dem Zeiger.
  const fVor = $('#f-vor'), fDauer = $('#dauer'), fNach = $('#f-nach'), fBis = $('#f-bis'), fWann = $('#f-wann'), fWert = $('#f-wert'), fIn = $('#f-in'), fDiff = $('#f-diff'), fTitel = $('#f-titel');
  // Wörter der Fahne, die sich ändern lassen: die Frist („bis Mittwoch“) und die Preisart neben der großen Zahl
  const fFrist = $('#f-frist'), frist = document.createElement('select'), fArt = document.createElement('button');
  frist.id = 'frist'; frist.setAttribute('aria-label', 'Günstigste Zeit bis'); fFrist.prepend(frist);
  fArt.type = 'button'; fArt.id = 'f-preis'; fArt.className = 'wort'; $('#f-preis').replaceWith(fArt);
  fArt.addEventListener('click', () => setze('preis', end ? 'boerse' : 'end'));
  const fristWort = j => j === ih ? 'heute' : j === ih + 1 ? 'morgen' : T[j].lang.split(',')[0];
  function zeigeFrist() {
    const stand = fristen.join() + heute;
    if (frist.stand !== stand) { frist.stand = stand; frist.replaceChildren(...fristen.map(j => new Option(fristWort(j), T[j].datum))); }
    frist.value = T[fristJ].datum;
    setzText(fFrist.querySelector('.nur-breit'), fristJ === ih ? '24 Uhr' : fristWort(fristJ)); setzText(fFrist.querySelector('.nur-schmal'), innerWidth < 355 || fristJ > ih + 1 ? T[fristJ].lang.slice(0, 2) : fristJ === ih ? '24 Uhr' : 'morgen');
  }
  frist.addEventListener('change', () => {
    fristTag = frist.value === T[T.length - 1].datum ? '' : frist.value;
    try { sessionStorage.setItem('frist', fristTag); } catch (e) { /* Speicher gesperrt */ }
    rechne(); lege(true); zeichne(); sageFenster();
  });
  const kuerzer = $('#kuerzer'), laenger = $('#laenger'), stepper = $('#stepper'), zumBesten = $('#zum-besten');
  let frei = -1, fs = -1, fa = 0, fb = 3 * Q, fRaf = 0, rueck = false;
  let stabX = 0, fahneX = 0, fBreite = 0, fPlatz = 0, knopfX = 0, knopfY = 0, versatz = 0, vRaf = 0, vT = 0, flug = null, halt = null, haltT = 0;
  // Kalendereintrag für das gezeigte Zeitfenster als Datei, mit Erinnerung 15 Minuten vorher
  const kalender = $('#kalender');
  kalender.addEventListener('click', () => {
    const f = gewaehlt();
    if (!f) return;
    const utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), von = D.start_ms + f.a * 9e5;
    let acht = f.a >> 2;
    while (acht > 0 && S.h[acht] !== 20) acht--;                      // 20 Uhr am Abend davor, gezählt in echten Stunden
    const h = S.h[f.a >> 2], abends = (f.a - acht * Q) * 15, zuSpaet = von - abends * 6e4 <= Date.now();
    const vorher = h >= 7 && h < 22 || h >= 22 && zuSpaet ? 15 : zuSpaet ? 0 : abends;   // Minuten; beginnt die Zeit nachts, erinnert der Kalender um 20 Uhr am Abend. Ist es dafür zu spät, weckt er niemanden
    const text = `${frei < 0 ? 'Günstiger Strom' : 'Strom'}: ${fmt(f.w)} ${einhLang()} ${echtName()}`;
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//strompreisvorschau.de//DE', 'BEGIN:VEVENT', `UID:${utc(von)}-${dauer}@strompreisvorschau.de`,
      `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(von)}`, `DTEND:${utc(von + dauer * 9e5)}`, `SUMMARY:${text.replace(',', '\\,')}`, 'TRANSP:TRANSPARENT',
      ...(vorher ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${vorher}M`, `DESCRIPTION:${text.replace(',', '\\,')}`, 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); l.download = 'guenstiger-strom.ics';
    document.body.append(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(l.href), 6e4);
  });
  const empfohlen = () => wahl < 0 ? bestes : vorbei(wahl) ? null : guenstig[wahl];
  const gewaehlt = () => frei < 0 ? empfohlen() : { a: frei, w: mittel(frei, dauer), j: tagVon[frei] };
  const klemme = a => Math.max(frueh(), Math.min(N - dauer, a));

  const laengste = () => Math.min(DAUER_MAX, Math.floor((N - frueh()) / Q));   // in Stunden
  const setzWann = (text, uhr = '') => {     // am Telefon steht die Uhrzeit ohne „Uhr“
    if (fWann.textContent === text + uhr) return;
    fWann.textContent = text;
    if (uhr) { const e = document.createElement('span'); e.className = 'nur-breit'; e.textContent = uhr; fWann.append(e); }
  };
  // Ist nur Vergangenes im Bild, nennt die Fahne den Zeitraum und wie weit die Vorhersage vom Vortag im Schnitt danebenlag
  const MONATE = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  function rueckblick() {
    if (wahl >= 0 || druck || zuHeute.hidden) return null;
    const a = Math.round(rolle.scrollLeft / spalte()), b = Math.min(T.length, a + Math.round(rolle.clientWidth / spalte())) - 1;
    if (!T[a] || !T[b] || !vorbei(b)) return null;
    let su = 0, n = 0;
    for (let h = T[a].start / Q; h < (T[b].start + T[b].n) / Q; h++) if (S.echt[h] != null && S.vorh[h] != null) { su += Math.abs(S.echt[h] - S.vorh[h]); n++; }
    const [, ma, da] = T[a].datum.split('-'), [, mb, tb] = T[b].datum.split('-');
    return n ? { titel: ma === mb ? `${+da}.–${T[b].lang.split(', ')[1]}` : `${+da}. ${MONATE[ma - 1]} – ${+tb}. ${MONATE[mb - 1]}`, fehler: su / n } : null;
  }
  function zeigeFahne() {                    // Text der Fahne: das Zeitfenster; an vergangenen Tagen der Tagesdurchschnitt
    const e = empfohlen();
    if (e && e.a === frei) frei = -1;        // liegt die Wahl genau auf der Empfehlung, gilt wieder sie
    const f = gewaehlt(), t = wahl >= 0 ? T[wahl] : null, alt = !f && t, zr = rueckblick();
    rueck = !!zr;
    fl.hidden = !f && !alt;
    setzText(fArt, echtName()); fArt.disabled = rueck; fArt.setAttribute('aria-label', `${echtName()}, zu ${end ? 'Börsenpreis' : 'Endpreis'} wechseln`);
    fl.classList.toggle('nur-tag', !!alt || rueck); fl.classList.toggle('verschoben', frei >= 0);
    setzText(fTitel, alt || rueck ? '' : frei < 0 ? 'Günstiger Strom: ' : 'Gewählte Zeit: ');
    fs = f ? f.a : -1;
    if (alt) {
      const d = t.datum.split('-');
      setzText(fVor, 'Tagesdurchschnitt'); setzWann(`${tagName(wahl)} ${+d[2]}.${+d[1]}.`); setzText(fWert, fmt(schnitt(t)));
      setzText(fIn, ''); setzText(fDiff, '');
    } else if (rueck) {
      setzText(fVor, 'Rückblick'); setzWann(zr.titel); setzText(fWert, fmtD(zr.fehler)); setzText(fArt, `mittlere Abweichung${schmal.matches ? '' : ' der Vorhersage'}`); fArt.removeAttribute('aria-label');
      setzText(fIn, ''); setzText(fDiff, '');
    } else if (f) {
      const jetzt = f.a === frueh(), g = t && teuer[wahl], b = !g && jetzt && bestes && bestes.a !== f.a ? bestes : null, zu = g ? g.w : b ? b.w : jetzt ? null : jetztW, d = zu == null ? null : rund(lv(f.w)) - rund(lv(zu));   // Abstand der angezeigten Werte: im Tag zur teuersten Zeit, sonst zu jetzt
      setzText(fVor, frei < 0 ? 'Günstigste' : 'Gewählte'); setzText(fDauer, String(std())); setzText(fNach, stunden(std()));
      setzWann(`${jetzt ? 'Jetzt' : tagName(f.j)} ${uhr(f.a, dauer)}`, ' Uhr');
      setzText(fWert, fmt(f.w));
      setzText(fIn, inZeit(f.a));
      setzText(fDiff, d == null ? '' : g ? d ? `${zahl(Math.abs(d))} ${einh()} ${d < 0 ? 'weniger' : 'mehr'} als ${vonBis(g.a)}` : teuerste(std()) : d ? `${zahl(Math.abs(d))} ${einh()} ${d < 0 ? 'weniger' : 'mehr'} als ${b ? schmal.matches ? `${nah(b.j) ? tagName(b.j).toLowerCase() : tagName(b.j).slice(0, 2)} ${uhr(b.a, dauer)} Uhr` : `${nah(b.j) ? tagName(b.j).toLowerCase() : `am ${tagName(b.j)}`} ${vonBis(b.a)}` : `von jetzt bis ${bisUhr(frueh(), dauer)} Uhr`}` : `gleicher Preis wie von jetzt bis ${bisUhr(frueh(), dauer)} Uhr`);
      kuerzer.setAttribute('aria-disabled', String(std() <= 1));
      laenger.setAttribute('aria-disabled', String(std() >= laengste()));
      setz(griff, { 'aria-valuemax': N - dauer - frueh(), 'aria-valuenow': f.a - frueh(), 'aria-valuetext': `${fWann.textContent}, ${fWert.textContent} ${einhLang()}${fDiff.textContent && ', ' + fDiff.textContent}` });
    }
    kalender.hidden = !f;
    if (f) setzText($('#kalender-t'), `${f.a === frueh() ? 'Jetzt' : tagName(f.j)} ${uhr(f.a, dauer)} Uhr in den Kalender`);
    fBis.hidden = !!t || frei >= 0 || !f || rueck;
    if (!fBis.hidden) zeigeFrist();
    zumBesten.hidden = frei < 0 || rueck;
    passeEin();
    markierePlan();
    zeigeRechnung(f);
  }
  // Endpreis als Rechnung, immer in ct/kWh: für das Zeitfenster der Fahne, ohne Fenster für den ganzen Tag. Reste vom Runden trägt die Mehrwertsteuer
  function zeigeRechnung(f) {
    if (!end) return;
    const j = wahl >= 0 ? wahl : T.length - 1, a = f ? f.a : T[j].start, l = f ? dauer : T[j].n;
    let boerse = 0, z = 0, hoch = 0, tief = 0;
    for (let i = a; i < a + l; i++) { boerse += (roh.V.echt[i] != null ? roh.V.echt[i] : roh.V.vorh[i]) / l; z += zone[i] / l; if (zone[i] > 0) hoch++; if (zone[i] < 0) tief++; }
    const ct = v => (Math.abs(v) / 10).toFixed(1).replace('.', ','), summe = rund(lv(f ? f.w : schnitt(T[j]))), b = rund(boerse), n = rund(z * MWST), m = summe - b - n - Math.round(aufschlag * 10);
    setzText($('#r-wann'), f ? `${f.a === frueh() ? 'Jetzt' : tagName(f.j)} ${uhr(f.a, dauer)} Uhr` : `Tagesdurchschnitt ${kurz(j)}`);
    setzText($('#r-summe'), leseAufschlag(eingabe.value) == null || NZ && NZ.ungueltig() ? '–' : `${summe < 0 ? '−' : ''}${ct(summe)} ct`);
    setzText($('#r-boerse'), (b < 0 ? '−' : '') + ct(b));
    setzText($('#r-mwst-z'), m < 0 ? '−' : '+'); setzText($('#r-mwst'), ct(m));
    $('#r-zone').hidden = !n;
    setzText($('#r-zone-z'), n < 0 ? '−' : '+'); setzText($('#r-zone-b'), ct(n));
    setzText($('#r-zone-n'), hoch && tief ? 'Hoch- und Niedertarif' : (hoch ? 'Hochtarif' : 'Niedertarif') + (hoch + tief < l ? ' anteilig' : ''));
  }
  // Lange Tagesnamen am Telefon: die Antwort wird so klein, dass sie in eine Zeile passt
  function passeEin() {
    fWann.style.fontSize = '';
    const b = fWann.offsetWidth, platz = W - 2 * rand;
    if (b > platz && platz > 0) fWann.style.fontSize = Math.floor(parseFloat(getComputedStyle(fWann).fontSize) * platz / b * 10) / 10 + 'px';
    fBreite = fl.offsetWidth;
    fPlatz = fBreite;
    const l = fl.getBoundingClientRect().left, r = document.createRange(), teile = [fWert.parentNode, fIn, fDiff].map(e => { r.selectNodeContents(e); return r.getBoundingClientRect(); }).filter(q => q.width);
    for (const q of teile) fPlatz = Math.max(fPlatz, q.right - l);   // am Telefon darf die Preiszeile über die Uhrzeit hinausragen
    const k = wahl >= 0 ? zurueck : zuHeute.hidden ? null : zuHeute;
    knopfY = 0;
    if (!k) return;                          // rechts neben Preis und Vergleich steht „Alle Tage“ oder „Heute“
    knopfX = k.offsetLeft; knopfY = k.offsetTop + k.offsetHeight;
    const o = box.getBoundingClientRect().top + knopfY - 4;
    r.selectNodeContents(fWann);
    const kopf = r.getBoundingClientRect();    // im Querformat reicht der Knopf bis an die große Zeile
    if (kopf.bottom - 1 > o + 4 - k.offsetHeight) teile.push(kopf);
    for (const q of teile) if (q.top < o) fPlatz = Math.max(fPlatz, q.right - l + 16 + k.offsetWidth);
  }
  const textX = x => rueck ? rand : Math.max(rand, Math.min(W - rand - fPlatz, x));
  function stelleFenster() {
    if (!sk) return;
    const da = fs >= 0 && fa + fb > dom[0] + .01 && fa < dom[1] - .01;
    stabX = fs < 0 ? rand : mitte(fa, fb);
    let q = 1;
    if (flug) {                              // Tageswechsel: geradeaus zum Platz im neuen Ausschnitt
      q = Math.min(1, Math.max(0, (performance.now() - flug.t0) / FAHRZEIT));
      if (q < 1) stabX = flug.von + (flug.nach - flug.von) * gleich(q); else flug = null;
    }
    fahneX = halt == null ? textX(stabX) + versatz : halt;
    fl.style.transform = `translateX(${zf(fahneX)}px)`;
    const steht = da || !!flug && fs >= 0;
    zeig(stab, steht); zeig(licht, da);
    griff.classList.toggle('aus', !steht);
    if (da) setz(licht, { x: zf(xb(fa)), width: zf(Math.max(0, xb(fa + fb) - xb(fa))) });
    if (steht) {
      const i = Math.max(0, Math.min(N - 1, Math.floor(fa))), w = mittelBei(fa, fb), grob = reiheBei(kLand, stabX);
      const y = flug ? ys(grob == null ? w : grob) : ys(w);
      // steht der Stab nicht unter der Schrift, führt eine Querstange von ihr zu ihm
      const x0 = stabX < fahneX - 1 ? fahneX : stabX > fahneX + fBreite + 1 ? fahneX + fBreite : null;
      stabL.setAttribute('d', (x0 == null ? `M${zf(stabX)} ${zf(yFu + 4)}` : `M${zf(x0)} ${zf(yFu + 4)}H${zf(stabX)}`) + `V${zf(y - 5)}`);
      setz(stabP, { cx: stabX, cy: y });
      zeig(stabW, !flug && i >= 0);
      if (!flug) setz(stabW, { x1: xb(fa), x2: xb(fa + fb), y1: y, y2: y });
      const b = Math.max(wahl >= 0 && schmal.matches ? 44 : schmal.matches ? 96 : 76, Math.min(W, xb(fa + fb)) - Math.max(0, xb(fa))), gx = Math.max(6, Math.min(W - 6 - b, stabX - b / 2));
      griff.style.width = zf(b) + 'px'; griff.classList.toggle('kurz', b < 76);
      griff.style.transform = `translateX(${zf(gx)}px)`;
      xt.forEach((e, k) => e.classList.toggle('frei', e._x + (k ? 12 : 40) > gx && e._x - (k ? 12 : 0) < gx + b));
    } else xt.forEach(e => e.classList.remove('frei'));
    // Zahlen weichen dem Stab aus; beginnt das Fenster jetzt, sagt es schon die Fahne
    const weiche = (x, b) => {
      if (!steht || Math.abs(stabX - x) >= b + 8) return x;
      const r = stabX < x ? b + 8 : -b - 8;
      return stabX + r - b < 6 || stabX + r + b > W - 6 ? stabX - r : stabX + r;
    };
    const unten = wahl >= 0 && !schmal.matches;                      // Knöpfe zum Blättern unten im Bild
    // Uhrzeit unter der Fahne, neben „Alle Tage“ oder auf einem Knopf zum Blättern
    const verdeckt = m => !druck && (m.y - 29 < yFu && m.tx + m.b > fahneX - 6 && m.tx - m.b < fahneX + fPlatz + 6 || m.y - 29 < knopfY && m.tx + m.b > knopfX - 6 || unten && m.y > yB - 14 - KNOPF && (!frueher.hidden && m.tx - m.b < rand + KNOPF + 4 || !spaeter.hidden && m.tx + m.b > W - rand - KNOPF - 4));
    const stelleMarke = (m, ab) => {
      if (m.x < 0) { m.tx = -99; return; }
      for (const text of m.texte.slice(ab)) {
        m.fasse(text);
        m.tx = weiche(m.x, m.b); m.nur = false;
        m.y = m.hoehe(m.tx);                                          // an der neuen Stelle kann der Verlauf höher liegen
        if (m.tx === m.x && !verdeckt(m)) break;
      }
    };
    marken.forEach(m => stelleMarke(m, 0));
    const [m1, m2] = marken;                 // zwei Marken dicht übereinander: die höhere rückt darüber, sonst steht die tiefere ohne Uhrzeit genau bei ihrem Zeitfenster
    if (m1.tx > 0 && m2.tx > 0 && m1.texte.length > 1 && Math.abs(m1.y - m2.y) < 32 && Math.abs(m1.tx - m2.tx) < m1.b + m2.b + 4) marken.forEach(m => stelleMarke(m, 1));
    if (m1.tx > 0 && m2.tx > 0) {
      const [o, u] = m1.y <= m2.y ? [m1, m2] : [m2, m1], dx = Math.abs(o.tx - u.tx), dy = u.y - o.y;
      if (dy < 32 && dx < (dy < 14 ? u.b + o.b : u.b + 18) + 4) {
        if (u.y - 36 >= O0 + 2) o.y = u.y - 36; else {
          u.nur = true; u.tx = u.eng; u.y = u.hoehe(u.tx);
          if (Math.abs(o.tx - u.tx) < 38 && Math.abs(o.y - u.y) < 16) { o.nur = true; o.tx = o.eng; o.y = o.hoehe(o.tx); }
        }
      }
    }
    marken.forEach(m => {
      if (m.x < 0) return;
      setz(m.t, { x: m.tx, y: m.y }); setz(m.u, { x: m.tx, y: m.y - 17 });
      m.u.classList.toggle('frei', m.nur || verdeckt(m));   // nie in der Schrift der Fahne oder unter dem Knopf daneben
    });
    const jb = jetztG.b, xj = jetztG.style.display === 'none' ? -99 : Math.max(jb + 4, Math.min(W - jb - 4, weiche(jetztG.x, jb)));
    jetztG.tx = xj;
    if (xj > 0) {
      jetztG.y = Math.max(O0 + 8, hoechste(xj - jb - 8, xj + jb + 8) - 14);
      setz(jetztT, { x: xj, y: jetztG.y }); jetztL.setAttribute('y2', jetztG.y + 5);
    }
    jetztT.classList.toggle('frei', steht && fs === frueh() || marken.some(m => Math.abs(m.tx - xj) < m.b + jb + 6 && jetztG.y > m.y - 34 && jetztG.y < m.y + 18));
    ticks.links = steht && !druck && stabX > W - rand - 50;
    ticks.forEach(e => {
      e.x = ticks.links ? e.lx + (e.b || 0) : e.rx;
      setz(e.t, { x: ticks.links ? e.lx : e.rx, 'text-anchor': ticks.links ? 'start' : 'end' });
      if (e.links !== ticks.links) { e.links = ticks.links; e.weg = false; zeig(e.p, false); }
      weicheStab(e);
    });
  }
  const weicheStab = t => { const weg = t.weg || t.y - 16 < knopfY && t.x > knopfX - 4 || stab.style.display !== 'none' && Math.abs(stabX - t.x + t.b / 2) < t.b / 2 + 8 || t.y - 18 < yFu && t.x > fahneX && t.x - t.b - 4 < fahneX + fBreite; t.t.classList.toggle('frei', weg); t.p.classList.toggle('frei', weg); };
  // Durchschnitt an der gezeichneten, auch gebrochenen Stelle: der Pegel gleitet mit
  const mittelBei = (a, l) => { const b = y => { const i = Math.min(N - 1, Math.floor(y)); return summe[i] + (y - i) * (wert(i) || 0); }; return (b(Math.min(N, a + l)) - b(Math.max(0, a))) / l; };
  // Neuen Stand zeigen: der Text sofort, Fenster und Stab gleiten hin
  function lege(animiert) {
    zeigeFahne();
    zeigeKopfTag();
    cancelAnimationFrame(fRaf);
    flug = null;
    if (fs < 0) { stelleFenster(); return; }
    const a0 = fa, b0 = fb, ziel = fs, t0 = performance.now(), zeit = animiert && !ruhig.matches ? 420 : 0;
    const schritt = jetzt => {
      const q = zeit ? Math.min(1, Math.max(0, (jetzt - t0) / zeit)) : 1, e = 1 - Math.pow(1 - q, 4);
      fa = a0 + (ziel - a0) * e; fb = b0 + (dauer - b0) * e;
      stelleFenster();
      if (q < 1) fRaf = requestAnimationFrame(schritt); else if (!fahrt) setzeNamen();
    };
    if (zeit) fRaf = requestAnimationFrame(schritt); else schritt(t0);
  }
  // Während jemand die Dauer stellt, bleibt die Schrift stehen, damit der Knopf nicht unter dem Finger wegläuft
  const halte = () => { halt = fahneX; clearTimeout(haltT); haltT = setTimeout(loese, 1600); };
  const loese = () => {
    if (halt == null) return;
    if (stepper.matches(':hover') && matchMedia('(hover: hover)').matches) { haltT = setTimeout(loese, 600); return; }
    const x = halt;
    halt = null;
    gleiteVon(x);
  };
  const gleiteVon = x => {                   // die Schrift gleitet von x an ihren Platz
    versatz = ruhig.matches ? 0 : x - textX(stabX);
    vT = performance.now();
    if (!vRaf) vRaf = requestAnimationFrame(sinke);
  };
  const sinke = jetzt => {
    versatz *= Math.exp(-Math.max(0, jetzt - vT) / 85); vT = jetzt;
    if (Math.abs(versatz) < .4) { versatz = 0; vRaf = 0; } else vRaf = requestAnimationFrame(sinke);
    stelleFenster();
  };
  // Den Griff liest der Screenreader selbst vor (aria-valuetext); angesagt wird nur, was sich beim Stellen der Dauer an anderer Stelle ändert
  const sageFenster = () => ansage(`${frei < 0 ? guenstigste(std()) : 'Zeitfenster'}: ${griff.getAttribute('aria-valuetext')}`);
  function aendereDauer(l) {
    if (l < 1 || l > laengste()) return;
    halte();
    wunsch = l;
    merke();
    rechne();
    if (frei >= 0) frei = klemme(frei);
    lege(true);
    beschrifte(); zeigePlan(); zeigeKopfTag();
    if (wahl >= 0) zeigeDetail(false);
    zeichne();
    sageFenster();
  }
  kuerzer.addEventListener('click', () => aendereDauer(std() - 1));
  laenger.addEventListener('click', () => aendereDauer(std() + 1));
  zumBesten.addEventListener('click', () => { frei = -1; lege(true); griff.focus({ preventScroll: true }); });
  // Beginn versetzen; über den gezeigten Tag hinaus folgt der Nachbartag
  function verschiebe(a, animiert) {
    a = klemme(a);
    frei = a;
    if (wahl >= 0 && tagVon[a] !== wahl) waehle(tagVon[a], animiert, true); else lege(animiert);
  }

  // Griff: Ziehen verschiebt und rastet an der günstigsten Zeit jedes Tages ein, Antippen der Pfeile rückt eine Viertelstunde weiter, in der Übersicht eine Stunde
  let gz = null;
  griff.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || ev.button) return;
    cancelAnimationFrame(fRaf);
    fa = fs; fb = dauer;
    gz = { id: ev.pointerId, x: ev.clientX, a: fs, bewegt: false, rast: [bestes, ...guenstig].filter(f => f && !vorbei(f.j)) };
    griff.setPointerCapture(ev.pointerId);
    zeigeStunde(-1);
  });
  griff.addEventListener('pointermove', ev => {
    if (!gz || ev.pointerId !== gz.id) return;
    const dx = ev.clientX - gz.x, je = W / (dom[1] - dom[0]);
    if (!gz.bewegt && Math.abs(dx) < 4) return;
    if (!gz.bewegt) { gz.bewegt = true; box.classList.add('fasst'); }
    const t = wahl >= 0 ? T[wahl] : null, x = Math.max(frueh(), t ? t.start : 0, Math.min(N - dauer, t ? t.start + t.n - 1 : N, gz.a + dx / je));
    const r = gz.rast.find(f => Math.abs(f.a - x) * je < 6), a = r ? r.a : Math.round(x);
    fa = r ? r.a : x;
    if (a !== fs) { frei = a; zeigeFahne(); }
    stelleFenster();
  });
  const gibFrei = ev => {
    if (!gz) return;
    const z = gz, r = griff.getBoundingClientRect(), x = ev.clientX - r.left, zone = Math.min(48, r.width / 2);
    gz = null;
    box.classList.remove('fasst');
    if (z.bewegt) lege(true); else if (ev.type === 'pointerup' && !griff.classList.contains('kurz') && (x < zone || x > r.width - zone)) verschiebe(fs + (x < zone ? -1 : 1) * ruck(), true);
  };
  griff.addEventListener('pointerup', gibFrei);
  griff.addEventListener('pointercancel', gibFrei);
  griff.addEventListener('keydown', ev => {
    const r = ruck(), e = { ArrowRight: r, ArrowUp: r, ArrowLeft: -r, ArrowDown: -r, PageUp: 24 * Q, PageDown: -24 * Q, Home: -N, End: N }[ev.key];
    if (!e) return;
    ev.preventDefault();
    verschiebe(fs + e, false);
  });

  // ---------------------------------------------------------------- Ablesen: eine Stunde, im Tag eine Viertelstunde, an der Kurve und im Stundenplan. Die Fahne bleibt stehen
  let ansageT = 0;
  const ansage = text => { const a = $('#ansage'); a.textContent = ''; requestAnimationFrame(() => { a.textContent = text; }); clearTimeout(ansageT); ansageT = setTimeout(() => { a.textContent = ''; }, 5000); };
  let finger = null, aktZelle = null, beschriftet = [];        // finger: Höhe der Berührung im Bild, die Ablesung weicht ihr aus
  const dazuText = (i, l) => {
    const [X, k] = l === Q ? [S, i >> 2] : [V, i];
    return X.echt[k] != null ? (X.vorh[k] == null ? '' : `Vorhersage ${fmt(X.vorh[k])}`) : X.q10[k] == null ? '' : `80-%-Bereich ${fmt(X.q10[k])}–${fmt(X.q90[k])}`;
  };
  const zeitText = (i, l) => l === Q ? stundeText(i) : uhr(i, l);
  const nenne = (i, l) => setz(svg, { 'aria-valuenow': i, 'aria-valuetext': `${vorbei(tagVon[i]) ? T[tagVon[i]].lang : tagName(tagVon[i])} ${zeitText(i, l)} Uhr, ${S.echt[i >> 2] != null ? echtName() : 'Vorhersage'} ${fmt(wertBei(i, l))} ${einhLang()}${dazuText(i, l) && ', ' + dazuText(i, l)}` });
  function zeigeStunde(i, l = ruck()) {
    if (i >= 0) i -= i % l;
    if (i < 0 || i >= N || wert(i) == null) i = -1;
    if (i === akt && i < 0) return;
    akt = i; aktL = l;
    if (aktZelle) aktZelle.classList.remove('hier');
    aktZelle = i < 0 ? null : zellen.get(i - i % Q) || null;
    if (aktZelle) aktZelle.classList.add('hier');
    if (i >= 0) {
      const dazu = dazuText(i, l);
      les.innerHTML = `<span>${tagName(tagVon[i])} ${zeitText(i, l)} Uhr</span><b>${fmt(wertBei(i, l))} <small>${einh()}</small></b>${dazu && `<span>${dazu}</span>`}`;
      les.b = les.offsetWidth; les.h = les.offsetHeight;
      nenne(i, l);
    }
    zeigeAblesung();
  }
  function zeigeAblesung() {
    const m = akt + aktL / 2, an = akt >= 0 && m >= dom[0] && m <= dom[1] && !!sk;
    les.classList.toggle('an', an); zeig(zeiger, an);
    const weg = r => { for (const [e, x, y, b] of beschriftet) e.classList.toggle('verdeckt', !!r && x < r[2] && x + b > r[0] && y - 12 < r[3] && y + 4 > r[1]); };
    if (!an) { weg(null); return; }
    const x = xb(m), y = ys(wertBei(akt, aktL)), oben = yFu + 6;
    let u = Math.min(y - 14, finger == null ? Infinity : finger - 46), l = x - les.b / 2;
    if (u - les.h < oben) {                  // kein Platz über der Kurve: daneben
      u = oben + les.h;
      if (u > y - 8 || finger != null && u > finger - 46) { const ab = finger == null ? 18 : 46; l = x + ab + les.b < W - 8 ? x + ab : x - ab - les.b; }
    }
    l = Math.max(8, Math.min(W - 8 - les.b, l));
    les.style.transform = `translate(${zf(l)}px, ${zf(u - les.h)}px)`;
    weg([l - 4, u - les.h - 4, l + les.b + 4, u + 4]);
    setz(zeigerL, { x1: x, x2: x, y1: Math.min(u, y), y2: yB }); setz(zeigerP, { cx: x, cy: y });
  }

  const stelle = ev => {
    const r = svg.getBoundingClientRect(), [a, b] = sichtbar();
    return Math.max(a, Math.min(b, Math.floor(dom[0] + (ev.clientX - r.left) / W * (dom[1] - dom[0]))));
  };
  const imLand = ev => ev.clientY - svg.getBoundingClientRect().top > yFu;   // über dem Land liest der Zeiger Stunden ab, im Himmel nicht
  const aufAchse = ev => ev.clientY - svg.getBoundingClientRect().top > yB;   // Stunden unter dem Land: Antippen setzt den Beginn des Zeitfensters
  // Maus: Überfahren liest ab. Finger: Halten liest ab, im geöffneten Tag schon das Antippen; der Wert bleibt nach dem Loslassen stehen.
  // Ziehen, Wischen und seitliches Scrollen verschieben die Tagesleiste, Antippen öffnet den Tag, im Tag führt ein Wisch zum Nachbarn
  let zug = null, gezogen = false, liest = false, freiT = 0, halteT = 0;
  const roll = () => { clearTimeout(freiT); rolle.classList.add('frei'); };
  const einrasten = () => {
    rolle.classList.remove('frei');
    const c = spalte();
    rolle.scrollTo({ left: Math.round(rolle.scrollLeft / c) * c, behavior: ruhig.matches ? 'auto' : 'smooth' });
  };
  const lies = ev => { finger = ev.pointerType === 'mouse' ? null : ev.clientY - svg.getBoundingClientRect().top; zeigeStunde(stelle(ev)); };
  svg.addEventListener('pointerdown', ev => {
    gezogen = liest = false;
    zug = ev.isPrimary ? { x: ev.clientX, s: rolle.scrollLeft, id: ev.pointerId, t: performance.now(), vorher: akt } : null;
    if (!zug || ev.pointerType === 'mouse' || !imLand(ev) || wahl >= 0 && aufAchse(ev)) return;
    clearTimeout(halteT);
    if (wahl >= 0) { liest = true; lies(ev); } else halteT = setTimeout(() => { if (zug && !gezogen) { liest = true; svg.setPointerCapture(zug.id); lies(ev); } }, 300);
  });
  svg.addEventListener('pointermove', ev => {
    if (ev.pointerType !== 'mouse' && liest) { lies(ev); return; }
    if (wahl < 0 && zug && ev.pointerId === zug.id && (ev.pointerType !== 'mouse' || ev.buttons)) {
      const dx = ev.clientX - zug.x;
      if (!gezogen && Math.abs(dx) > 6) { gezogen = true; clearTimeout(halteT); roll(); svg.setPointerCapture(zug.id); box.classList.add('zieht'); zeigeStunde(-1); }
      if (gezogen) rolle.scrollLeft = zug.s - dx;
      return;
    }
    if (ev.pointerType === 'mouse') { if (imLand(ev)) lies(ev); else zeigeStunde(-1); }
  });
  svg.addEventListener('touchmove', ev => { if (liest && wahl < 0) ev.preventDefault(); }, { passive: false });   // beim Ablesen rollt die Seite nicht
  svg.addEventListener('contextmenu', ev => { if (liest) ev.preventDefault(); });
  const loslassen = ev => {
    clearTimeout(halteT);
    if (gezogen) { einrasten(); box.classList.remove('zieht'); }
    else if (zug && ev.type === 'pointercancel' && liest) zeigeStunde(zug.vorher);           // es war ein Scrollen der Seite
    else if (zug && wahl >= 0 && ev.type === 'pointerup' && ev.pointerType !== 'mouse') {
      const dx = ev.clientX - zug.x, j = wahl + (dx < 0 ? 1 : -1);
      if (Math.abs(dx) > 60 && performance.now() - zug.t < 280 && j >= 0 && j < T.length) waehle(j, true);
    }
    zug = null;
  };
  svg.addEventListener('pointerup', loslassen);
  svg.addEventListener('pointercancel', loslassen);
  svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !gezogen) zeigeStunde(-1); });
  svg.addEventListener('click', ev => {
    if (gezogen || liest) { gezogen = liest = false; return; }
    if (wahl < 0) { waehle(tagVon[stelle(ev)], true); return; }
    if (!aufAchse(ev) || vorbei(wahl)) return;
    const je = W / (dom[1] - dom[0]), r = je < 10 ? Q : 1, i = Math.round((dom[0] + (ev.clientX - svg.getBoundingClientRect().left) / je) / r) * r;   // am Telefon volle Stunden
    verschiebe(Math.max(T[wahl].start, Math.min(T[wahl].start + T[wahl].n - 1, i)), true);
  });
  svg.addEventListener('wheel', ev => {
    if (wahl >= 0 || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
    ev.preventDefault();
    roll();
    rolle.scrollLeft += ev.deltaX;
    freiT = setTimeout(einrasten, 160);
  }, { passive: false });
  svg.addEventListener('blur', () => zeigeStunde(-1));
  // Mit der Tastatur steht der Zeiger sofort auf einer Stunde: der laufenden oder der ersten im Bild
  const naechste = (i, r) => { const s = ruck(); let k = i + r * s; while (k >= 0 && k < N && wert(k) == null) k += r * s; return k < 0 || k >= N ? Math.max(0, Math.min(N - s, i)) : k; };   // überspringt Zeiten ohne Wert
  const randStunde = (i, auf) => { const s = ruck(); return (auf ? Math.ceil(i / s) : Math.floor(i / s)) * s; };   // Beginn der Stunde bzw. Viertelstunde
  const ersteStunde = () => { const [a, b] = sichtbar(), i = frueh(); return naechste((i >= a && i <= b ? randStunde(i) : randStunde(a, true)) - ruck(), 1); };
  svg.addEventListener('focus', () => { if (akt < 0 && svg.matches(':focus-visible')) { finger = null; zeigeStunde(ersteStunde()); } });
  svg.addEventListener('keydown', ev => {
    const [a, b] = sichtbar();
    let i;
    switch (ev.key) {
      case 'ArrowRight': case 'ArrowUp': i = akt < 0 ? ersteStunde() : naechste(akt, 1); break;
      case 'ArrowLeft': case 'ArrowDown': i = akt < 0 ? ersteStunde() : naechste(akt, -1); break;
      case 'Home': i = naechste(randStunde(a, true) - ruck(), 1); break;
      case 'End': i = naechste(randStunde(b) + ruck(), -1); break;
      case 'Enter': case ' ':
        ev.preventDefault();
        if (wahl < 0) { waehle(tagVon[akt < 0 ? ersteStunde() : akt], true, true); ansage(`${T[wahl].lang} geöffnet`); }
        return;
      default: return;
    }
    ev.preventDefault();
    if (i < a - ruck() / 2 || i > b) {       // über den Rand hinaus: in der Übersicht rückt die Leiste nach, im Tag folgt der Nachbartag
      const c = spalte(), t = tagVon[i];
      if (wahl >= 0) { waehle(t, false, true); } else {
        rolle.scrollLeft = i < a ? t * c : (t + 1) * c - rolle.clientWidth;
        dom = uebersicht();
        zeichne();
      }
    }
    finger = null;
    zeigeStunde(i);
  });

  // ---------------------------------------------------------------- Kopfleiste: gewählter Tag, sobald die Bühne weggescrollt ist
  const kopf = $('.kopf'), kopfTag = $('#kopf-tag');
  let tagWeg = false;
  function zeigeKopfTag() {
    const f = gewaehlt(), w = f ? f.w : wahl >= 0 ? schnitt(T[wahl]) : null;
    kopfTag.querySelector('.kt-text').textContent = `${kurz(f ? f.j : Math.max(0, wahl))} ${f ? uhr(f.a, dauer) + ' ' : ''}· ${fmt(w)} ${einh()}`;
    kopfTag.querySelector('.kt-farbe').style.background = w == null ? '' : `var(--s${stufe(w)})`;
    kopf.classList.toggle('mit-tag', w != null && tagWeg);
  }
  const kopfSicht = new IntersectionObserver(([e]) => {
    tagWeg = !e.isIntersecting && e.rootBounds != null && e.boundingClientRect.bottom <= e.rootBounds.top + 1;
    zeigeKopfTag();
  }, { rootMargin: `-${kopf.offsetHeight}px 0px 0px 0px` });
  kopfSicht.observe(box);
  kopfTag.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: ruhig.matches ? 'auto' : 'smooth' });
    svg.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------- Stundenplan: ab heute alle Stunden, dieselbe Stunde hier und im Bild
  const plan = $('#plan'), reihen = [...plan.querySelectorAll('tbody tr')], zellen = new Map();
  plan.querySelectorAll('td[data-i]').forEach(z => zellen.set(z.dataset.i * Q, z));      // nach der ersten Viertelstunde der Stunde
  const ersteZelle = reihe => { const z = reihe.querySelector('td[data-i]'); return z ? z.dataset.i * Q : 0; };
  function zeigePlan() {
    const f0 = jetztI() - Q;
    reihen.forEach(r => {
      const j = tagVon[ersteZelle(r)];
      r.hidden = vorbei(j);
      setzText(r.firstChild, kurz(j));
    });
    zellen.forEach((z, i) => {
      const v = stundenwert(i);
      z.className = v == null ? '' : `k${stufe(v)}${i <= f0 ? ' vorbei' : ''}${akt >= 0 && i === akt - akt % Q ? ' hier' : ''}`;
      setzText(z, fmt(v));
    });
    plan.closest('.plan').hidden = reihen.every(r => r.hidden);
    markierePlan();
  }
  // Balken an den Zellen: fein die günstigste Zeit jedes Tages, kräftig das Zeitfenster der Fahne. Über Mitternacht geht er am Folgetag weiter
  function markierePlan() {
    plan.querySelectorAll('.balken').forEach(b => b.remove());
    const ort = i => zellen.get(i - i % Q).cellIndex + i % Q / Q;    // in Zellen, auf die Viertelstunde genau
    const stueck = (a, b, k) => {                                    // a bis unter b, am selben Tag
      const e = document.createElement('i');
      e.className = `balken ${k}`;
      e.style.setProperty('--l', ort(b - 1) + 1 / Q - ort(a));
      e.style.setProperty('--o', a % Q / Q);
      zellen.get(a - a % Q).append(e);
    };
    const balken = (a, k) => {
      const t = T[tagVon[a]], ende = t.start + t.n, bis = a + dauer;
      if (!zellen.has(a - a % Q)) return;
      stueck(a, Math.min(bis, ende), bis > ende ? `${k} weiter` : k);
      if (bis > ende) stueck(ende, bis, `${k} folge`);
    };
    guenstig.forEach((f, j) => { if (f && !vorbei(j) && f.a !== fs) balken(f.a, ''); });
    if (fs >= 0) balken(fs, 'wahl');
  }
  plan.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse') return;
    const z = ev.target.closest('td[data-i]');
    finger = null;
    zeigeStunde(z ? z.dataset.i * Q : -1, Q);
  });
  plan.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') zeigeStunde(-1); });
  let getippt = -1;
  plan.addEventListener('click', ev => {
    const z = ev.target.closest('td[data-i]');
    finger = null;
    if (!z) return;
    const a = z.dataset.i * Q, ziel = klemme(a);
    if (a + Q <= frueh() || N - frueh() < dauer) { zeigeStunde(a, Q); return; }   // vergangen oder kein ganzes Fenster mehr: nur ablesen
    if (rueck) zuHeute.click();
    if (frei >= 0 && ziel === fs && getippt === a) { frei = -1; lege(true); } else verschiebe(ziel, true);   // dasselbe Feld noch einmal: zurück zur günstigsten Zeit
    getippt = a;
    sageFenster();
  });

  // ---------------------------------------------------------------- Tag im Detail
  const detail = $('#detail');
  let tabelleOffen = false;
  const icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const angabe = (t, w, z, k) => `<div class="${k || ''}"><dt>${t}</dt><dd><b>${w}</b>${z ? `<span>${z}</span>` : ''}</dd></div>`;
  const mitEinheit = v => `${fmt(v)} <small>${einh()}</small>`;

  // Einflüsse als Terrassen: vom Durchschnitt der letzten vier Wochen Stufe für Stufe zur Vorhersage. Die erste und die letzte Säule tragen die Farbe ihrer Preisstufe
  function einfluesse(t) {
    let e = t.basis, c = rund(lv(e));        // gerundet in Anzeigewerten; „Übriges“ nimmt Rundungsreste auf: endet genau auf dem Tagesdurchschnitt
    const z = [{ ic: 'basis', n: 'Letzte 4 Wochen', d: 'Durchschnitt', a: 0, b: c, k: 'basis', v: zahl(c), w: t.basis }];
    t.gruende.forEach(([ic, n, w, d], i) => {
      e = i === t.gruende.length - 1 ? t.vorh : Math.round((e + w) * 100) / 100;
      const neu = rund(lv(e));
      z.push({ ic, n, d, a: c, b: neu, k: neu < c ? 'minus' : neu > c ? 'plus' : 'null', v: vzZ(neu - c) });
      c = neu;
    });
    z.push({ ic: 'kurve', n: 'Vorhersage', d: `Durchschnitt, 80\u2011%\u2011Bereich ${fmt(t.bereich[0])}\u2060–\u2060${fmt(t.bereich[1])}`, a: 0, b: c, k: 'ziel', v: zahl(c), w: t.vorh });
    return z;
  }
  function terrassen(t) {
    const z = einfluesse(t), min = Math.min(0, ...z.map(r => Math.min(r.a, r.b))), max = Math.max(...z.map(r => Math.max(r.a, r.b)));
    const X = v => ((v - min) / (max - min || 1) * 100).toFixed(2);
    const ab = z[0].b, d = z[z.length - 1].b - ab;
    return `<h3>${d ? `${zahl(Math.abs(d))} ${einh()} ${d > 0 ? 'mehr' : 'weniger'} als` : 'So viel wie'} im Durchschnitt der letzten 4 Wochen</h3><ol class="terrassen${min < 0 ? ' tief' : ''}">` + z.map(r => {
      const u = Math.min(r.a, r.b), o = Math.max(r.a, r.b);
      return `<li class="${r.k}" data-u="${X(u)}" data-w="${Math.max(.8, X(o) - X(u)).toFixed(2)}" data-e="${X(r.b)}"${r.w == null ? '' : ` data-farbe="${stufe(r.w)}"`}>` +
        `<div class="saeule" aria-hidden="true"><i class="balken"></i></div><div class="name">${icon(r.ic)}<b>${esc(r.n)}</b><span class="d">${esc(r.d)}</span></div>` +
        `<div class="v">${r.v}${r.k === 'basis' || r.k === 'ziel' ? ` <small>${einh()}</small>` : ''}</div></li>`;
    }).join('') + '</ol>';
  }
  function tabelle(t) {
    let z = '';
    const f = guenstig[wahl], gut = i => f && i >= f.a && i < f.a + dauer, mitV = !t.fest || t.vorh != null;   // ohne Vorhersage vom Vortag keine leere Spalte
    for (let i = t.start; i < t.start + t.n; i += Q) {
      const h = i >> 2;
      z += `<tr><th scope="row">${stundeText(i)}<span class="nur-breit"> Uhr</span></th>` + [0, 1, 2, 3].map(q => `<td class="q${wert(i + q) == null ? '' : ` k${stufe(wert(i + q))}`}${gut(i + q) ? ' gut' : ''}">${fmt(wert(i + q))}</td>`).join('') +
        `${mitV ? `<td>${t.fest ? fmt(S.vorh[h]) : `${fmt(S.q10[h])}–${fmt(S.q90[h])}`}</td>` : ''}<td>${gw(S.wind[h])}</td><td>${gw(S.sonne[h])}</td></tr>`;
    }
    return `<details class="tabelle"${tabelleOffen ? ' open' : ''}><summary>Viertelstunden${mitV ? t.fest ? ', Vorhersage' : ', 80-%-Bereich' : ''}, Wind und Sonne</summary><table><caption class="unsichtbar">${esc(t.lang)}, ${t.fest ? echtName() : 'Vorhersage'} in ${einhLang()}</caption>` +
      `<thead><tr><th scope="col">Stunde</th>${['00', '15', '30', '45'].map(m => `<th scope="col" class="q">:${m}</th>`).join('')}${mitV ? `<th scope="col">${t.fest ? 'Vorhersage' : '80-%-Bereich'}</th>` : ''}<th scope="col">Wind (GW)</th><th scope="col">Sonne (GW)</th></tr></thead><tbody>${z}</tbody></table></details>`;
  }
  function zeigeDetail(neu) {
    if (wahl < 0) { detail.hidden = true; detail.innerHTML = ''; zeigeKopfTag(); return; }
    const t = T[wahl], f = guenstig[wahl], g = teuer[wahl], dl = [];
    if (vorbei(wahl) && f) dl.push(angabe(guenstigste(std()), mitEinheit(f.w), uhr(f.a, dauer) + ' Uhr', 'billig'));
    if (vorbei(wahl) && g) dl.push(angabe(teuerste(std()), mitEinheit(g.w), uhr(g.a, dauer) + ' Uhr', 'teuer'));
    if (t.fest || !t.gruende) dl.push(angabe('Tagesdurchschnitt', mitEinheit(schnitt(t)), t.fest ? '' : `80-%-Bereich ${fmt(t.bereich[0])}–${fmt(t.bereich[1])}`));
    if (t.fest && t.vorh != null) dl.push(angabe(t.quelle_text, mitEinheit(t.vorh), ''), angabe('Mittlere Abweichung je Stunde', `${fmtD(t.fehler)} <small>${einh()}</small>`, ''));
    if (!t.fest && t.neg >= 5) dl.push(angabe('Negativer Preis', `bis ${Math.round(t.neg)} <small>%</small>`, 'Wahrscheinlichkeit'));
    const unter = t.rueck ? t.vorh == null ? t.quelle_text : '' : t.fest ? 'Börsenpreise stehen fest' : '';
    const h = `<h2 id="detail-t">${esc(t.lang)}</h2>${unter ? `<p class="unter">${esc(unter)}</p>` : ''}${t.gruende ? terrassen(t) : ''}${dl.length ? `<dl class="angaben">${dl.join('')}</dl>` : ''}${tabelle(t)}`;
    const war = !detail.hidden, alt = [...detail.querySelectorAll('.terrassen li')].map(b => [b.style.getPropertyValue('--u'), b.style.getPropertyValue('--w')]);
    const fokus = detail.contains(document.activeElement);
    detail.innerHTML = h;
    if (fokus) detail.querySelector('summary').focus({ preventScroll: true });
    detail.hidden = false;
    detail.querySelector('details').addEventListener('toggle', ev => { tabelleOffen = ev.target.open; });
    const st = [...detail.querySelectorAll('.terrassen li')];
    const setze = () => st.forEach(b => { for (const k of ['u', 'w', 'e']) b.style.setProperty('--' + k, b.dataset[k]); });
    st.forEach(b => { if (b.dataset.farbe) b.style.setProperty('--farbe', `var(--s${b.dataset.farbe})`); });
    // Erster Tag: die Terrassen wachsen Stufe für Stufe. Tageswechsel: Text blendet über, Stufen wandern
    const bewegt = neu && !ruhig.matches, morph = bewegt && war && alt.length > 0 && alt.length === st.length;
    if (bewegt) {
      detail.classList.remove('neu', 'wechsel'); void detail.offsetWidth; detail.classList.add(war ? 'wechsel' : 'neu');
      st.forEach((b, k) => {
        b.style.setProperty('--e', b.dataset.e);
        if (morph) { b.style.setProperty('--u', alt[k][0]); b.style.setProperty('--w', alt[k][1]); }
        else { b.style.setProperty('--u', b.dataset.u); b.style.setProperty('--w', 0); b.querySelector('.balken').style.transitionDelay = 120 + 50 * k + 'ms'; }
      });
      requestAnimationFrame(() => requestAnimationFrame(setze));
    } else setze();
  }

  // ---------------------------------------------------------------- Tag wählen. tastatur: abgelesene Stunde behalten
  function waehle(i, animiert, tastatur) {
    if (i === wahl) return;
    const war = wahl;
    wahl = i;
    if (frei >= 0 && i >= 0 && tagVon[frei] !== i) frei = -1;
    if (!tastatur) zeigeStunde(-1);
    knoepfe.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    if (i >= 0) {
      zeigeTag(i);
      knoepfe.forEach((b, j) => { b.tabIndex = j === i ? 0 : -1; });
    }
    box.classList.toggle('zoom', i >= 0);
    zurueck.hidden = i < 0;
    zeigeBlatt();
    const ziel = i < 0 ? uebersicht() : [T[i].start, T[i].start + T[i].n], von = stabX;
    cancelAnimationFrame(fRaf);
    clearTimeout(haltT); halt = null; versatz = 0;
    zeigeFahne();
    if (fs >= 0) { fa = fs; fb = dauer; }
    if (animiert && !ruhig.matches) {
      const jetzt = dom;
      dom = ziel;
      flug = { von, nach: fs < 0 ? rand : mitte(fs, dauer), t0: performance.now() };
      dom = jetzt;
      [fWann, fWert, fVor].forEach(x => x.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }));
    } else flug = null;
    gehe(ziel, animiert);
    zeigeDetail(true);
    zeigeKopfTag();
    const anker = i < 0 ? '' : '#' + T[i].datum;                      // „Zurück“ schließt den Tag: Nur das Öffnen legt einen Eintrag im Verlauf an
    try {
      if (location.hash !== anker) {
        if (war < 0) history.pushState({ tag: 1 }, '', anker);
        else if (i < 0 && history.state && history.state.tag) history.back();
        else history.replaceState(history.state, '', anker || location.pathname + location.search);
      }
    } catch (e) { /* file:// */ }
    if (i >= 0 && akt < 0 && document.activeElement !== griff) ansage(knoepfe.includes(document.activeElement) && fs >= 0 ? fDiff.textContent : `${T[i].lang}: ${fs < 0 ? `Tagesdurchschnitt ${fmt(schnitt(T[i]))} ${einhLang()}` : griff.getAttribute('aria-valuetext')}`);   // Zeit und Preis nennt schon der Knopf
  }
  let amEnde = true, linkerTag = 0, rollRaf = 0, erstes = true;
  const zeigeSichtbare = () => {             // Vergangene Tage außerhalb des Ausschnitts sind für Bildschirmleser keine 90 Stationen vor „Heute“
    const c = spalte(), a = rolle.scrollLeft / c - .5, b = a + rolle.clientWidth / c;
    knoepfe.forEach((k, j) => { const weg = vorbei(j) && (j < a || j > b) && k !== document.activeElement; if (weg !== k.hasAttribute('aria-hidden')) k.toggleAttribute('aria-hidden', weg) && k.setAttribute('aria-hidden', 'true'); });
    if (wahl >= 0 || ih < 0) return;
    const im = j => j >= a && j <= b, tab = im(ih) ? ih : T.findIndex((t, j) => im(j));   // Tab erreicht die gezeigten Tage, sonst spränge die Leiste zurück zu heute
    if (tab >= 0 && !knoepfe.some((k, j) => k.tabIndex === 0 && im(j))) knoepfe.forEach((k, j) => { k.tabIndex = j === tab ? 0 : -1; });
  };
  function zeigeTag(i) {                     // gewählten Tag ganz in die Leiste holen, ohne die Seite zu verschieben
    const c = spalte(), x = i * c, s = rolle.scrollLeft;
    if (x < s - 1 || x + c > s + rolle.clientWidth + 1) rolle.scrollLeft = x < s ? x : x + c - rolle.clientWidth;
    amEnde = rolle.scrollLeft >= rolle.scrollWidth - rolle.clientWidth - 2;
    linkerTag = rolle.scrollLeft / c;
  }
  knoepfe.forEach((b, j) => {
    b.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') { ueber = j; zeigeSpalte(); } });
    b.addEventListener('pointerleave', () => { ueber = -1; zeigeSpalte(); });
    b.addEventListener('click', ev => { if (ev.detail < 2) waehle(wahl === j ? -1 : j, true); });   // ein Doppelklick öffnet nur
    b.addEventListener('keydown', ev => {
      const k = { ArrowRight: j + 1, ArrowLeft: j - 1, Home: 0, End: knoepfe.length - 1 }[ev.key];
      if (k == null || k < 0 || k >= knoepfe.length) return;
      ev.preventDefault();
      knoepfe[k].removeAttribute('aria-hidden');
      knoepfe[k].focus({ preventScroll: true });
      waehle(k, true);
    });
  });
  const frueher = $('#frueher'), spaeter = $('#spaeter');
  const blaettere = r => {                   // Übersicht: die Leiste rollt weiter; Tag: zum Nachbartag
    if (wahl >= 0) { const j = wahl + r; if (j >= 0 && j < T.length) waehle(j, true); return; }
    rolle.scrollBy({ left: r * spalte() * Math.max(1, Math.round(rolle.clientWidth / spalte()) - 1), behavior: ruhig.matches ? 'auto' : 'smooth' });
    setTimeout(() => { const c = spalte(), a = Math.round(rolle.scrollLeft / c), b = Math.min(T.length, a + Math.round(rolle.clientWidth / c)) - 1; ansage(`${T[a].lang} bis ${T[b].lang}`); }, 700);
  };
  const zeigeBlatt = () => {
    const hat = document.activeElement;
    frueher.hidden = wahl >= 0 ? wahl === 0 : rolle.scrollLeft < 2;
    $('#mehr').hidden = rolle.scrollLeft < 2 || rolle.scrollLeft < rolle.scrollWidth - rolle.clientWidth - 2 || knoepfe[Math.min(T.length - 1, Math.round(rolle.scrollLeft / spalte()))].querySelector('.wt').textContent.length > 7;   // „Do 31.12.“ braucht den Platz
    spaeter.hidden = wahl >= 0 ? wahl === T.length - 1 : rolle.scrollLeft >= rolle.scrollWidth - rolle.clientWidth - 2;
    if (hat === frueher && frueher.hidden || hat === spaeter && spaeter.hidden) knoepfe[wahl >= 0 ? wahl : hat === frueher ? 0 : T.length - 1].focus({ preventScroll: true });
    const [a, b] = uebersicht(), t = T[ih], fort = wahl < 0 && !!t && (t.start + t.n <= a + 1 || t.start >= b - 1);
    if (zuHeute.hidden !== fort) return;     // „Heute“ erscheint, sobald der heutige Tag nicht mehr im Bild ist
    const x = fahneX;
    zuHeute.hidden = !fort;
    zeigeFahne();
    if (halt == null) gleiteVon(x);
  };
  zuHeute.addEventListener('click', () => {
    rolle.scrollTo({ left: rolle.scrollWidth, behavior: ruhig.matches ? 'auto' : 'smooth' });
    knoepfe[ih].focus({ preventScroll: true });
  });
  frueher.addEventListener('click', () => blaettere(-1));
  spaeter.addEventListener('click', () => blaettere(1));
  const schliesse = () => { const j = wahl; waehle(-1, true); knoepfe[j].focus({ preventScroll: true }); };
  zurueck.addEventListener('click', schliesse);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Escape' || ev.defaultPrevented) return; if (wahl >= 0) schliesse(); else if (akt >= 0) { finger = null; zeigeStunde(-1); } });

  // ---------------------------------------------------------------- Beschriftung, Preisart, Aufschlag und Einheit
  const wahlFelder = [...document.querySelectorAll('.einheit-wahl')], eingabe = $('#aufschlag');
  const meldeAufschlag = text => { eingabe.setAttribute('aria-invalid', String(!!text)); $('#aufschlag-fehler').textContent = text; };
  const zeigeAufschlag = () => { eingabe.value = aufschlag.toFixed(1).replace('.', ','); meldeAufschlag(''); };
  function beschrifte() {                    // Tagesleiste: je Tag die günstigste Zeit
    knoepfe.forEach((k, j) => {
      const f = guenstig[j];
      setzText(k.querySelector('.wt'), kurz(j));
      setzText(k.querySelector('.was'), f ? guenstigste(std()) : '');
      setzText(k.querySelector('.von'), f ? zeitpunkt(f.a) : '–');
      if (f) setzText(k.querySelector('.bis'), bisUhr(f.a, dauer));
      k.querySelector('.zeit').classList.toggle('ohne', !f);
      setzText(k.querySelector('.wert b'), fmt(f ? f.w : null));
      k.className = `tag${f ? ` k${stufe(f.w)}` : ''}${vorbei(j) ? ' alt' : ''}`;
    });
  }
  // Negative Preise ab jetzt: feststehend oder ab der Wahrscheinlichkeit NEGATIV_AB aus webseite.py
  function zeigeNegativ() {
    const fest = [], offen = [];
    let hoch = 0;
    T.forEach((t, j) => {
      const bl = [];
      for (let h = Math.max(t.start, frueh()) >> 2, ende = (t.start + t.n) / Q, a = -1; h <= ende; h++) {
        const ja = h < ende && (S.echt[h] != null ? roh.S.echt[h] < 0 : S.neg[h] >= D.negativ_ab);
        if (ja) { if (a < 0) a = h; if (S.echt[h] == null) hoch = Math.max(hoch, S.neg[h]); } else if (a >= 0) { bl.push(stundeText(a * Q, (h - a) * Q) + ' Uhr'); a = -1; }
      }
      if (bl.length) (t.fest ? fest : offen).push(`${kurz(j)} ${bl.join(', ')}`);
    });
    $('#negativ').hidden = !fest.length && !offen.length;
    setzText($('#negativ-t'), [...fest, ...offen].join(', ') + (offen.length ? ` (Wahrscheinlichkeit bis ${Math.round(hoch * 100)}\u00a0%)` : ''));
  }
  $('#hinweis-boerse').textContent = 'ohne Netzentgelte, Steuern und Umlagen';      // im HTML steht dort die Formel des Endpreises
  function aktualisiere() {
    wahlFelder.forEach(f => {
      const an = f.dataset.gruppe === 'preis' ? (end ? 'end' : 'boerse') : (eur ? 'eur' : 'ct');
      f.dataset.wert = an;
      f.querySelectorAll('button').forEach(b => { const ja = b.dataset.w === an; b.setAttribute('aria-checked', String(ja)); b.tabIndex = ja ? 0 : -1; });
    });
    $('#hinweis-boerse').hidden = end;
    $('#rechnung').hidden = !end;
    $('#netz').hidden = !end || !NZ;
    document.querySelectorAll('[data-einheit]').forEach(x => { setzText(x, x.dataset.einheit === 'lang' ? einhLang() : einh()); });
    beschrifte();
    zeigeFahne();
    zeigePlan();
    zeigeKopfTag();
    if (wahl >= 0) zeigeDetail(false);
    if (akt >= 0) zeigeStunde(akt, aktL);
    zeichne();
  }
  function rechneNeu() {                     // Preisart oder Netzentgelte: Die günstigste Zeit kann eine andere sein, die Fahne gleitet hin
    stelleNetz(); rechne(); lege(true);
    aktualisiere();
    if (fs >= 0 && !rueck) sageFenster();
  }
  const setze = (gruppe, w) => {
    if ((gruppe === 'preis' ? end : eur) === (w === 'end' || w === 'eur')) return;
    if (gruppe === 'preis') { end = w === 'end'; try { localStorage.setItem('preisart', w); } catch (e) { /* Speicher gesperrt */ } } else eur = w === 'eur';
    merke();
    rechneNeu();
    if (!ruhig.matches)                      // neue Zahlen kurz aufblenden statt springen
      document.querySelectorAll('.wert b, .f-wert, .angaben b, .terrassen .v, .plan tbody').forEach(x => x.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }));
  };
  wahlFelder.forEach(f => f.querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => setze(f.dataset.gruppe, b.dataset.w));
    b.addEventListener('keydown', ev => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const andere = [...f.querySelectorAll('button')].find(x => x.getAttribute('aria-checked') !== 'true');
      setze(f.dataset.gruppe, andere.dataset.w);
      andere.focus();
    });
  }));
  let bestaetigt = aufschlag;                // gilt, solange Falsches im Feld steht: „120“ rechnet nicht mit 12
  eingabe.addEventListener('input', () => {
    const x = leseAufschlag(eingabe.value);
    if (x != null) meldeAufschlag('');
    aufschlag = x ?? bestaetigt; merke(); rechne(); lege(true); aktualisiere();
  });
  eingabe.addEventListener('change', () => { if (leseAufschlag(eingabe.value) != null) { bestaetigt = aufschlag; zeigeAufschlag(); } else meldeAufschlag('Zahl von 0 bis 100'); });   // Falsches bleibt mit seiner Meldung stehen
  eingabe.addEventListener('focus', () => { if (leseAufschlag(eingabe.value) != null) bestaetigt = aufschlag; requestAnimationFrame(() => eingabe.select()); });   // Tippen ersetzt den Wert
  zeigeAufschlag();
  const zeigeNetz = NZ ? NZ.starte(() => datumsuhr.format(new Date()).slice(0, 10), rechneNeu) : () => {};
  stelleNetz();

  // ---------------------------------------------------------------- Uhr: jede Minute und bei Rückkehr zur Seite
  // Vergangene Viertelstunden fallen aus jeder Empfehlung, um Mitternacht wechseln „Heute“ und „Morgen“
  let uhrStand = '';
  const folgetag = new Date(Date.parse(D.ausgabe + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const ausgabeTag = T.find(t => t.datum === D.ausgabe).lang;
  function stelleUhr() {
    const [tag, zeit] = datumsuhr.format(new Date()).split(' '), stand = `${tag} ${zeit.slice(0, 2)} ${Math.floor(zeit.slice(3) / 15)}`;
    if (stand !== uhrStand) {
      uhrStand = stand;
      if (heute && tag.slice(0, 7) !== heute.slice(0, 7)) zeigeNetz();   // neues Preisblatt, neues Quartal
      heute = tag; ih = T.findIndex(t => t.datum === heute);
      if (wahl < 0 && ih >= 0) knoepfe.forEach((b, j) => { b.tabIndex = j === ih ? 0 : -1; });
      const aus = frueh() > N - Q;
      $('#veraltet').hidden = !(aus || tag > folgetag || tag === folgetag && zeit >= '10');
      if (aus) setz($('#veraltet'), { role: 'heading', 'aria-level': 1 });   // ohne Antwort ist das die Überschrift der Seite
      setzText($('#veraltet'), aus ? `Vorhersage vom ${ausgabeTag.split(', ')[1]} ist abgelaufen` : `Vorhersage vom ${ausgabeTag}`);
      rechne();
      if (frei >= 0 && (aus || klemme(frei) !== frei)) frei = -1;    // das gewählte Fenster hat begonnen: zurück zur Empfehlung
      zeigeNegativ();
      zeigeBlatt();
      zeigeFahne();
      if (fs >= 0 && !gz) { cancelAnimationFrame(fRaf); fa = fs; fb = dauer; }
      aktualisiere();
    } else if (!gz) { zeigeFahne(); zeichne(); }
  }

  // ---------------------------------------------------------------- Eröffnung
  // Einmal je Aufruf, gut eine Sekunde: der Wind zieht auf, das Land hebt sich aus der Grundlinie, der Fahnenstab fällt ins Tal.
  // Die Antwort (Text der Fahne) steht von Anfang an da. Jede Eingabe springt ans Ende.
  const EINGABEN = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  function eroeffne() {
    const an = (el, kf, o) => el.animate(kf, { fill: 'backwards', ...o });
    const weich = 'cubic-bezier(.22, .8, .2, 1)';
    wind.forEach(p => p.setAttribute('pathLength', '1'));
    gelaende.style.transformOrigin = `0px ${zf(yB)}px`;
    stab.style.transformOrigin = `0px ${zf(yFu)}px`;
    auf = [
      ...wind.map((p, k) => an(p, [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { delay: 26 * k, duration: 900, easing: 'cubic-bezier(.4, 0, .2, 1)' })),
      an(sonne, [{ opacity: 0 }, { opacity: 1 }], { delay: 420, duration: 500, easing: 'ease-out' }),
      an(gelaende, [{ transform: 'scaleY(.02)' }, { transform: 'none' }], { delay: 80, duration: 900, easing: weich }),
      an(stab, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { delay: 620, duration: 460, easing: 'cubic-bezier(.3, .9, .3, 1)' }),
      ...[jetztG, ...marken.map(m => m.g), ...bodenmarken, namenG, grenzeL, griff].map(el => an(el, [{ opacity: 0 }, { opacity: 1 }], { delay: 820, duration: 300, easing: 'ease-out' })),
    ];
    Promise.allSettled(auf.map(x => x.finished)).then(eroeffnet);
    EINGABEN.forEach(n => addEventListener(n, eroeffnet, { capture: true, passive: true }));
  }
  function eroeffnet() {
    if (!auf) return;
    const a = auf;
    auf = null;
    a.forEach(x => x.cancel());
    EINGABEN.forEach(n => removeEventListener(n, eroeffnet, true));
    wind.forEach(p => p.removeAttribute('pathLength'));
    gelaende.style.transformOrigin = stab.style.transformOrigin = '';
  }
  // nicht bei Rückkehr von einer anderen Seite (View Transition), Zurück-Taste, Sprung zu einem Tag oder ruhiger Darstellung
  let uebergang = false;
  addEventListener('pagereveal', ev => { if (ev.viewTransition) { uebergang = true; eroeffnet(); } });
  const intern = (() => { try { return new URL(document.referrer).origin === location.origin; } catch (e) { return false; } })();
  const zurueckNav = /back_forward|reload/.test((performance.getEntriesByType('navigation')[0] || {}).type);

  // ---------------------------------------------------------------- Start
  rolle.addEventListener('scroll', () => {
    if (!druck && box.clientWidth !== W) return;                      // Fenster gedreht: Die Leiste rückt von selbst, gemessen wird erst danach
    amEnde = rolle.scrollLeft >= rolle.scrollWidth - rolle.clientWidth - 2;
    linkerTag = rolle.scrollLeft / spalte();
    zeigeBlatt();
    if (!rollRaf) rollRaf = requestAnimationFrame(() => {
      rollRaf = 0;
      if (wahl >= 0) return zeigeSichtbare();
      cancelAnimationFrame(raf);
      flug = null;
      dom = uebersicht();
      fahre();
      zeichne();
      if (rueck) zeigeFahne();
      zeigeSichtbare();
    });
  }, { passive: true });
  const miss = () => {
    sp = 0;
    const c = getComputedStyle(box), px = n => parseFloat(c.getPropertyValue(n)) || 0;
    rand = px('--rand'); yHi = px('--himmel-oben'); tief = px('--himmel-tief');
    if (druck) { W = 720; rand = 16; yHi = 2; yFu = tief + 24; H = yFu + 340; } else { W = box.clientWidth; H = box.clientHeight; yFu = fl.offsetTop + fl.offsetHeight; }
    O0 = yFu + px('--luft'); yB = H - px('--fuss');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const r of [boden, nebel]) setz(r, { x: 0, y: 0, width: W, height: H });
    setz(altland, { x: 0, y: 0, height: H }); licht.setAttribute('height', H);
    setz(abend, { width: W, height: yB });
    [...dunst.children].forEach((u, k) => u.setAttribute('y', zf((yB - O0) * (.05 + .018 * k))));
    setz(sockel, { x: 0, y: yB, width: W, height: H - yB });
    mass.font = `${schmal.matches && !druck ? 12 : 13}px ${getComputedStyle(box).fontFamily}`;   // Schrift der Namen im Bild (.name)
    passeEin();
  };
  new ResizeObserver(() => {
    if (druck) return;
    miss();
    rolle.scrollLeft = amEnde ? rolle.scrollWidth : linkerTag * spalte();
    if (wahl < 0) dom = uebersicht();
    zeichne();
    zeigeBlatt();
    if (rueck) zeigeFahne();
    if (erstes && W) {
      erstes = false;
      if (!ruhig.matches && wahl < 0 && !uebergang && !intern && !zurueckNav) eroeffne();
    }
  }).observe(box);
  // Druck: dasselbe Bild in Seitenbreite, ohne gewählten Tag ab heute; die Fahne steht dann darüber (stil.css)
  const drucke = an => {
    eroeffnet();
    druck = an;
    zeigeFahne();                                                    // gedruckt wird ab heute, auch aus dem Rückblick
    miss();
    if (wahl < 0) dom = an && ih >= 0 ? [T[ih].start, N] : uebersicht();
    cancelAnimationFrame(skRaf); skRaf = 0; sk = null;
    zeichne();
  };
  addEventListener('beforeprint', () => drucke(true));
  addEventListener('afterprint', () => drucke(false));
  rolle.scrollLeft = rolle.scrollWidth;
  miss();
  dom = uebersicht();
  stelleUhr();
  const ausAdresse = animiert => {                                   // „#2026-12-21“ öffnet den Tag, alles andere alle Tage
    const j = T.findIndex(t => '#' + t.datum === location.hash);
    waehle(j, animiert);
  };
  ausAdresse(false);
  $('.sprung').addEventListener('click', ev => { ev.preventDefault(); $('#inhalt').focus(); });   // ohne Anker: Der geöffnete Tag bleibt
  addEventListener('hashchange', () => ausAdresse(true));
  (window.requestIdleCallback || setTimeout)(() => { for (let j = T.length - 1; j >= Math.max(0, T.length - 20); j--) if (!nacht[j]) zeig(nachtTag(j), false); });   // Nächte der jüngsten Tage vorab
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('bereit')));   // Schalter gleiten erst nach dem Laden
  setInterval(stelleUhr, 60000);
  zeigeSichtbare();
  // Safari leert bei „Zurück“ die Felder und rollt die Tagesleiste an den Anfang
  addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    if (NZ && NZ.gemerkt() !== werte) { location.reload(); return; } // auf der Smart-Home-Seite geändert
    const [e, l] = stand;
    setTimeout(() => { rolle.scrollLeft = e ? rolle.scrollWidth : l * spalte(); zeigeAufschlag(); zeigeNetz(); stelleUhr(); }, 0);
  });
  let stand = [true, 0], werte = '';
  addEventListener('pagehide', () => { stand = [amEnde, linkerTag]; werte = NZ ? NZ.gemerkt() : ''; });
  // Neue Vorhersage oder neue Börsenpreise: Eine offene Seite lädt sie nach, aber nie, während jemand sie bedient
  let geprueft = Date.now(), bedient = 0;
  EINGABEN.forEach(n => addEventListener(n, () => { bedient = Date.now(); }, { capture: true, passive: true }));
  const frisch = async () => {
    if (document.hidden || gz || frei >= 0 || Date.now() - geprueft < 6e5 || Date.now() - bedient < 6e4 || /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && document.activeElement !== frist) return;
    geprueft = Date.now();
    try {
      const neu = (await fetch(location.pathname, { method: 'HEAD', cache: 'no-cache' })).headers.get('last-modified');
      if (!neu || !(Date.parse(neu) > Date.parse(document.lastModified)) || sessionStorage.getItem('geladen') === neu) return;
      sessionStorage.setItem('geladen', neu);                       // je Stand nur einmal
      location.reload();
    } catch (e) { /* ohne Netz bleibt der Stand */ }
  };
  setInterval(frisch, 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { stelleUhr(); frisch(); } });
})(); } catch (e) {                          // bricht das Skript ab, gilt wieder, was im HTML steht (stil.css, „Ohne Skript“)
  document.documentElement.className = 'ohne';
  throw e;
}
