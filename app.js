// Strompreisvorschau: Der Preis ist eine Landschaft, das Licht darin das Zeitfenster. Ohne Bibliotheken. Gezeichnet wird in landschaft.js,
// die zeitabhängigen Netzentgelte rechnet netz.js.
'use strict';
try { (() => {
const $ = s => document.querySelector(s), quelle = $('#daten');
if (!quelle) return;
const D = JSON.parse(quelle.textContent);
// Gerechnet wird in Viertelstunden: i, N, T[j].start, T[j].n und dauer zählen sie. S hält die Stundenwerte (Stelle i >> 2), V die Viertelstunden, alles in €/MWh
const Q = 4, S = D.stunden, V = D.viertel, T = D.tage, M = S.echt.length, N = M * Q, GRENZE = D.grenze * Q;
T.forEach(t => { t.start *= Q; t.n *= Q; });
const NS = 'http://www.w3.org/2000/svg';
const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const sv = (art, a = {}) => { const e = document.createElementNS(NS, art); for (const n in a) e.setAttribute(n, a[n]); return e; };
const zeichen = n => { const s = sv('svg', { class: 'ic', 'aria-hidden': 'true' }); s.append(sv('use', { href: `#i-${n}` })); return s; };
const setzText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const setzVar = (e, w) => { for (const n in w) e.style.setProperty(`--${n}`, w[n]); };
const spanne = (a, b) => `${a}${b[0] === '−' ? ' bis ' : '–'}${b}`;         // „−17,0 bis −10,0“: Strich und Minus verschmelzen sonst
const klemm = (v, a, b) => Math.min(b, Math.max(a, v)), weich = (a, b, v) => { const t = klemm((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Breiten in em wie in stil.css: Mit großer Schrift gilt die schmale Anordnung früher
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), dunkel = matchMedia('(prefers-color-scheme: dark)'), hochkant = matchMedia('(max-width: 62.4em)'), schmal = matchMedia('(max-width: 43.74em)'), winzig = matchMedia('(max-width: 23.7em)');
const sperre = (e, aus) => { if (e.ariaDisabled !== String(aus)) e.setAttribute('aria-disabled', String(aus)); };      // statt disabled: Der Fokus bleibt auf dem Knopf

// ---------------------------------------------------------------- Einstellungen und Zahlen
// Endpreis = Börsenpreis × 1,19 + Aufschlag (ct/kWh, brutto); Voreinstellung nach BDEW-Strompreisanalyse 10/2026:
// Netzentgelte 9,24 + Stromsteuer 2,05 + Konzessionsabgabe 1,67 + Umlagen 2,95 = 15,9 ct netto, mit 19 % MwSt. 18,9 ct
const MWST = 1.19, DAUER_MAX = 12;
let eur = false, end = true, aufschlag = 19, eigen = false, wunsch = 3;                  // eigen: Aufschlag selbst eingetragen. wunsch: eingestellte Dauer in Stunden
const leseAufschlag = s => {                                         // „18,95“ → 19: gerechnet wird mit der Stelle, die das Feld zeigt; sonst null
  const x = /^\s*\d+([.,]\d*)?\s*(ct)?\s*$/i.test(s) ? Math.round(parseFloat(s.replace(',', '.')) * 10) / 10 : NaN;
  return x <= 100 ? x : null;
};
const speicher = { lies: (k, wo = 'localStorage') => { try { return window[wo].getItem(k) || ''; } catch { return ''; } }, setz: (k, v, wo = 'localStorage') => { try { window[wo].setItem(k, v); } catch { /* Speicher gesperrt */ } } };
{
  eur = speicher.lies('einheit') === 'eur'; end = speicher.lies('preisart') !== 'boerse';
  const a = leseAufschlag(speicher.lies('aufschlag')), l = parseInt(speicher.lies('dauer'), 10);
  if (a != null) { aufschlag = a; eigen = true; }
  if (l >= 1 && l <= DAUER_MAX) wunsch = l;
}
const lv = v => end ? v * MWST + aufschlag * 10 : v, dv = d => end ? d * MWST : d;      // Preisniveau und Preisabstand: Börse oder Endpreis
const rund = v => Math.sign(v) * Math.round(Math.abs(v));            // wie Python: halbe Werte vom Nullpunkt weg
const zahl = v => { const r = rund(v); return (eur ? String(r) : (r / 10).toFixed(1).replace('.', ',')).replace('-', '−'); };
const fmt = v => v == null || !isFinite(v) ? '–' : zahl(lv(v)), fmtD = d => d == null || !isFinite(d) ? '–' : zahl(dv(d));
const mitVz = r => (r > 0 ? '+' : r < 0 ? '−' : '±') + zahl(Math.abs(r));
const artName = () => end ? 'Endpreis' : 'Börsenpreis', einh = () => eur ? '€/MWh' : 'ct', einhLang = () => eur ? '€/MWh' : 'ct/kWh';
const gw = v => v == null ? '–' : v < .95 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace('0,0', '0') : String(Math.round(v));
const tagVon = new Int16Array(N);
T.forEach((t, j) => tagVon.fill(j, t.start, t.start + t.n));

// ---------------------------------------------------------------- Uhr und Namen
const datumsuhr = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
const jetztI = () => (Date.now() - D.start_ms) / 9e5, frueh = () => Math.max(0, Math.floor(jetztI()));      // frueh: laufende Viertelstunde, frühester Beginn jeder Empfehlung
let heute = '', ih = -1;                                             // Datum und Stelle von heute (stelleUhr)
const vorbei = j => T[j].datum < heute, nah = j => ih >= 0 && (j === ih || j === ih + 1);
const tagName = j => nah(j) ? (j === ih ? 'Heute' : 'Morgen') : j === ih - 1 ? 'Gestern' : T[j].lang.split(',')[0];
const datumKurz = j => { const [, , t] = T[j].datum.split('-'), m = T[j].lang.split(' ').at(-1); return `${+t}. ${m.length > 4 ? `${m.slice(0, 3)}.` : m}`; };      // „24. Dez.“, „3. Mai“
const kurz = j => { const [, m, t] = T[j].datum.split('-'); return nah(j) ? tagName(j) : `${T[j].lang.slice(0, 2)} ${+t}.${m === heute.slice(5, 7) || j > ih ? '' : `${+m}.`}`; };      // „Heute“, „Mo 21.“, in einem anderen Monat „Fr 2.10.“
const datumKnapp = j => { const [, m, t] = T[j].datum.split('-'); return m === heute.slice(5, 7) ? `${+t}.` : `${+t}.${+m}.`; };      // „22.“, „22.9.“
const tagAntwort = j => j < ih - 1 ? `${T[j].lang.slice(0, 2)} ${datumKurz(j)}` : tagName(j);
const zeitpunkt = (i, ende) => { const h = S.h[i >> 2], m = i % Q * 15 + (ende ? 15 : 0); return m === 60 ? `${h + 1}:00` : `${h}:${String(m).padStart(2, '0')}`; };
const uhr = (a, l) => `${zeitpunkt(a)}–${zeitpunkt(a + l - 1, true)}`;
const stundeText = (a, l = Q) => `${S.h[a >> 2]}–${S.h[(a + l - 1) >> 2] + 1}`;         // volle Stunden: „13–14“
const stunden = l => l === 1 ? 'Stunde' : 'Stunden', std = () => dauer / Q;
const guenstigste = l => l === 1 ? 'Günstigste Stunde' : `Günstigste ${l} Stunden`, teuerste = l => l === 1 ? 'Teuerste Stunde' : `Teuerste ${l} Stunden`;
const inZeit = a => { const m = Math.round((a - jetztI()) * 15); return m <= 0 || m >= 1440 ? '' : `Start in ${m < 90 ? `${m} min` : m >= 600 ? `${Math.round(m / 60)} h` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`}`; };

// ---------------------------------------------------------------- Preise und Zeitfenster
// Zeitabhängige Netzentgelte (netz.js): Im Endpreis enthalten S, V und T den Abstand zum Standardtarif schon, ohne Mehrwertsteuer und je Viertelstunde.
// So gelten sie überall: Zeitfenster, Landschaft, Farben, Zahlen. Den Standardtarif enthält der Aufschlag. roh: Preise ohne sie
const NZ = window.NETZ, roh = { S: { echt: S.echt, vorh: S.vorh, q10: S.q10, q90: S.q90 }, V: { echt: V.echt, vorh: V.vorh }, T: T.map(t => ({ echt: t.echt, vorh: t.vorh, basis: t.basis, bereich: t.bereich })) };
const wert = i => V.echt[i] ?? V.vorh[i], stundenwert = h => S.echt[h] ?? S.vorh[h], schnitt = t => t.fest ? t.echt : t.vorh;      // Börsenpreis, wo er feststeht, sonst die Vorhersage
// Summen vorab: Durchschnitt beliebiger Zeitfenster ohne Schleife. Werte auf 1e-6 gerundet, damit Gleichstand Gleichstand bleibt
const summe = new Float64Array(N + 1), luecken = new Int16Array(N + 1);
const mittel = (a, l) => a < 0 || a + l > N || luecken[a + l] - luecken[a] ? null : Math.round((summe[a + l] - summe[a]) / l * 1e6) / 1e6;
let netzStand = null, zone = new Float64Array(N), kurven = null;     // zone: Abstand zum Standardtarif je Viertelstunde, €/MWh ohne Mehrwertsteuer
function stelleNetz() {
  const z = new Float64Array(N);
  if (end && NZ) T.forEach(t => { for (let i = t.start; i < t.start + t.n; i++) z[i] = NZ.abstand(t.datum, S.h[i >> 2] * 60 + i % Q * 15); });
  const stand = z.join();
  if (stand === netzStand) return;
  netzStand = stand; zone = z;
  const mit = (A, f) => A.map((v, i) => v == null ? null : v + f(i)), schnittZ = (a, n) => z.slice(a, a + n).reduce((x, y) => x + y, 0) / n;
  for (const n in roh.V) V[n] = mit(roh.V[n], i => z[i]);
  for (const n in roh.S) S[n] = mit(roh.S[n], h => schnittZ(h * Q, Q));
  T.forEach((t, j) => {
    const r = roh.T[j], d = schnittZ(t.start, t.n);
    for (const n of ['echt', 'vorh', 'basis']) if (r[n] != null) t[n] = r[n] + d;
    if (r.bereich) t.bereich = r.bereich.map(v => v + d);
  });
  for (let i = 0; i < N; i++) { const w = wert(i); summe[i + 1] = summe[i] + (w ?? 0); luecken[i + 1] = luecken[i] + (w == null); }
  kurven = formen();
}
// Zeitfenster beginnen frühestens mit der laufenden Viertelstunde, an vergangenen Tagen um 0 Uhr. Gleichstand: das frühere. vz −1: das teuerste
const fenster = (von, bis, l, vz) => {
  let a = -1, w = null;
  for (let i = von; i < bis; i++) { const m = mittel(i, l); if (m != null && (w == null || (m - w) * vz < 0)) { a = i; w = m; } }
  return a < 0 ? null : { a, w, j: tagVon[a] };
};
// Das eines Tages liegt ganz in ihm, sonst stünde dort oft 23:45 Uhr, obwohl die Nacht danach gemeint ist. Reicht der Rest von heute nicht, geht es über Mitternacht.
// Das teuerste steht neben dem Tagesdurchschnitt und gilt wie er für den ganzen Tag
const tagesFenster = (j, l, vz = 1) => {
  const t = T[j], von = vorbei(j) || vz < 0 ? t.start : Math.max(t.start, frueh()), ende = t.start + t.n;
  return fenster(von, ende - l + 1, l, vz) || fenster(von, ende, l, vz);
};
let dauer = 0, guenstig = [], teuer = [], bestes = null, teuerstesF = null, teuerFrist = null, jetztW = null, frei = -1;      // frei: Beginn, den der Besucher gewählt hat (−1: das günstigste Fenster); teuerFrist: das teuerste bis zur Frist
let fristWahl = speicher.lies('frist', 'sessionStorage'), fristGilt = '', fristen = [];      // gewählt und geltend: Passt die Dauer nicht mehr hinein, gilt die nächste. '' heißt: alle Tage
function rechne() {
  const rest = N - frueh();
  dauer = rest >= Q ? Math.min(wunsch * Q, rest - rest % Q) : wunsch * Q;               // volle Stunden, nie länger, als die Vorhersage noch reicht
  guenstig = T.map((t, j) => tagesFenster(j, dauer));
  const ohne = (f, g) => f && g && rund(lv(f.w)) === rund(lv(g.w)) ? null : f;          // kostet alles gleich viel oder bleibt nur ein Fenster übrig, gibt es kein teuerstes
  teuer = T.map((t, j) => ohne(tagesFenster(j, dauer, -1), guenstig[j]));
  if (fristWahl.slice(0, 10) < heute) fristWahl = '';
  const passt = bis => bis - frueh() >= dauer, sieben = j => T[j].start + Q * S.h.slice(T[j].start / Q, (T[j].start + T[j].n) / Q).indexOf(7), nachts = ih >= 0 && passt(sieben(ih));
  fristen = ih < 0 ? [] : T.flatMap((t, j) => {                      // Fristen, bis zu denen die Dauer noch passt, heute und morgen auch 7 Uhr. texte: der erste, der Platz hat
    if (j < ih) return [];
    const wort = j === ih ? 'heute' : j === ih + 1 ? 'morgen' : T[j].lang.split(',')[0], zwei = `${T[j].lang.slice(0, 2)}.`, bald = j > ih && nachts;
    return [...(nah(j) ? [{ id: `${t.datum}T07`, texte: [`bis ${wort} 7 Uhr`, ...(bald ? ['morgen 7 Uhr', `${zwei} 7 Uhr`, `${zwei} 7`] : ['bis 7 Uhr', '7 Uhr'])], satz: bald ? ['morgen 7 Uhr', `${zwei} 7 Uhr`] : ['7 Uhr', '7 Uhr'], bis: sieben(j) }] : []),
      { id: `${t.datum}T24`, texte: j === ih ? ['bis heute 24 Uhr', 'bis 24 Uhr', '24 Uhr'] : j === ih + 1 ? ['bis morgen 24 Uhr', 'bis morgen', `bis ${zwei}`, zwei] : [`bis ${wort}`, `bis ${zwei}`, zwei], satz: j === ih ? ['24 Uhr', '24 Uhr'] : j === ih + 1 ? ['morgen 24 Uhr', `${zwei} 24 Uhr`] : [wort, zwei], bis: t.start + t.n }].filter(f => passt(f.bis));
  });
  const f = fristWahl && fristen.find(x => x.id >= fristWahl) || fristen.at(-1);
  fristGilt = !f || f === fristen.at(-1) ? '' : f.id;
  bestes = f ? fenster(frueh(), f.bis - dauer + 1, dauer, 1) : null;                    // über alle Tage, auch über Mitternacht
  teuerstesF = ohne(fenster(frueh(), N, dauer, -1), bestes); teuerFrist = f && ohne(fenster(frueh(), f.bis - dauer + 1, dauer, -1), bestes);
  jetztW = jetztI() < N ? mittel(frueh(), dauer) : null;             // „jetzt“: dieselbe Dauer ab der laufenden Viertelstunde
  const wieJetzt = x => x && jetztW != null && rund(lv(jetztW)) === rund(lv(x.w)) ? { a: frueh(), w: jetztW, j: tagVon[frueh()] } : x;
  bestes = wieJetzt(bestes); if (ih >= 0) guenstig[ih] = wieJetzt(guenstig[ih]);        // spart Warten nichts, gilt jetzt
  if (frei >= 0) frei = klemm(frei, 0, N - dauer);
}
const gewaehlt = () => frei < 0 || bestes && frei === bestes.a ? bestes : { a: frei, w: mittel(frei, dauer), j: tagVon[frei] };
const laengste = () => Math.min(DAUER_MAX, Math.floor((N - frueh()) / Q));              // in Stunden

// ---------------------------------------------------------------- Kurven
// Glatt durch die Mitten der Stunden oder Viertelstunden, ohne Ausschläge über die Werte hinaus. f(i) gibt den Preis an der Stelle i, NaN in Lücken
const kurve = (w, s) => {
  const n = w.length, v = Float64Array.from(w, x => x ?? NaN), m = new Float64Array(n);
  for (let k = 1; k < n - 1; k++) { const a = v[k] - v[k - 1], b = v[k + 1] - v[k]; m[k] = a * b > 0 ? 2 * a * b / (a + b) : 0; }
  return i => {
    const u = klemm(i / s - .5, 0, n - 1), k = Math.min(n - 2, Math.floor(u)), t = u - k, q = t * t, c = q * t;
    if (isNaN(v[k + 1])) return t < .5 ? v[k] : NaN;
    if (isNaN(v[k])) return t < .5 ? NaN : v[k + 1];
    return (2 * c - 3 * q + 1) * v[k] + (c - 2 * q + t) * m[k] + (3 * q - 2 * c) * v[k + 1] + (c - q) * m[k + 1];
  };
};
const geschlossen = A => {                                           // Datenlücken überbrückt die Linie gerade, sonst fiele sie auf 0 und sähe nach billigem Strom aus
  const B = [...A];
  for (let i = 0; i < B.length; i++) if (B[i] == null) { let k = i; while (k < B.length && B[k] == null) k++; const a = B[i - 1] ?? B[k] ?? 0, b = B[k] ?? a; for (let n = i; n < k; n++) B[n] = a + (b - a) * (n - i + 1) / (k - i + 1); i = k; }
  return B;
};
function formen() {
  const land = geschlossen(S.echt.map((v, h) => stundenwert(h))), rand = n => S[n].map((v, h) => S.echt[h] ?? v ?? S.vorh[h] ?? land[h]);
  // Im geöffneten Tag Viertelstunden. Fehlen sie (vier gleiche Werte je Stunde), folgt er der glatten Stundenkurve statt einer Treppe
  const glatt = kurve(land, Q), fein = new Array(N);
  for (const t of T) { const ohne = Array.from({ length: t.n }, (_, k) => wert(t.start + k)).every((v, k, A) => v === A[k - k % Q]); for (let i = t.start; i < t.start + t.n; i++) fein[i] = ohne ? glatt(i + .5) : wert(i) ?? land[i >> 2]; }
  const weit = n => { const ab = kurve(S[n].map((v, h) => v == null || S.echt[h] != null ? 0 : v - S.vorh[h]), Q); return fein.map((v, i) => S.echt[i >> 2] != null ? v : v + ab(i + .5)); };      // der Bereich wandert mit seiner Viertelstunde, sein Abstand ändert sich weich
  return { stunden: { land: glatt, unten: kurve(rand('q10'), Q), oben: kurve(rand('q90'), Q) }, viertel: { land: kurve(fein, 1), unten: kurve(weit('q10'), 1), oben: kurve(weit('q90'), 1) },
    vortag: kurve(S.vorh.map((v, h) => S.echt[h] == null ? null : v), Q) };
}
const windBei = kurve(S.wind, Q);

// ---------------------------------------------------------------- Das Bild: Maße, Kamera, Gelände
const szene = $('#szene'), rolle = $('#rolle'), weite = $('#weite'), griff = $('#griff'), RAND = 160;
const linien = { svg: $('#linien'), vortag: $('#l-vortag'), pegel: $('#l-pegel'), nullw: $('#l-null'), band: $('#l-band'), land: $('#l-land'), licht: $('#l-licht'), grat: $('#l-grat') };
let flach = false;                                                   // true: ohne WebGL, dann zeichnet das SVG auch das Gelände
const ohneGrafik = an => { flach = an; document.documentElement.classList.toggle('flach', an); alteKamera = NaN; wecke(); };
let male = Landschaft($('#bild'), () => ohneGrafik(true), () => ohneGrafik(false));
// n Spalten mit je 2 Zeilen zu 4 Werten; mit verlauf 7 weitere für die Farben (landschaft.js)
const leerBild = verlauf => ({ B: 0, H: 0, n: 0, dpr: 1, rand: RAND, zeit: 40, verlauf, spalten: new Float32Array(8), farben: [], masse: [0, 0, 0, 0], sonne: [0, 0, 0, 0], mond: [0, 0, 0, 0], licht: [0, 0, 0, 0], lage: [0, 0, 0, 0], schrift: [0, 0, 0] });
const z = leerBild();
let ppq = 1, sk = null, ueberhang = 0, schaerfe = 2, alteKamera = NaN, sicht = true, verdeckt = false, amEnde = true, mitteT = N, gerollt = -1e4;      // ppq: Bildpunkte je Viertelstunde; sk: Preise am unteren und oberen Rand
const kamera = () => rolle.scrollLeft;
const platz = z => { const n = Math.ceil(z.B) + 2 * z.rand; if (z.n !== n) { z.n = n; z.spalten = new Float32Array(n * (z.verlauf ? 36 : 8)); } };
const spalteY = (z, x, n = 0) => { const u = klemm(x + z.rand, 0, z.n - 2), i = Math.floor(u), C = z.spalten; return C[i * 4 + n] * (1 - u + i) + C[i * 4 + 4 + n] * (u - i); };
const wischen = (q, r) => { const n = q.length, o = new Float32Array(n), s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + q[i]; for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); o[i] = (s[b] - s[a]) / (b - a); } return o; };
// Höhenmaß nach dem sichtbaren Ausschnitt. Die Höhen verhalten sich wie die Preise, gestaucht wird nichts; mindestens 12 ct Spanne, damit ruhige Tage ruhig aussehen. Unter dem tiefsten Preis bleibt Platz für die Legende, im Rückblick zwei Zeilen
const skalaFuer = (a, b, vorhMit) => {
  let lo = Infinity, hi = -Infinity, gipfel = -Infinity;
  for (let h = Math.max(0, Math.floor(a / Q)); h < Math.min(M, Math.ceil(b / Q)); h++) for (const v of S.echt[h] != null ? [S.echt[h], vorhMit ? S.vorh[h] : null] : [S.q10[h], S.q90[h], S.vorh[h]]) if (v != null) { const w = lv(v); if (w < lo) lo = w; if (w > hi) hi = w; if (v === stundenwert(h) && w > gipfel) gipfel = w; }
  if (!isFinite(lo)) { lo = 0; hi = 100; }
  const d = Math.max(120, hi - lo), u = vorhMit ? klemm((z.H < 480 ? 46 : 66) / landH, .145, .3) : .145; lo = Math.min(lo, hi - d);
  return { lo: lo - d * u / (1 - u), hi: Math.max(hi + d * .02, gipfel + d * .12, lo + d) };                    // über dem höchsten Preis bleibt Platz für seine Zahl
};
const hoehe = (v, sk) => (lv(v) - sk.lo) / (sk.hi - sk.lo);
function gelaende(z, k, s, ppq, grund, landH, sk) {
  const n = z.n, y = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n), o = n * 4, C = z.spalten, R = Math.max(1, Math.round(ppq * 1.2)), f = klemm(ppq / 1.7, .62, 1.3);
  for (let x = 0; x < n; x++) {
    const i = (x - z.rand + s) / ppq, aus = (i > N ? .6 + .4 * Math.exp(-(i - N) / 60) : 1) * landH;
    y[x] = grund - hoehe(k.land(i), sk) * aus; u[x] = grund - hoehe(k.unten(i), sk) * aus; v[x] = grund - hoehe(k.oben(i), sk) * aus; C[x * 4 + 3] = weich(GRENZE - 1, GRENZE + 3, i);
  }
  const us = wischen(u, R), vs = wischen(v, R), b1 = wischen(wischen(y, 3), 3), b2 = wischen(wischen(y, Math.round(9 * f)), Math.round(9 * f)), b3 = wischen(wischen(y, Math.round(28 * f)), Math.round(28 * f));
  for (let x = 0; x < n; x++) { const q = C[x * 4 + 3]; C[x * 4] = y[x]; C[x * 4 + 1] = y[x] + (Math.max(us[x], y[x]) - y[x]) * q; C[x * 4 + 2] = y[x] + (Math.min(vs[x], y[x]) - y[x]) * q; C[o + x * 4] = b1[x]; C[o + x * 4 + 1] = b2[x]; C[o + x * 4 + 2] = b3[x]; }
}
// Licht der Stunde: Sonne, Mond und Wind zum gewählten Zeitpunkt. sx, mx: −1 im Osten, 0 im Süden, 1 im Westen
const lichtZu = i => {
  const g = Gestirn(D.start_ms + i * 9e5), x = o => klemm(o.w / Math.max(o.tagbogen, 40), -1.2, 1.2);
  return { el: klemm(g.sonne.hoehe, -20, 62), sx: x(g.sonne), mel: g.mond.hoehe, mx: x(g.mond), ph: g.phase, wi: klemm((windBei(i) || 0) / 45, 0, 1) };
};
const folge = (hm, soll, g) => { let m = 0; for (const n in soll) { const d = soll[n] - hm[n]; m = Math.max(m, Math.abs(d)); hm[n] += d * (n === 'ph' && Math.abs(d) > 180 ? 1 : g); } return m > .003; };
// Waagerecht steht im Bild die Zeit: Sonne und Mond stehen deshalb über dem Licht, morgens links davon, abends rechts. xl: dessen Mitte, oben: bis hierhin reicht die Schrift
function beleuchte(z, hm, xl, oben) {
  const { el: e, ort = e, sx, mel, mx, ph, wi } = hm, hz = z.masse[1], frei = hz - oben, weite = klemm(z.B * .13, 56, 150), r = z.B < 700 ? 12 : 15; z.farben = Farbe.palette(e, dunkel.matches);
  // Die Sonne steigt mit ihrer wirklichen Höhe, im Winter bis auf halbe, im Juni fast auf ganze Höhe des freien Himmels: nie in die Schrift, nie an den Griff. Ist dort kein Platz, scheint sie ohne Scheibe
  const xs = xl + sx * weite, neben = Math.min(Math.abs(xs - xl), 56), tiefst = spalteY(z, xl) - Math.sqrt(56 * 56 - neben * neben) + 200 * weich(40, 56, neben) + 300 * weich(4, -2, ort);
  z.sonne = [xs, Math.max(oben + r, Math.min(tiefst, hz + 18 - (1 - Math.exp(-ort / 16)) * (hz + 18 - oben - r))), weich(-7, -.5, e) * weich(-24, 4, tiefst - oben - r), e];
  const x = xl < -40 || xl > z.B + 40 ? xl : klemm(xl + mx * weite, r + 16, z.B - r - 16); let tief = Infinity; for (let i = x - r - 4; i <= x + r + 4; i += 2) tief = Math.min(tief, spalteY(z, i, 2)); tief -= r + 16;      // frei über dem Dunst, auch über schmalen Gipfeln
  z.mond = [x, klemm(hz - 14 - weich(0, 62, mel) * Math.max(8, frei - 22), oben + r, Math.max(oben + r, tief)), weich(0, 8, mel) * weich(1.5, -4.5, e) * weich(-10, 8, tief - oben - r), ph * Math.PI / 180];
  z.lage[2] = weich(-4, -13, e); z.lage[3] = wi;
}
let grund = 0, landH = 0, seite = 20, stand = '';                    // seite: Abstand der Schrift vom Rand
function messen(e) {
  const r = szene.getBoundingClientRect(); if (!r.width || druckt) return;
  const c = getComputedStyle(szene), regler = $('.regler'), R = regler.getBoundingClientRect(), unten = getComputedStyle(regler).position === 'absolute', kante = q => q.getBoundingClientRect().bottom - r.top;
  const neu = [r.width, r.height, kante($('.antwort')), kante($('#veraltet')), R.top - r.top, R.right].map(Math.round).join(); if (Array.isArray(e) && neu === stand) return; stand = neu;      // der Beobachter meldet auch Bruchteile eines Bildpunkts
  z.B = r.width; z.H = r.height; seite = parseFloat(getComputedStyle($('.antwort')).paddingLeft); const rem = parseFloat(getComputedStyle(document.documentElement).fontSize); z.zeile = 1.125 * rem;
  z.textEnde = $('.antwort').hidden ? kante($('#veraltet')) : kante(unten ? $('.antwort') : regler);
  grund = (unten ? R.top - r.top : z.H - parseFloat(c.getPropertyValue('--ueber'))) - 32 - 1.125 * rem;
  const tage = z.B < 700 ? 6.34 : z.B < 1100 ? 6.4 : klemm(z.B / 206, 6.4, 8.6);      // links schaut immer ein Stück von gestern herein: Dort geht es weiter
  ueberhang = z.B * (z.B < 700 ? .035 : .06); ppq = z.B / tage / 96;
  landH = Math.max(40, Math.min(grund - z.textEnde - (z.H < 480 ? 4 : 14), z.B < 700 ? 420 : 620)); szene.classList.toggle('flachland', landH < 4.5 * rem);
  z.masse = [z.textEnde + 10, Math.max(z.textEnde + 50, grund - .16 * landH), grund, landH];      // der Horizont liegt auch bei wenig Platz unter der Schrift
  const rechts = (e, b) => e.getBoundingClientRect().right - r.left + b;
  z.schrift = [kante($('h1')) + 4, rechts($('#zeit'), 30), unten ? rechts($('.preis'), 30) : rechts(regler, 24)];
  platz(z); z.dpr = Math.min(devicePixelRatio || 1, schaerfe);
  linien.svg.setAttribute('viewBox', `0 0 ${z.B} ${z.H}`);
  setzVar(szene, { grund: `${Math.round(grund)}px` });
  const breite = `${Math.round(N * ppq + ueberhang)}px`; if (weite.style.width !== breite) { weite.style.width = breite; rolle.scrollLeft = amEnde ? 1e6 : mitteT * ppq - z.B / 2; }
  wortbreite.clear(); alteKamera = NaN; sk = null; if (laeuft) cancelAnimationFrame(laeuft); bild(performance.now());      // gleich zeichnen: Anordnung und Bild wechseln zusammen
}

// ---------------------------------------------------------------- Das Licht: wo es steht und wie es sich bewegt
const p = { a: 0, v: 0, l: 3 * Q };                                  // gezeichneter Beginn, Geschwindigkeit, gezeichnete Dauer
let flug = null, feder = null, geste = null, himmel = null, zeiger = null, zuletzt = 0, laeuft = 0, hatteArbeit = true, munter = 0, wehen = 1, druckt = false;
const wecke = () => { if (!laeuft) laeuft = requestAnimationFrame(bild); };
const guenstigkeit = f => { if (!f || !bestes || f.w == null) return .3; const t = teuerstesF?.w ?? f.w + 1, b = Math.min(bestes.w, f.w); return klemm(1 - (lv(f.w) - lv(b)) / Math.max(40, lv(t) - lv(b)), 0, 1); };
function leuchte(sofort) {                                           // das Licht zum gewählten Zeitfenster schicken, jederzeit unterbrechbar
  const f = gewaehlt(); feder = null;
  if (!f) { flug = null; return wecke(); }
  if (sofort || ruhig.matches || verdeckt) { flug = null; p.a = f.a; p.v = 0; p.l = dauer; if (!ruhig.matches || sofort) himmel = null; return wecke(); }
  const l = kamera() / ppq, r = l + z.B / ppq; if (f.a + dauer > l && f.a < r && (p.a > r || p.a + p.l < l)) { p.a = p.a > r ? r : l - p.l; p.v = 0; }      // ins Bild kommt es vom Rand, nicht erst von weit her
  if (Math.abs(f.a - p.a) < 32) { flug = null; feder = f.a; }        // kurze Wege ohne Anlauf: Die Pfeiltasten hängen am Finger
  else flug = { a: p.a, b: f.a, v: p.v, t: 0, d: klemm(.5 + .34 * Math.sqrt(Math.abs(f.a - p.a) / 96), .5, 1.3) };
  wecke();
}
function zeigeStelle(a, l = dauer) {                                 // die Landschaft so weit rollen, dass das Zeitfenster zu sehen ist: Ab jetzt ist am Ende alles im Bild, sonst kommt es in die Mitte
  const x = (a + l / 2) * ppq - kamera(), kommt = a >= frueh(); if (x > (kommt ? 8 : 40) && x < z.B - 30) return;
  rolle.scrollTo({ left: kommt ? 1e6 : (a + l / 2) * ppq - z.B / 2, behavior: ruhig.matches ? 'auto' : 'smooth' });
}
const waehle = (a, rollen = true) => {                               // Beginn setzen; liegt er auf der Empfehlung, gilt wieder sie
  a = klemm(Math.round(a), 0, N - dauer); frei = bestes && a === bestes.a ? -1 : a;
  schreibe(); leuchte(); if (rollen) zeigeStelle(a);
};
const zumBesten = () => { frei = -1; schreibe(); leuchte(); if (bestes) zeigeStelle(bestes.a); };

// Die Statusleiste des Telefons trägt die Farbe, die oben auf der Seite steht: den Himmel oder das Blatt. Safari nimmt sie von body und geht mit, die anderen nehmen theme-color, wenn der Himmel steht
const leisten = document.querySelectorAll('meta[name="theme-color"]'), safari = 'GestureEvent' in window; let bedeckt = false, leistenfarbe = '', gefaerbt = 0, schatten = 0, schattenT = 0, nachT = 0;      // schatten: 0 bis 1, so weit ist die Seite unter einem Blatt abgedunkelt
const leiste = () => {
  let c = bedeckt ? getComputedStyle(document.documentElement).backgroundColor : flach ? '#0a1433' : z.farben[0] && Farbe.hex(z.farben[0]); gefaerbt = performance.now();
  if (c && schatten) { const [r, g, b] = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g); c = `rgb(${[[r, 4], [g, 8], [b, 24]].map(([v, d]) => Math.round(v + (d - v) * .48 * schatten)).join(', ')})`; }
  if (c && c !== leistenfarbe) { leistenfarbe = document.body.style.backgroundColor = c; for (const m of leisten) m.content = c; }
};

const langsam = []; let vorher = 0, fest = false;
function bild(ts) {
  laeuft = 0; if (druckt || !z.B) return;
  const echt = Math.max(0, ts - zuletzt) / 1000, dt = klemm(echt || .016, .001, .05), s0 = kamera(), lief = hatteArbeit;
  // Wolken ziehen, solange jemand da ist; danach kommt der Wind zur Ruhe und mit ihm das Zeichnen
  wehen += ((ruhig.matches || ts - munter > 9000 ? 0 : 1) - wehen) * (1 - Math.exp(-dt * 1.2)); if (wehen < .02) wehen = 0;
  if (!hatteArbeit && !geste && !flug && feder == null && alteKamera === s0 && echt < .038) { if (sicht && wehen) wecke(); return; }      // im Stillstand ziehen nur Wolken: halbes Tempo genügt
  zuletzt = ts; hatteArbeit = false;
  if (geste?.x != null && geste.zog) ziehe(dt);
  else if (flug) {
    flug.t = Math.min(1, flug.t + Math.min(.1, echt || .016) / flug.d); const s = flug.t, c = flug.b - flug.a, v = flug.v * flug.d, q = s * s, w = q * s;
    p.a = flug.a + v * s + (10 * c - 6 * v) * w + (8 * v - 15 * c) * w * s + (6 * c - 3 * v) * w * q; p.v = (v + 3 * (10 * c - 6 * v) * q + 4 * (8 * v - 15 * c) * w + 5 * (6 * c - 3 * v) * q * q) / flug.d;
    if (s >= 1) { p.a = flug.b; p.v = 0; flug = null; } hatteArbeit = true;
  } else if (feder != null) {
    const w = 16, d = p.a - feder, c = p.v + w * d, e = Math.exp(-w * dt); p.a = feder + (d + c * dt) * e; p.v = (p.v - w * c * dt) * e;
    if (Math.abs(p.a - feder) < .04 && Math.abs(p.v) < .4) { p.a = feder; p.v = 0; feder = null; } hatteArbeit = true;
  }
  if (Math.abs(p.l - dauer) > .02) { p.l += (dauer - p.l) * (1 - Math.exp(-dt * 12)); hatteArbeit = true; } else p.l = dauer;
  const f = gewaehlt();
  // Himmel: folgt träge und umso träger, je schneller das Licht durch Tage und Nächte zieht; bei Flügen geradewegs zum Ziel. Er flackert nie, beim Rollen am Rand und bei reduzierter Bewegung wartet er ab
  if (!himmel || !geste?.zog || !geste.rand && !ruhig.matches) {
    const soll = lichtZu(f ? (flug ? flug.b : p.a) + dauer / 2 : jetztI());
    if (!himmel) himmel = soll;
    else if (ruhig.matches) { const el = himmel.el + (soll.el - himmel.el) * (1 - Math.exp(-dt / .2)), fertig = Math.abs(soll.el - el) < .05; himmel = { ...soll, el: fertig ? soll.el : el, ort: soll.el }; hatteArbeit ||= !fertig; }      // reduzierte Bewegung: Sonne und Mond stehen gleich richtig, die Farben blenden über
    else if (folge(himmel, soll, 1 - Math.exp(-dt / (flug ? .45 : geste ? .16 + Math.min(1.2, Math.abs(p.v) / 96 * .35) : .24)))) hatteArbeit = true;
  }
  z.zeit += dt * wehen;
  // Höhenmaß: Rollt ein Berg heran, wird rechtzeitig Platz; gestreckt wird erst, wenn die Landschaft steht
  const s = kamera(), soll2 = skalaFuer(s / ppq, (s + z.B) / ppq, zurueckgerollt()), rollt = fingerRollt || performance.now() - gerollt < 160;      // solange der Finger nach dem Rollen liegt, bleibt das Maß
  if (!sk) { alteKamera = NaN; sk = soll2; } else {
    let ziel = soll2; if (rollt) { const w = skalaFuer(s / ppq - 48, (s + z.B) / ppq + 48, true); ziel = { lo: Math.min(sk.lo, w.lo), hi: Math.max(sk.hi, w.hi) }; hatteArbeit = true; }
    const g = 1 - Math.exp(-dt * 9), d = Math.abs(ziel.lo - sk.lo) + Math.abs(ziel.hi - sk.hi);
    if (d > .6) { sk = { lo: Math.min(soll2.lo, sk.lo + (ziel.lo - sk.lo) * g), hi: Math.max(soll2.hi, sk.hi + (ziel.hi - sk.hi) * g) }; alteKamera = NaN; hatteArbeit = true; } else if (d) { sk = ziel; alteKamera = NaN; }
  }
  const neu = s !== alteKamera; if (neu) { gelaende(z, kurven.stunden, s, ppq, grund, landH, sk); alteKamera = s; }
  beleuchte(z, himmel, f ? (p.a + p.l / 2) * ppq - s : z.B / 2, z.textEnde + 18);
  const hell = f ? weich(.62, .98, guenstigkeit(f)) : 0;             // mittlere Preise leuchten nicht golden
  z.hell = z.hell == null ? hell : z.hell + (hell - z.hell) * (1 - Math.exp(-dt * 9)); if (Math.abs(hell - z.hell) > .004) hatteArbeit = true;
  z.licht = f ? [p.a * ppq - s, (p.a + p.l) * ppq - s, z.hell, 0] : [-999, -998, 0, 0]; z.lage[0] = jetztI() * ppq - s; z.lage[1] = N * ppq - s;
  if (male && !flach) male(z, neu);
  beschrifte(s, f); hatteArbeit ||= neu; if (!hatteArbeit || safari && ts - gefaerbt > 90) leiste();
  // zu langsame Geräte bekommen weniger Bildpunkte statt weniger Bilder
  if (hatteArbeit && lief && !fest) {                                // das erste Bild nach einer Pause zählt nicht
    langsam.push(Math.min(echt, .25));
    if (langsam.length > (echt > .15 ? 5 : 24)) {                    // hilft es nicht, bremst nicht die Grafik, sondern der Stromsparmodus mit 30 Bildern je Sekunde: wieder scharf
      const m = langsam.sort((a, b) => a - b)[langsam.length >> 1]; langsam.length = 0;
      if (vorher && m > vorher * .85) { schaerfe = 2; fest = true; } else if (m > .027 && schaerfe > 1) { vorher = m; schaerfe -= .5; } else vorher = 0;
      z.dpr = Math.min(devicePixelRatio || 1, schaerfe);
    }
  }
  if (sicht && !verdeckt && !document.hidden && (hatteArbeit || wehen)) wecke();
}

// ---------------------------------------------------------------- Beschriftung im Bild
const zurueckgerollt = () => !amEnde && kamera() < N * ppq + ueberhang - z.B - 12;
const tagMarken = Array.from({ length: 12 }, () => { const e = el('span', 'tagmarke'); $('#marken').append(e); return e; }), jetztE = $('#jetzt'), gipfel = $('#gipfel'), abE = $('#ab'), rueckE = $('#rueck');
const punkte = (f, x0, x1, dx = 3) => { let d = '', zu = true; for (let x = x0; ; x = Math.min(x1, x + dx)) { const y = f(x); if (isFinite(y)) { d += `${zu ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`; zu = false; } else zu = true; if (x >= x1) break; } return d; };
// Dunkle Schrift, wo es hell ist: am Taghimmel und im Dunst davor
const tinte = (e, x, y) => { const h = Farbe.hell(z.farben, z.masse, y), q = y > spalteY(z, x, 2) ? .55 * spalteY(z, x, 3) : 0; e.classList.toggle('dunkel', !flach && h + (z.farben[6][0] - h) * q > .6); };
const wortbreite = new Map(), breit = (e, text) => { let b = wortbreite.get(text); if (!b) { setzText(e, text); e.hidden = false; wortbreite.set(text, b = e.offsetWidth); } return b; };      // gemessen wird jedes Wort einmal
const nimm = (e, weg) => { if (e.hidden === weg) return; const hier = weg && e === document.activeElement; e.hidden = weg; if (hier) [$('#zurueck'), griff].find(x => x.offsetWidth).focus({ preventScroll: true }); };      // verschwindet ein Knopf unter der Tastatur, geht sie zum nächsten
function beschrifte(s, f) {
  // Ein Name gehört seinem Tag und läuft mit ihm; am Rand blendet er mit dem Platz aus. Passt einer nicht, stehen alle kurz da: „Mo“, im Rückblick „22.“
  const von = Math.max(0, T.findIndex(t => (t.start + t.n) * ppq > s)), bis = Math.min(T.length, von + 12), J = []; for (let j = von; j < bis && T[j].start * ppq - s < z.B; j++) J.push(j);
  const knapp = j => j === ih ? 'Heute' : j > ih ? T[j].lang.slice(0, 2) : datumKnapp(j), lang = J.every(j => breit(tagMarken[j % 12], kurz(j)) + 4 < T[j].n * ppq);
  for (const j of J) {
    const e = tagMarken[j % 12], a = T[j].start * ppq - s, b = (T[j].start + T[j].n) * ppq - s, x0 = Math.max(a, 0), x1 = Math.min(b, z.B), text = lang ? kurz(j) : knapp(j), w = breit(e, text);
    setzText(e, text); e.hidden = false;
    const luft = b - a - w - 2, platz = luft > 0 ? klemm((x1 - x0 - w - 2) / Math.min(12, luft), 0, 1) : +(x1 - x0 > b - a - 1);      // ist das Wort breiter als sein Tag, steht es nur über dem ganzen
    setzVar(e, { x: `${((x0 + x1 - w) / 2).toFixed(1)}px`, a: platz.toFixed(2), t: `${(a - (x0 + x1 - w) / 2).toFixed(1)}px`, ta: a > 2 ? 1 : 0 });
  }
  for (let k = J.length; k < 12; k++) tagMarken[(von + k) % 12].hidden = true;
  // „Jetzt“ ist der Punkt auf dem Grat; die gepunktete Linie trägt seine Höhe ins Licht: Das Stück nach unten ist die Ersparnis
  const y = v => grund - hoehe(v, sk) * landH, xj = jetztI() * ppq - s, yj = spalteY(z, xj), xl = z.licht[0] + (z.licht[1] - z.licht[0]) / 2, yl = spalteY(z, xl), alt = zurueckgerollt(), da = jetztW != null && xj > -20 && xj < z.B + 4;
  jetztE.hidden = !da || f && Math.abs(xl - xj) < 34;                // unter dem Griff sagt es schon die Antwort
  let hoch = false; if (da) {                                        // das Wort steht, wo der Grat nicht hindurchläuft: über dem Punkt, links oder rechts davon, darunter, im engen Tal über den Gipfeln
    const w = breit(jetztE.firstElementChild, 'Jetzt'), rand = t => klemm(t, 14 - xj, z.B - 14 - w - xj), grat = t => { const G = []; for (let x = t - 2; x < w + t + 4; x += 3) G.push(spalteY(z, xj + x) - yj); return G; };
    const ueber = -12 - z.zeile, [t, o] = [[rand(-w / 2), ueber], [rand(-w - 4), ueber], [rand(4), ueber], [rand(-w / 2), 11]].find(([t, o]) => grat(t).every(d => d < o || d > o + z.zeile - 1)) ?? [rand(-w / 2), Math.min(...grat(rand(-w / 2))) - z.zeile - 2];
    hoch = o < ueber; setzVar(jetztE, { x: `${xj.toFixed(1)}px`, y: `${yj.toFixed(1)}px`, t: `${t.toFixed(1)}px`, o: `${o.toFixed(1)}px` }); tinte(jetztE, xj, yj + o + z.zeile / 2);
  }
  const weg = da && f && f.a > frueh() && !alt && !geste?.liest && xl > xj + 34, tief = Math.abs(yl - yj) > 22;
  linien.pegel.setAttribute('d', weg ? `M${(xj + 9).toFixed(1)} ${yj.toFixed(1)}H${(tief ? xl : xl - 20).toFixed(1)}${tief ? `V${(yl + (yl > yj ? -20 : 20)).toFixed(1)}` : ''}` : '');
  linien.pegel.classList.toggle('dunkel', jetztE.classList.contains('dunkel'));
  // Gipfel: der höchste Preis im Bild
  let g = -1, gw = -Infinity; for (let h = Math.max(0, Math.ceil((s + 24) / ppq / Q)); h < Math.min(M, (s + z.B - 24) / ppq / Q - 1); h++) { const w = stundenwert(h); if (w > gw) { gw = w; g = h; } }
  const xg = (g + .5) * Q * ppq - s; let yg = g < 0 ? 0 : y(gw); if (g >= 0 && alt) for (let b = breit(gipfel, fmt(gw)) / 2 + 4, x = xg - b; x <= xg + b; x += 3) { const v = y(kurven.vortag((x + s) / ppq)); if (v < yg) yg = v; }      // über der Linie vom Vortag
  const frei = g >= 0 && y(gw) - yg < 24 && Math.abs(xg - xl) > 34 && (!da || Math.abs(xg - xj) > 44 || !hoch && yg < yj - 40) && yg - 28 > (xg < z.schrift[2] + 40 ? z.textEnde : 60); gipfel.hidden = g < 0; gipfel.classList.toggle('weg', !frei);
  if (g >= 0) { setzText(gipfel, fmt(gw)); setzVar(gipfel, { x: `${xg.toFixed(1)}px`, y: `${yg.toFixed(1)}px` }); tinte(gipfel, xg, yg - 16); }
  // Ab hier Vorhersage; im Rückblick die Vorhersage vom Vortag
  const xa = GRENZE * ppq - s, wa = breit(abE, abE.textContent); rueckE.hidden = !alt; if (alt) schreibeRueck(s); const rr = alt ? seite + rueckE.offsetWidth : 0;
  abE.x0 = Math.min(Math.max(xa, 14), z.B - wa - 24); abE.hidden = xa > z.B - 60 || xa < -z.B || wa > z.B - 38 || alt && abE.x0 + 10 < rr + 16; setzVar(abE, { x: `${abE.x0.toFixed(1)}px` });
  const dunst = Farbe.hex(z.farben[6]); if (dunst !== abE.farbe) { abE.farbe = dunst; setzVar(abE, { dunst }); }
  linien.vortag.classList.toggle('dunkel', !flach && z.farben[2][0] > .72); linien.vortag.setAttribute('d', alt ? punkte(x => y(kurven.vortag((x + s) / ppq)), Math.max(0, -s), Math.min(z.B, xj), 3) : '');
  const y0 = grund - (0 - sk.lo) / (sk.hi - sk.lo) * landH, null0 = sk.lo < 0 && y0 < grund - (alt ? 60 : 40); linien.nullw.setAttribute('d', null0 ? `M0 ${y0.toFixed(1)}H${z.B}` : '');      // über den Legenden
  $('#nullw').hidden = !null0; setzVar($('#nullw'), { y: `${y0.toFixed(1)}px` });
  nimm($('#heute'), !alt || xj < z.B - 10); sperre($('#vor'), !alt); sperre($('#zurueck'), s < 4);      // die Pfeile behalten ihren Platz: Der zweite Klick trifft denselben
  // Griff
  griff.classList.toggle('aus', !f || xl < -30 || xl > z.B + 30); abE.classList.toggle('weg', f && yl > grund - 35 && xl > abE.x0 - 8 && xl < abE.x0 + wa + 50); rueckE.classList.toggle('weg', f && alt && yl > grund - 62 && xl < rr + 24); setzVar(griff, { x: `${xl.toFixed(1)}px`, y: `${yl.toFixed(1)}px`, b: `${Math.max(48, z.licht[1] - z.licht[0] + 20).toFixed(1)}px` });
  if (flach) zeichneFlach(z, z.B, linien, -32);
  if (zeiger != null) lies(zeiger);
}
function zeichneFlach(z, B, L = linien, fuss = 4) {                  // dasselbe Bild als SVG: ohne WebGL und im Druck. fuss: So weit reicht das Licht unter den Grund
  const kamm = n => punkte(x => spalteY(z, x, n), 0, B, 4), [x0, x1, hell] = z.licht, zuruck = (() => { let d = ''; for (let x = B; x >= 0; x -= 4) d += `L${x} ${spalteY(z, x, 1).toFixed(1)}`; return d; })();
  L.land.setAttribute('d', `${kamm(0)}V${z.H}H0Z`); L.grat.setAttribute('d', kamm(0)); L.band.setAttribute('d', `${kamm(2)}${zuruck}Z`);
  L.licht.setAttribute('d', x1 > 0 && x0 < B ? `${punkte(x => spalteY(z, x), Math.max(0, x0), Math.min(B, x1), 2)}V${Math.max(z.masse[2] + fuss, spalteY(z, (x0 + x1) / 2) + 4).toFixed(1)}H${Math.max(0, x0).toFixed(1)}Z` : ''); L.licht.setAttribute('class', hell > .5 ? 'licht' : 'licht kuehl');      // golden nur, wenn günstig
}
function schreibeRueck(s) {                                          // wie weit die Vorhersage vom Vortag im sichtbaren Zeitraum im Schnitt danebenlag
  const a = Math.max(0, Math.round(s / ppq / Q)), b = Math.min(frueh() >> 2, Math.round((s + z.B) / ppq / Q)); let su = 0, n = 0;
  for (let h = a; h < b; h++) if (S.echt[h] != null && S.vorh[h] != null) { su += Math.abs(S.echt[h] - S.vorh[h]); n++; }
  setzText(rueckE.lastElementChild, n > 11 ? `mittlere Abweichung ${fmtD(su / n)} ${einh()}` : '');
}

// ---------------------------------------------------------------- Die Antwort
const ansage = (() => { let t = 0; return text => { const a = $('#ansage'); a.textContent = ''; requestAnimationFrame(() => { a.textContent = text; }); clearTimeout(t); t = setTimeout(() => { a.textContent = ''; }, 5000); }; })();
const abstandText = (w, zu) => { const d = rund(lv(w)) - rund(lv(zu)); return d ? `${zahl(Math.abs(d))} ${einh()} ${d < 0 ? 'weniger' : 'mehr'} als ` : ''; };
const setzPassend = (e, texte) => {                                  // die erste Fassung, die in eine Zeile passt
  const stand = `${texte[0]} ${innerWidth} ${getComputedStyle(e).fontSize}`; if (e.stand === stand) return; e.stand = stand;
  for (const x of texte) { setzText(e, x); if (e.offsetHeight < 1.6 * parseFloat(getComputedStyle(e).lineHeight)) break; }
};
function schreibe() {
  const f = gewaehlt(), aus = !f; $('.antwort').hidden = griff.hidden = $('#kurz').hidden = aus; $('#kalender').disabled = aus || f.a < frueh() || f.w == null;
  if (aus) return;
  const jetzt = f.a === frueh(), best = f === bestes, alt = f.a + dauer <= frueh(), tag = jetzt ? 'Jetzt' : tagAntwort(f.j), zeit = uhr(f.a, dauer);
  const bis = fristGilt && fristen.find(x => x.id === fristGilt).satz, laut = V.echt[f.a + dauer - 1] == null;      // mit Frist nennt die Zeile sie: Danach kann es günstiger werden. laut: Der Börsenpreis steht noch nicht fest
  $('#lage').classList.toggle('best', best); $('#heim').hidden = best || !bestes;
  setzPassend($('#lage-t'), !best ? [alt ? 'Rückblick' : 'Ausgewählt'] : !bis ? [laut ? 'Laut Vorhersage am günstigsten' : 'Strom ist am günstigsten']
    : laut ? [...bis.map(x => `Bis ${x} laut Vorhersage am günstigsten`), `Vorhersage: bis ${bis[1]} am günstigsten`, `Bis ${bis[1]} laut Vorhersage`] : bis.map(x => `Bis ${x} am günstigsten`));
  setzText($('#tag'), tag); setzText($('#zeit'), zeit);
  setzText($('#preis'), `${fmt(f.w)} ${einhLang()}`); setzText($('#art'), artName());
  let v = '';
  if (alt) { const a = []; for (let i = f.a; i < f.a + dauer; i++) if (V.vorh[i] != null) a.push(V.vorh[i]); if (a.length === dauer) v = `${fmt(a.reduce((x, y) => x + y, 0) / dauer)} ${einh()} vorhergesagt`; }
  else if (f.a < frueh()) v = 'Schon begonnen';
  else if (jetzt) { const g = best ? teuerFrist : bestes, d = g && abstandText(f.w, g.w); v = d ? `${d}${nah(g.j) ? tagName(g.j).toLowerCase() : tagName(g.j)} ${uhr(g.a, dauer)}` : ''; }
  else { const d = abstandText(f.w, jetztW); v = [jetztW == null ? '' : d ? `${d}jetzt` : 'so viel wie jetzt', inZeit(f.a)].filter(Boolean).join(' · '); }
  setzText($('#vorteil'), v);
  const ansage = `${tag} ${zeit} Uhr, ${fmt(f.w)} ${einhLang()}${v ? `, ${v}` : ''}`;
  griff.setAttribute('aria-valuemax', N - dauer); griff.setAttribute('aria-valuenow', f.a); griff.setAttribute('aria-valuetext', ansage);
  setzText($('#kurz-t'), `${tag} ${zeit} `); setzText($('#kurz-p'), `${fmt(f.w)} ${einh()}`);
  rahme(f);
}
const sageFenster = () => ansage(griff.getAttribute('aria-valuetext'));
function schreibeRegler() {
  setzText($('#dauer'), `${std()} ${winzig.matches ? 'Std.' : stunden(std())}`); sperre($('#kuerzer'), std() <= 1); sperre($('#laenger'), std() >= laengste());
  const F = $('#frist'), stand = fristen.map(f => f.id).join() + heute, f = fristen.find(x => x.id === fristGilt) ?? fristen.at(-1);
  if (F.stand !== stand) { F.stand = stand; F.replaceChildren(...fristen.map(x => new Option(x.texte[0], x.id))); }
  F.disabled = !f; if (!f) return;
  F.value = f.id; const t = $('#frist-t'), r = document.createRange();
  for (const x of f.texte) { setzText(t, x); r.selectNodeContents(t); if (r.getBoundingClientRect().width <= t.getBoundingClientRect().width + .4) break; }      // am Telefon „bis Do.“
}
function aendereDauer(l) {
  if (l < 1 || l > laengste()) return;
  wunsch = l; speicher.setz('dauer', String(l)); rechne(); alles(); leuchte(); if (gewaehlt()) zeigeStelle(gewaehlt().a); sageFenster();
}
$('#kuerzer').addEventListener('click', () => aendereDauer(std() - 1)); $('#laenger').addEventListener('click', () => aendereDauer(std() + 1));
$('#frist').addEventListener('change', e => { fristWahl = e.target.value; frei = -1; rechne(); fristWahl = fristGilt; speicher.setz('frist', fristWahl, 'sessionStorage'); alles(); leuchte(); if (bestes) zeigeStelle(bestes.a); sageFenster(); });
const fasse = () => { griff.classList.add('zeiger'); griff.focus({ preventScroll: true, focusVisible: false }); };      // ohne Ring: Den bekommt nur, wer mit der Tastatur kommt
$('#heim').addEventListener('click', e => { zumBesten(); if (e.detail) fasse(); else griff.focus({ preventScroll: true }); });
// Kalendereintrag als Datei. Beginnt die Zeit nachts, erinnert er um 20 Uhr am Abend davor, sonst 15 Minuten vorher
function kalender(f, guenstig) {
  const utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), von = D.start_ms + f.a * 9e5; let acht = f.a >> 2;
  while (acht > 0 && S.h[acht] !== 20) acht--;                       // gezählt in echten Stunden
  const h = S.h[f.a >> 2], abends = (f.a - acht * Q) * 15, zuSpaet = von - abends * 6e4 <= Date.now(), davor = h >= 7 && h < 22 || h >= 22 && zuSpaet ? 15 : zuSpaet ? 0 : abends, vorher = von - davor * 6e4 > Date.now() ? davor : 0;      // ist es für den Abend zu spät, weckt der Kalender niemanden; an Vergangenes erinnert er nie
  const text = `${guenstig ? 'Günstiger Strom' : 'Strom'}: ${fmt(f.w)} ${einhLang()} ${artName()}`.replace(',', '\\,');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//strompreisvorschau.de//DE', 'BEGIN:VEVENT', `UID:${utc(von)}-${dauer}@strompreisvorschau.de`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(von)}`, `DTEND:${utc(von + dauer * 9e5)}`, `SUMMARY:${text}`, 'TRANSP:TRANSPARENT',
    ...(vorher ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${vorher}M`, `DESCRIPTION:${text}`, 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const l = el('a'); l.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); l.download = 'guenstiger-strom.ics'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 6e4);
}
$('#kalender').addEventListener('click', () => { const f = gewaehlt(); if (f) kalender(f, f === bestes); });

// ---------------------------------------------------------------- Farbe eines Preises: je günstiger, desto goldener, je teurer, desto blauer
let skala = { lo: 0, mi: 1, hi: 2 };
const ton = v => { const { lo, mi, hi } = skala, w = lv(v); return w < mi ? -(klemm((mi - w) / Math.max(30, mi - lo), 0, 1) ** 1.35) : klemm((w - mi) / Math.max(60, hi - mi), 0, 1); };
const toene = (e, v, vor = v, nach = v) => { const t = ton(v); for (const [n, x] of [['a', (ton(vor) + t) / 2], ['m', t], ['z', (ton(nach) + t) / 2]]) setzVar(e, { [`g${n}`]: Math.max(0, -x).toFixed(3), [`t${n}`]: Math.max(0, x).toFixed(3) }); e.classList.toggle('gold', t < -.7); };      // ab hier ist im Dunkeln schwarze Schrift besser lesbar als weiße
function stelleSkala() { const w = []; for (let h = Math.max(0, frueh() >> 2); h < M; h++) if (stundenwert(h) != null) w.push(lv(stundenwert(h))); w.sort((a, b) => a - b); if (w.length) skala = { lo: w[0], mi: w[w.length >> 1], hi: w.at(-1) }; }

// ---------------------------------------------------------------- Tage: je Tag die günstigste Zeit, alle auf demselben Maßstab
const tageL = $('#tage'); let tageStand = '', tageK = [];
function tage() {
  const J = T.map((t, j) => j).filter(j => j >= ih && ih >= 0 && guenstig[j]);
  setzText($('#u-tage'), `${guenstigste(std())} je Tag`); $('#tage-teil').hidden = !J.length;
  if (tageStand !== J.join() + heute) {
    tageStand = J.join() + heute;
    tageK = J.map(j => {
      const li = el('li'), b = el('button', 'tag'), k = { j, li, b, zeit: el('span', 'tagzeit'), preis: el('span', 'tagpreis'), bild: sv('svg', { viewBox: '0 0 132 44', class: 'kamm', preserveAspectRatio: 'none', 'aria-hidden': 'true' }) };
      k.gut = el('span', 'unsichtbar', ', am günstigsten');
      b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.append(el('span', 'tagname', tagName(j)), ' ', el('span', 'tagdatum', datumKurz(j)), ' ', k.bild, k.zeit, ' ', k.preis, k.gut, zeichen('weiter')); b.addEventListener('click', () => oeffneTag(j, b));
      if (T[j].start === GRENZE) { li.className = 'ab-hier'; li.append(el('span', 'trenner', 'Vorhersage')); } li.append(b); return k;
    });
    tageL.replaceChildren(...tageK.map(k => k.li));
  }
  let lo = Infinity, hi = -Infinity; for (let h = T[J[0]]?.start / Q; h < M; h++) if (stundenwert(h) != null) { const w = lv(stundenwert(h)); lo = Math.min(lo, w); hi = Math.max(hi, w, S.echt[h] == null ? lv(S.q90[h]) : w); } const d = Math.max(60, hi - lo), x = { lo: lo - d * .2, hi: lo + d * 1.02 };      // der Bereich passt ganz hinein
  const gold = Math.min(...tageK.map(k => rund(lv(guenstig[k.j].w))));      // golden ist der günstigste Tag, auch wenn eine Frist ihn ausschließt
  for (const k of tageK) {
    const f = guenstig[k.j], t = T[k.j], best = rund(lv(f.w)) === gold, px = i => (i - t.start) / t.n * 132, yy = i => 44 - hoehe(kurven.stunden.land(i), x) * 44, linie = (a, b) => punkte(q => yy(t.start + q / 132 * t.n), px(a), px(b), 2), ende = Math.min(f.a + dauer, t.start + t.n);
    const rand = n => i => 44 - hoehe(kurven.stunden[n](i), x) * 44, dunst = t.fest ? '' : `${punkte(q => rand('oben')(t.start + q / 132 * t.n), 0, 132, 3)}${punkte(q => rand('unten')(t.start + (132 - q) / 132 * t.n), 0, 132, 3).replace(/[ML]([\d.]+)/g, (_, q) => `L${(132 - q).toFixed(1)}`)}Z`;
    k.bild.replaceChildren(sv('path', { class: 'flaeche', d: `${linie(t.start, t.start + t.n)}V44H0Z` }), sv('path', { class: 'dunst', d: dunst }), sv('path', { class: 'schacht', d: `${linie(f.a, ende)}V44H${px(f.a).toFixed(1)}Z` }), sv('path', { class: 'licht', d: linie(f.a, ende) }));
    setzText(k.zeit, uhr(f.a, dauer)); setzText(k.preis, `${fmt(f.w)} ${einh()}`); k.li.classList.toggle('best', best); k.gut.hidden = !best;
  }
}

// ---------------------------------------------------------------- Alle Stunden ab heute. Am Telefon stehen die Tage nebeneinander, sonst untereinander
const tafel = $('#stunden'); let tafelStand = '', zellen = new Map();
function stundentafel() {
  const J = T.map((t, j) => j).filter(j => j >= ih && ih >= 0), hoch = hochkant.matches; $('#stunden-teil').hidden = !J.length; document.querySelectorAll('[data-einheit]').forEach(e => setzText(e, e.dataset.einheit === 'lang' ? einhLang() : einh()));
  // Am Tag der Umstellung auf Winterzeit gibt es die Stunde 2 zweimal, an dem auf Sommerzeit gar nicht
  const uhren = J.some(j => T[j].n > 24 * Q) ? [0, 1, 2, 2, ...Array.from({ length: 21 }, (_, i) => i + 3)] : Array.from({ length: 24 }, (_, i) => i);
  if (tafelStand !== J.join() + hoch + heute) {
    tafelStand = J.join() + hoch + heute; zellen = new Map();
    const t = el('table', hoch ? 'hoch' : 'quer'), feld = {}, tag = j => { const th = el('th'), b = el('button', '', kurz(j)); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.j = j; b.addEventListener('click', () => oeffneTag(j, b)); th.scope = hoch ? 'col' : 'row'; th.append(b); return th; };
    const stunde = u => { const th = el('th', '', u); th.scope = hoch ? 'row' : 'col'; return th; };
    for (const j of J) { let h = T[j].start / Q; const ende = (T[j].start + T[j].n) / Q; uhren.forEach((u, k) => { const td = el('td'); if (h < ende && S.h[h] === u) { td.dataset.h = h; zellen.set(h++, td); } feld[`${j}/${k}`] = td; }); }
    const reihe = (...z) => { const tr = el('tr'); tr.append(...z); return tr; }, kopf = el('thead'), rumpf = el('tbody'), titel = el('caption', 'unsichtbar'); t.append(titel, kopf, rumpf); t.titel = titel;
    if (hoch) { kopf.append(reihe(el('td'), ...J.map(tag))); uhren.forEach((u, k) => rumpf.append(reihe(stunde(u), ...J.map(j => feld[`${j}/${k}`])))); }
    else { kopf.append(reihe(el('td'), ...uhren.map(stunde))); J.forEach(j => rumpf.append(reihe(tag(j), ...uhren.map((u, k) => feld[`${j}/${k}`])))); }
    tafel.replaceChildren(t);
  }
  setzText(tafel.firstChild.querySelector('caption'), `${artName()} je Stunde in ${einhLang()}`);
  const koepfe = [...tafel.querySelectorAll('th button')]; for (const b of koepfe) setzText(b, kurz(b.j)); if (koepfe.some(b => b.scrollWidth > b.clientWidth)) for (const b of koepfe) setzText(b, T[b.j].lang.slice(0, 2));      // bei großer Schrift nur „Mo“
  const jetzt = frueh() >> 2;
  zellen.forEach((td, h) => {
    const v = stundenwert(h), t = T[tagVon[h * Q]], alt = h < jetzt; td.className = alt ? 'vorbei' : [h === jetzt || h === t.start / Q ? 'anfang' : '', h === (t.start + t.n) / Q - 1 ? 'schluss' : ''].join(' ').trim(); td.firstChild?.nodeType === 3 ? (td.firstChild.data = fmt(v)) : td.prepend(fmt(v));
    if (!alt && v != null) toene(td, v, h > Math.max(jetzt, t.start / Q) ? stundenwert(h - 1) : v, h < (t.start + t.n) / Q - 1 ? stundenwert(h + 1) : v);
  });
  const f = gewaehlt(); if (f) rahme(f);
}
function rahme(f) {                                                  // Rahmen um die Stunden des gewählten Zeitfensters; über Mitternacht in zwei Teilen. Die Viertelstunde steht in der Antwort, eine Linie durch die Zahl sähe durchgestrichen aus
  tafel.querySelectorAll('.rahmen').forEach(e => { e.parentNode.classList.remove('mit-rahmen'); e.remove(); });
  const von = f.a >> 2, bis = Math.ceil((f.a + dauer) / Q), gold = ton(f.w) < -.6;
  for (let h = von; h < bis;) {
    const t = T[tagVon[h * Q]], e = Math.min(bis, (t.start + t.n) / Q), td = zellen.get(h);
    if (td) { const r = el('i', `rahmen${h > von ? ' folge' : ''}${e < bis ? ' weiter' : ''}${gold ? ' auf-gold' : ''}`), z = zellen.get(e - 1); setzVar(r, { n: 1 + z.cellIndex - td.cellIndex + z.parentNode.rowIndex - td.parentNode.rowIndex }); td.append(r); td.classList.add('mit-rahmen'); }      // Felder, nicht Stunden: In der Woche der Zeitumstellung bleibt eines frei
    h = e;
  }
}
tafel.addEventListener('click', e => { const td = e.target.closest('td[data-h]'); if (!td || +td.dataset.h < frueh() >> 2) return; const a = klemm(Math.max(td.dataset.h * Q, frueh()), 0, N - dauer); if (gewaehlt()?.a === a && frei >= 0) zumBesten(); else waehle(a); sageFenster(); });

// ---------------------------------------------------------------- Negative Preise ab jetzt: feststehend oder ab der Wahrscheinlichkeit NEGATIV_AB aus webseite.py
function negativ() {
  const fest = [], offen = []; let hoch = 0;
  T.forEach((t, j) => {
    const bl = [];
    for (let h = Math.max(t.start, frueh()) >> 2, ende = (t.start + t.n) / Q, a = -1; h <= ende; h++) {
      const ja = h < ende && (S.echt[h] != null ? roh.S.echt[h] < 0 : S.neg[h] >= D.negativ_ab);
      if (ja) { if (a < 0) a = h; if (S.echt[h] == null) hoch = Math.max(hoch, S.neg[h]); } else if (a >= 0) { bl.push(`${stundeText(a * Q, (h - a) * Q)} Uhr`); a = -1; }
    }
    if (bl.length) (t.fest ? fest : offen).push(`${kurz(j)} ${bl.join(', ')}`);
  });
  $('#negativ').hidden = !fest.length && !offen.length; setzText($('#negativ-t'), [...fest, ...offen].join(', ') + (offen.length ? ` (Wahrscheinlichkeit bis ${Math.round(hoch * 100)}\u00a0%)` : ''));
}

// ---------------------------------------------------------------- Blätter: öffnen, schließen, am Telefon nach unten wegziehen
const dTag = $('#d-tag'), dPreis = $('#d-preis');
addEventListener('pointerdown', () => document.documentElement.classList.add('tippt'), true); addEventListener('keydown', () => document.documentElement.classList.remove('tippt'), true);      // Fokusringe nur für die Tastatur
document.body.append(el('div', 'schleier'));
const blendeLeiste = () => {                                         // Bild für Bild: Den Übergang aus CSS bekommt Safari an seiner Leiste nicht mit
  const a = schatten, e = +document.documentElement.classList.contains('zu'), t0 = performance.now(); cancelAnimationFrame(schattenT);
  const schritt = () => { const t = ruhig.matches ? 1 : weich(0, 400, performance.now() - t0); schatten = a + (e - a) * t; leiste(); if (t < 1) schattenT = requestAnimationFrame(schritt); }; schritt();
  clearTimeout(nachT); nachT = setTimeout(() => { schatten = e ? .96 : .04; leiste(); requestAnimationFrame(() => { schatten = e; leiste(); }); }, 800);      // die letzte Farbe verschluckt Safari: nach der Bewegung noch einmal
};
function zeigeBlatt(d) {
  d.style.removeProperty('--zug');
  if (!d.open) {                                                     // Was klebt, steht unter dem Blatt an derselben Stelle fest: An Klebendem am oberen Rand merkte sich Safari sonst die Farbe der Statusleiste für immer
    const K = [szene, $('.kopf'), $('.kurz')].filter(Boolean), lage = K.map(e => e.getBoundingClientRect().top); for (const e of K) e.style.removeProperty('--steht');
    document.documentElement.classList.add('zu'); K.forEach((e, i) => setzVar(e, { steht: `${(lage[i] - e.getBoundingClientRect().top).toFixed(1)}px` })); d.showModal(); blendeLeiste();
  }
  d.querySelector('.inhalt').scrollTop = 0;                          // geschlossen nähme das Blatt keine Rolllage an
}
for (const d of [dTag, dPreis]) {
  let drauf = false, y0 = null, ya = 0, vy = 0, yl = 0, tl = 0;              // drauf: Der Druck begann neben dem Blatt. Wer Text markiert und daneben loslässt, schließt nichts
  d.addEventListener('close', () => { document.documentElement.classList.remove('zu'); blendeLeiste(); wecke(); });
  d.addEventListener('pointerdown', e => { drauf = e.target === d; });
  d.addEventListener('click', e => { if (drauf && e.target === d || e.target.closest('[data-zu]')) d.close(); });
  // Gefasst wird es, wo es gerade ist, auch im Zurückfedern
  const fass = e => { const lage = new DOMMatrix(getComputedStyle(d).transform).m42; y0 = e.y - lage; ya = yl = e.y; tl = e.t; vy = 0; setzVar(d, { zug: `${lage}px` }); d.classList.add('zieht'); }, zieh = e => { vy = (e.y - yl) / Math.max(1, e.t - tl); yl = e.y; tl = e.t; const y = e.y - y0; setzVar(d, { zug: `${y > 0 ? y : y / 6}px` }); };
  const lass = t => { if (y0 == null) return; const weit = yl - ya; y0 = null; d.classList.remove('zieht'); if (weit > 140 || vy > .6 && t - tl < 80) d.close(); else setzVar(d, { zug: '0px' }); };      // wer anhält, hat es sich überlegt
  for (const g of d.querySelectorAll('.lasche, .blattkopf')) {
    const p = e => ({ y: e.clientY, t: e.timeStamp });
    g.addEventListener('pointerdown', e => { if (!schmal.matches || e.target.closest('button')) return; fass(p(e)); g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => { if (y0 != null) zieh(p(e)); }); for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, e => lass(e.timeStamp));
  }
  // Steht der Inhalt ganz oben, zieht man das Blatt auch an ihm weg
  const inhalt = d.querySelector('.inhalt'); let b = null; inhalt.addEventListener('scroll', () => d.classList.toggle('gerollt', inhalt.scrollTop > 2), { passive: true });
  inhalt.addEventListener('touchstart', e => { const t = e.touches[0]; b = schmal.matches && e.touches.length === 1 && inhalt.scrollTop <= 0 && !e.target.closest('.t-bild, input, select') ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  inhalt.addEventListener('touchmove', e => {
    if (!b) return; const t = e.touches[0], dy = t.clientY - b.y; if (!b.zieht && (dy <= 0 || dy <= Math.abs(t.clientX - b.x))) { b = null; return; }
    e.preventDefault(); if (!b.zieht) { b.zieht = true; fass({ y: b.y, t: e.timeStamp }); } zieh({ y: t.clientY, t: e.timeStamp });
  }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) inhalt.addEventListener(n, e => { if (b?.zieht) lass(e.timeStamp); b = null; });
}

// ---------------------------------------------------------------- Ein Tag: dieselbe Landschaft aus der Nähe, in Viertelstunden
let offen = -1, ausloeser = null;
// Über der Zeitachse läuft der Himmel mit: Nacht, Morgen, Tag, Abend, so wie die Sonne an diesem Tag steht
const nah1 = (() => {
  const huelle = el('div', 't-leinwand'), lw = el('canvas'), y = leerBild(true), L = { svg: sv('svg', { class: 'linien' }) }; let mal, ersatz = false, f = null, t = null, lauf = 0, ms = null; huelle.setAttribute('aria-hidden', 'true'); huelle.append(lw, L.svg);
  for (const n of ['land', 'band', 'licht', 'grat']) L.svg.append(L[n] = sv('path'));
  for (const [n, k] of [['land', 'f-land'], ['band', 'f-band'], ['grat', 'f-grat']]) L[n].setAttribute('class', k);
  const masse = () => {
    y.B = huelle.clientWidth; y.H = huelle.clientHeight; if (!y.B) return false; y.dpr = Math.min(devicePixelRatio || 1, 2); platz(y); const g = y.H + 4, hoch = y.H * .9, pq = y.B / t.n, C = y.spalten, n = y.n; ms = skalaFuer(t.start, t.start + t.n, false);
    gelaende(y, kurven.viertel, t.start * pq, pq, g, hoch, ms); y.masse = [y.H * .2, g - .2 * hoch, 1e4, hoch]; y.licht = f ? [(f.a - t.start) * pq, (Math.min(f.a + dauer, t.start + t.n) - t.start) * pq, guenstigkeit(f), 0] : [-99, -98, 0, 0]; y.lage = [(jetztI() - t.start) * pq, 1e5, 0, .2]; y.sonne = [y.B / 2, 0, 0, 30]; y.mond = [y.B / 2, 0, 0, 0];
    for (let x = 0; x < n; x++) {
      const e = klemm(Gestirn(D.start_ms + (t.start + (x - RAND) / pq) * 9e5).sonne.hoehe, -20, 40), P = Farbe.palette(e, dunkel.matches); if (x === n >> 1) y.farben = P;
      for (let k = 0; k < 7; k++) { const o = (n * (2 + k) + x) * 4; C[o] = P[k][0]; C[o + 1] = P[k][1]; C[o + 2] = P[k][2]; C[o + 3] = k ? e : weich(-4, -13, e) * .8; }
    }
    return true;
  };
  const bild = () => { lauf = 0; if (!t || !masse()) return; mal ??= Landschaft(lw, () => { ersatz = true; an(); }, () => { ersatz = false; an(); }) || (ersatz = true); huelle.classList.toggle('flach', ersatz); if (ersatz) { L.svg.setAttribute('viewBox', `0 0 ${y.B} ${y.H}`); zeichneFlach(y, y.B, L); } else mal(y, true); };
  const an = () => { if (!lauf) lauf = requestAnimationFrame(bild); };
  new ResizeObserver(() => { if (t) an(); }).observe(huelle); dunkel.addEventListener('change', an);
  return { huelle, zeige(tag, fenster) { t = tag; f = fenster; an(); }, hoehe: i => ms ? 1 + 4 / y.H - hoehe(kurven.viertel.land(i), ms) * .9 : 0 };
})();
const bereich = (a, b) => `80-%-Bereich ${spanne(fmt(a), fmt(b))}`;
// Einflüsse: vom Durchschnitt der letzten vier Wochen Schritt für Schritt zur Vorhersage, in gerundeten Anzeigewerten; „Übriges“ nimmt Rundungsreste auf
function einfluesse(t) {
  let e = t.basis, c = rund(lv(e)); const teile = t.gruende.map(([ic, name, w, text], i) => { e = i === t.gruende.length - 1 ? t.vorh : Math.round((e + w) * 100) / 100; const b = rund(lv(e)), a = c; c = b; return { ic, name, text, a, b }; });
  return { von: rund(lv(t.basis)), teile, zu: c, bereich: t.bereich.map(lv) };
}
function warum(t, j) {
  const x = einfluesse(t), w = [x.von, x.zu, ...x.bereich, ...x.teile.map(q => q.b)], lo = Math.min(...w), hi = Math.max(...w), X = v => ((v - lo) / (hi - lo || 1)).toFixed(4), d = x.zu - x.von, s = el('section', 'warum'), ol = el('ol', 'treppe');
  s.append(el('h3', '', d ? `${zahl(Math.abs(d))} ${einh()} ${d > 0 ? 'mehr' : 'weniger'} als im Durchschnitt der letzten 4 Wochen` : 'So viel wie im Durchschnitt der letzten 4 Wochen'));
  const reihe = (klasse, ic, name, text, v, a, b, weiter) => { const li = el('li', klasse), n = el('span', 'w-name', name), g = el('span', 'w-gleis'); g.setAttribute('aria-hidden', 'true'); n.append(el('small', '', text)); g.append(el('i')); setzVar(g, { a: X(Math.min(a, b)), b: X(Math.max(a, b)), e: X(weiter) }); li.append(ic ? zeichen(ic) : el('span'), n, g, el('b', '', v)); ol.append(li); };
  reihe('anfang', '', 'Letzte 4 Wochen', 'Durchschnitt', zahl(x.von), x.von, x.von, x.von);
  for (const q of x.teile) reihe(q.b < q.a ? 'minus' : q.b > q.a ? 'plus' : 'gleich', q.ic, q.name, q.text, mitVz(q.b - q.a), q.a, q.b, q.b);
  reihe('ende', '', tagName(j), `80-%-Bereich ${spanne(...x.bereich.map(zahl))}`, zahl(x.zu), ...x.bereich, x.zu);
  s.append(ol); return s;
}
function viertelTafel(t) {
  // Fehlt die Verteilung auf Viertelstunden, stünde jede Vorhersage viermal da: dann eine Spalte je Stunde
  const je = !t.fest && Array.from({ length: t.n }, (_, k) => V.vorh[t.start + k]).every((v, k, A) => v === A[k - k % Q]) ? 1 : Q, sp = [0, 1, 2, 3].slice(0, je);
  const f = guenstig[offen], gut = i => f && i + Q / je > f.a && i < f.a + dauer, mitV = !t.fest || t.vorh != null, s = el('section'), tab = el('table', `viertel${je === 1 ? ' einzeln' : ''}`), kopf = el('thead'), rumpf = el('tbody'), zeile = (z, art) => { const tr = el('tr'); tr.append(...z.map(([x, k], i) => { const c = el(art === 'th' || !i ? 'th' : 'td', k, x); if (art === 'th') c.scope = 'col'; else if (!i) c.scope = 'row'; return c; })); return tr; };
  kopf.append(zeile([['Uhr'], ...(je === 1 ? [['Preis']] : [[':00'], [':15'], [':30'], [':45']]), ...(mitV ? [[t.fest ? 'Vorhersage' : '80-%-Bereich', 'b']] : []), ['Wind', 'gw'], ['Sonne', 'gw']], 'th'));
  for (let i = t.start; i < t.start + t.n; i += Q) {
    const h = i >> 2, tr = zeile([[S.h[h]], ...sp.map(q => [fmt(wert(i + q)), `q${i + q < frueh() && !vorbei(offen) ? ' vorbei' : ''}${gut(i + q) ? ' gut' : ''}`]), ...(mitV ? [[t.fest ? fmt(S.vorh[h]) : spanne(fmt(S.q10[h]), fmt(S.q90[h])), 'b']] : []), [gw(S.wind[h]), 'gw'], [gw(S.sonne[h]), 'gw']], 'td');
    sp.forEach(q => { const c = tr.cells[q + 1]; if (wert(i + q) != null && !c.classList.contains('vorbei')) toene(c, wert(i + q)); }); rumpf.append(tr);
  }
  const titel = el('caption', 'unsichtbar', `${t.lang}, ${t.fest ? artName() : 'Vorhersage'} in ${einhLang()}, Wind- und Solarstrom in Gigawatt`); tab.append(titel, kopf, rumpf);
  const u = el('div', 'ueber'), p = el('p', 'leise', einhLang()); p.append(el('span', 'gw', ', Wind und Sonne in GW')); u.append(el('h3', '', je === 1 ? 'Alle Stunden' : 'Alle Viertelstunden'), p); if (je === 1) s.className = 'einzeln'; s.append(u, tab); return s;
}
function zeigeTag() {
  const j = offen, t = T[j], f = guenstig[j], g = teuer[j], teile = [], alt = vorbei(j), titel = guenstigste(std()) + (j !== ih || !f || frueh() <= t.start ? '' : f.a + dauer > t.start + t.n ? ' ab jetzt' : ' bis 24 Uhr'), [wt, dat] = t.lang.split(', ');
  setzText($('#t-name'), `${j === ih || j === ih + 1 ? tagName(j) : winzig.matches ? wt.slice(0, 2) : wt}, ${dat}`); sperre($('#t-vor'), j <= 0); sperre($('#t-nach'), j >= T.length - 1);
  const zeile = el('div', 't-zeile'), zl = el('p'), zr = el('p'), fig = el('div', 't-bild'), strich = el('i', 't-strich'), achse = el('div', 't-achse'); zeile.append(zl, zr); fig.append(nah1.huelle, strich);
  const uhren = S.h.slice(t.start / Q, (t.start + t.n) / Q); for (const u of [0, 6, 12, 18, 24]) { const s = el('span', '', u); setzVar(s, { x: u === 24 ? 1 : uhren.indexOf(u) / uhren.length }); achse.append(s); }      // an den Tagen der Zeitumstellung liegen sie nicht gleichmäßig
  const paar = (e, k, w) => e.replaceChildren(el('small', '', k), el('b', '', w)); let i = null;
  const ruhe = () => { i = null; strich.hidden = true; paar(zl, titel, f ? uhr(f.a, dauer) : '–'); paar(zr, artName(), f ? `${fmt(f.w)} ${einh()}` : '–'); fig.setAttribute('aria-valuetext', f ? `${titel} ${uhr(f.a, dauer)} Uhr, ${fmt(f.w)} ${einhLang()}` : ''); };
  const zeige = k => {
    k = klemm(k, 0, t.n - 1); i = t.start + k; const h = i >> 2, fest = S.echt[h] != null, v = wert(i), dazu = fest ? V.vorh[i] != null && alt ? `Vorhersage ${fmt(V.vorh[i])}` : artName() : bereich(S.q10[h] + V.vorh[i] - S.vorh[h], S.q90[h] + V.vorh[i] - S.vorh[h]);
    strich.hidden = false; setzVar(strich, { x: (k + .5) / t.n, y: nah1.hoehe(i + .5) }); paar(zl, fest ? 'Steht fest' : 'Vorhersage', uhr(i, 1)); paar(zr, dazu, `${fmt(v)} ${einh()}`); fig.setAttribute('aria-valuenow', k); fig.setAttribute('aria-valuetext', `${uhr(i, 1)} Uhr, ${fmt(v)} ${einhLang()}, ${dazu}`);
  };
  const nach = e => { const r = fig.getBoundingClientRect(); zeige(Math.floor((e.clientX - r.left) / r.width * t.n)); };
  let x0 = 0, liest = false, warteT = 0; const los = e => { clearTimeout(warteT); const tipp = e.type === 'pointerup' && !liest; liest = false; if (tipp) nach(e); else ruhe(); };      // Der Finger liest ab, wenn er waagerecht zieht oder ruht: Beim Rollen flackern die Zahlen nicht. Angetippt bleibt der Wert stehen
  Object.assign(fig, { tabIndex: 0, onpointerdown: e => { fig.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') return nach(e); x0 = e.clientX; clearTimeout(warteT); warteT = setTimeout(() => { liest = true; nach(e); }, 180); }, onpointermove: e => { if (e.pointerType === 'mouse') return nach(e); if (e.buttons && (liest || Math.abs(e.clientX - x0) > 4)) { clearTimeout(warteT); liest = true; nach(e); } }, onpointerleave: e => { if (e.pointerType === 'mouse') ruhe(); }, onpointerup: e => { if (e.pointerType !== 'mouse') los(e); }, onpointercancel: los, onblur: ruhe,
    onkeydown: e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: Q, PageDown: -Q, Home: -t.n, End: t.n }[e.key]; if (d) { e.preventDefault(); zeige(i == null && Math.abs(d) < t.n ? (f ? f.a - t.start : 0) : (i ?? t.start) - t.start + d); } } });
  for (const [n, v] of Object.entries({ role: 'slider', 'aria-label': 'Viertelstunde ablesen', 'aria-valuemin': 0, 'aria-valuemax': t.n - 1, 'aria-valuenow': f ? f.a - t.start : 0 })) fig.setAttribute(n, v);
  ruhe(); teile.push(zeile, fig, achse);
  if (f && f.a >= frueh()) { const k = el('button', 'knopf'); k.type = 'button'; k.append(zeichen('kalender'), el('span', '', `${uhr(f.a, dauer)} in den Kalender`)); k.addEventListener('click', () => kalender(f, true)); teile.push(k); }
  const dl = el('dl', 'angaben'), angabe = (n, v, text) => { const d = el('div'); d.append(el('dt', '', n), el('dd', '', v)); if (text) d.append(el('dd', 'leise', text)); dl.append(d); };
  angabe('Tagesdurchschnitt', `${fmt(schnitt(t))} ${einh()}`, t.fest ? '' : bereich(...t.bereich));
  if (g) angabe(teuerste(std()), `${fmt(g.w)} ${einh()}`, uhr(g.a, dauer));
  if (t.fest && t.vorh != null) { angabe('Vorhergesagt', `${fmt(t.vorh)} ${einh()}`, t.quelle_text.replace(/^Vorhersage /, '')); angabe('Mittlere Abweichung', `${fmtD(t.fehler)} ${einh()}`, 'je Stunde'); }
  if (!t.fest && t.neg >= D.negativ_ab * 100) angabe('Negativer Börsenpreis', `bis ${Math.round(t.neg)}\u00a0%`, 'Wahrscheinlichkeit');
  teile.push(dl); if (t.gruende) teile.push(warum(t, j)); teile.push(viertelTafel(t));
  $('#t-inhalt').replaceChildren(...teile); nah1.zeige(t, f);
}
function oeffneTag(j, von) {
  const war = dTag.open; offen = j; if (von) ausloeser = von; zeigeTag(); zeigeBlatt(dTag);
  const adresse = `#${T[j].datum}`; if (location.hash !== adresse) { if (war || location.hash) history.replaceState(history.state, '', adresse); else history.pushState({ blatt: true }, '', adresse); }
}
dTag.addEventListener('close', () => { offen = -1; if (location.hash) { if (history.state?.blatt) history.back(); else history.replaceState(null, '', location.pathname + location.search); } ausloeser?.isConnected && ausloeser.focus({ preventScroll: true }); });
for (const [n, d] of [['#t-vor', -1], ['#t-nach', 1]]) $(n).addEventListener('click', () => { if (T[offen + d]) oeffneTag(offen + d); });
const ausAdresse = () => { const j = T.findIndex(t => `#${t.datum}` === location.hash); if (j >= 0) { if (j !== offen) oeffneTag(j); } else if (dTag.open) dTag.close(); };
addEventListener('popstate', ausAdresse); addEventListener('hashchange', ausAdresse);

// ---------------------------------------------------------------- Mein Preis
const eingabe = $('#aufschlag'), meldeAufschlag = text => { eingabe.setAttribute('aria-invalid', String(!!text)); setzText($('#aufschlag-fehler'), text); };
const zeigeAufschlag = () => { eingabe.value = aufschlag.toFixed(1).replace('.', ','); $('#vorgabe').hidden = eigen; meldeAufschlag(''); };
function meinPreis() {                                               // der Preis des gewählten Zeitfensters als Rechnung, immer in ct/kWh: Börsenpreis mit Mehrwertsteuer, darauf der feste Teil. Mit zeitabhängigen Netzentgelten tragen sie den Rest vom Runden
  document.querySelectorAll('input[name=art]').forEach(e => { e.checked = (e.value === 'end') === end; }); document.querySelectorAll('input[name=einheit]').forEach(e => { e.checked = (e.value === 'eur') === eur; });
  $('#rechnung').hidden = $('#netz').hidden = !end; $('#nur-boerse').hidden = end;
  const f = gewaehlt(); $('#rechnung').classList.toggle('leer', !f); if (!f || !end) return;
  let boerse = 0, z = 0, hoch = 0, tief = 0; for (let i = f.a; i < f.a + dauer; i++) { boerse += (roh.V.echt[i] ?? roh.V.vorh[i]) / dauer; z += zone[i] / dauer; if (zone[i] > 0) hoch++; if (zone[i] < 0) tief++; }
  const ct = v => `${v < 0 ? '−' : ''}${(Math.abs(v) / 10).toFixed(1).replace('.', ',')} ct`, su = rund(lv(f.w)), b = rund(boerse * MWST), fest = Math.round(aufschlag * 10), n = su - b - fest, falsch = leseAufschlag(eingabe.value) == null || NZ && NZ.ungueltig();
  setzText($('#r-wann'), `${f.a === frueh() ? 'Jetzt' : tagAntwort(f.j)} ${uhr(f.a, dauer)}`); setzText($('#r-boerse'), ct(b)); setzText($('#r-summe'), falsch ? '–' : ct(su));
  $('#r-zone').hidden = !n; setzText($('#r-zone-b'), `${n > 0 ? '+' : ''}${ct(n)}`); setzText($('#r-zone-n'), hoch && tief ? 'Hoch- und Niedertarif' : (hoch ? 'Hochtarif' : 'Niedertarif') + (hoch + tief < dauer ? ' anteilig' : ''));
  const teile = [b, fest + n].map(v => Math.max(0, v)), ges = teile.reduce((x, y) => x + y, 0) || 1; [...$('#r-balken').children].forEach((e, i) => setzVar(e, { w: (teile[i] / ges).toFixed(4) }));
}
let preisVon = null;
document.querySelectorAll('[data-preis]').forEach(b => { b.disabled = false; b.addEventListener('click', () => {
  preisVon = b.closest('.menue') ? $('.menueknopf') : b; meinPreis(); zeigeBlatt(dPreis);
  // Das Blatt behält die Höhe der ganzen Rechnung, sonst springt der Umschalter unter dem Finger weg
  const R = $('#rechnung'), Z = $('#netz'), O = $('#nur-boerse'); dPreis.style.removeProperty('--hoch'); R.hidden = Z.hidden = false; O.hidden = true; setzVar(dPreis, { hoch: `${dPreis.offsetHeight}px` }); meinPreis();
}); });
dPreis.addEventListener('close', () => { if (leseAufschlag(eingabe.value) == null) zeigeAufschlag(); bestaetigt = aufschlag; meinPreis(); preisVon?.focus({ preventScroll: true }); });
const neuePreise = () => { stelleNetz(); sk = null; rechne(); alles(); leuchte(); if (gewaehlt()) zeigeStelle(gewaehlt().a); };
dPreis.addEventListener('change', e => {
  if (e.target.name === 'art') { end = e.target.value === 'end'; speicher.setz('preisart', e.target.value); } else if (e.target.name === 'einheit') { eur = e.target.value === 'eur'; speicher.setz('einheit', e.target.value); } else return;
  neuePreise();
});
let bestaetigt = aufschlag;                                          // gilt, solange Falsches im Feld steht: „120“ rechnet nicht mit 12
eingabe.addEventListener('input', () => { const x = leseAufschlag(eingabe.value); if (x != null) { meldeAufschlag(''); eigen = $('#vorgabe').hidden = true; } aufschlag = x ?? bestaetigt; if (eigen) speicher.setz('aufschlag', String(aufschlag)); neuePreise(); });
eingabe.addEventListener('change', () => { if (leseAufschlag(eingabe.value) != null) { bestaetigt = aufschlag; zeigeAufschlag(); } else meldeAufschlag('Zahl von 0 bis 100'); });
eingabe.addEventListener('focus', () => { if (leseAufschlag(eingabe.value) != null) bestaetigt = aufschlag; requestAnimationFrame(() => eingabe.select()); });      // Tippen ersetzt den Wert
zeigeAufschlag();

// ---------------------------------------------------------------- Gesten. Die Landschaft rollt von selbst (rolle); am Griff oder mit der Maus zieht man das Licht, Antippen setzt es, Halten oder Überfahren liest ab
const ablesen = $('#ablesen'), faden = $('#faden');
function lies(x) {
  zeiger = x; const s = kamera(), h = x == null ? -1 : Math.floor((x + s) / ppq / Q), aus = h < 0 || h >= M || stundenwert(h) == null; ablesen.classList.toggle('an', !aus); faden.classList.toggle('an', !aus); if (aus) return;
  const fest = S.echt[h] != null, xm = (h + .5) * Q * ppq - s, y = spalteY(z, xm), [b, t, d] = ablesen.children, alt = h < frueh() >> 2;
  setzText(b, `${fmt(stundenwert(h))} ${einh()}`); setzText(t, `${kurz(tagVon[h * Q])} ${stundeText(h * Q)} Uhr`); setzText(d, !fest ? bereich(S.q10[h], S.q90[h]) : alt && S.vorh[h] != null ? `Vorhersage ${fmt(S.vorh[h])}` : '');
  const B = ablesen.offsetWidth, H = ablesen.offsetHeight, oben = Math.min(y, fest ? y : spalteY(z, xm, 2)), hoch = oben - H - 14; let l = klemm(xm - B / 2, 10, z.B - B - 10), o = hoch;
  const eng = z.B < 700 ? z.B : z.schrift[2] + 8; if (o < z.textEnde + 6 && l < eng) { o = Math.max(z.textEnde + 6, hoch); if (o + H > y - 10) l = xm + 18 + B < z.B - 10 ? xm + 18 : xm - 18 - B; }      // kein Platz über dem Kamm: daneben
  const unten = !rueckE.hidden && xm < seite + rueckE.offsetWidth + 8 ? grund - rueckE.offsetHeight - 16 : !abE.hidden && xm > abE.x0 && xm < abE.x0 + abE.offsetWidth + 18 ? grund - 32 : grund + 6;      // nicht durch die Legende
  setzVar(ablesen, { x: `${l.toFixed(1)}px`, y: `${o.toFixed(1)}px` }); setzVar(faden, { x: `${xm.toFixed(1)}px`, y: `${y.toFixed(1)}px`, h: `${Math.max(0, unten - y).toFixed(1)}px` });
}
const lokal = e => e.clientX - szene.getBoundingClientRect().left, lokalY = e => e.clientY - szene.getBoundingClientRect().top;
function ziehe(dt) {                                                 // das Licht folgt dem Zeiger; am Rand rollt die Landschaft weiter, höchstens anderthalb Tage je Sekunde
  const jetzt = frueh(), links = geste.x < 16 && (p.a < jetzt || zurueckgerollt()) ? (geste.x - 16) / 16 : 0, rechts = geste.x > z.B - 32 && !amEnde ? (geste.x - z.B + 32) / 32 : 0, r = klemm(links + rechts, -1, 1);
  geste.rand = r ? Math.min(1, (geste.rand || 0) + dt * 1.6) : 0; if (r) { geste.rest = (geste.rest || 0) + r * geste.rand * dt * 144 * ppq; const n = Math.trunc(geste.rest); if (n) { rolle.scrollLeft += n; geste.rest -= n; } }
  let m = (geste.x - geste.dx + kamera()) / ppq - dauer / 2; const zaeh = 20 / ppq;
  if (geste.vorn && m < jetzt) m = m > jetzt - zaeh ? jetzt : m + zaeh;      // „Jetzt“ hält fest, bevor es in den Rückblick geht
  m = klemm(m, 0, N - dauer); const vor = p.a; if (geste.dran ||= Math.abs(m - p.a) < 1) p.a = m; else p.a += (m - p.a) * (1 - Math.exp(-dt * 28)); p.v = (p.a - vor) / dt;      // beginnt das Ziehen neben dem Licht, kommt es her
  const g = ppq * Q < 8 ? Q : 1; let a = klemm(Math.round(m / g) * g, 0, N - dauer);      // wo eine Stunde schmaler ist als ein Finger zielt, volle Stunden
  if (a < jetzt && m >= jetzt || Math.abs(m - jetzt) * ppq < 5) a = Math.min(jetzt, N - dauer); if (bestes && Math.abs(m - bestes.a) * ppq < 7) a = bestes.a;
  const neu = bestes && a === bestes.a ? -1 : a; if (neu !== frei) { frei = neu; schreibe(); } hatteArbeit = true;
}
function beginne(e, ziel, dx) {
  if (geste || e.ctrlKey) return false; geste = { id: e.pointerId, x0: lokal(e), y0: lokalY(e), x: null, dx, zog: false, frei0: frei, vorn: p.a >= frueh() - .5, dran: ziel === griff, maus: e.pointerType === 'mouse' };
  if (flug && ziel === griff) { const a = klemm(Math.round(p.a), 0, N - dauer); geste.flog = true; frei = bestes && a === bestes.a ? -1 : a; schreibe(); }      // im Flug angehalten: Die Antwort nennt, wo es steht
  flug = feder = null; p.v = 0; ziel.setPointerCapture(e.pointerId); lies(null); return true;
}
function bewege(e) {
  if (geste?.id !== e.pointerId || geste.liest) return; if (geste.maus && !e.buttons) return beende(e);      // losgelassen, wo es niemand sah
  const x = lokal(e); if (!geste.zog && Math.abs(x - geste.x0) < 4) return; if (!geste.zog) { geste.zog = true; szene.classList.add('zieht'); } geste.x = x; munter = performance.now(); wecke();
}
function beende(e) {                                                 // abgebrochen (die Seite scrollt, ein Menü geht auf): Es bleibt, wie es war
  if (geste?.id !== e.pointerId) return; const g = geste, ab = /cancel|lost/.test(e.type); geste = null; szene.classList.remove('zieht', 'fasst'); if (ab || g.flog && !g.zog) { frei = g.frei0; schreibe(); } if (!g.zog || ab) { leuchte(); return ab ? null : g; }
  const f = gewaehlt(); if (f) feder = f.a; sageFenster(); wecke(); return null;
}
griff.addEventListener('pointerdown', e => { if (e.button) return; if (!beginne(e, griff, lokal(e) - (p.a + p.l / 2) * ppq + kamera())) return; e.preventDefault(); fasse(); szene.classList.add('fasst'); });
griff.addEventListener('pointermove', bewege);
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) { griff.addEventListener(n, e => { const g = beende(e); if (g && !g.flog && (aufTag(g.y0) || Math.abs(g.x0 - (z.licht[0] + z.licht[1]) / 2) > 16)) setzeLicht(g.x0, g.y0); }); if (n[0] === 'l') rolle.addEventListener(n, beende); }      // neben dem Knopf getippt, gilt der Tipp der Landschaft
griff.addEventListener('focus', () => { const f = gewaehlt(); if (f && griff.classList.contains('aus')) zeigeStelle(f.a); });
griff.addEventListener('keydown', () => griff.classList.remove('zeiger'), true);
griff.addEventListener('keydown', e => {
  const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 24 * Q, PageDown: -24 * Q }[e.key], f = gewaehlt(); if (!f) return;
  if (e.key === 'Home') zumBesten(); else if (e.key === 'End') waehle(N - dauer); else if (d) waehle(klemm(f.a + d * (e.shiftKey ? Q : 1), 0, N - dauer)); else return; e.preventDefault();
});
const aufTag = y => y > grund + 6, imBild = (x, y) => y < grund + 40 && (y >= z.textEnde || y > spalteY(z, x, 2) - 24);      // die Zeile mit den Tagesnamen; Landschaft und Himmel, nicht hinter der Schrift und neben den Reglern
const setzeLicht = (x, y) => {                                       // ins Bild getippt: diese Zeit; auf „Heute“ oder „Mo 21.“ getippt: die günstigste dieses Tages
  if (!imBild(x, y)) return;
  const i = (x + kamera()) / ppq, tag = aufTag(y) && guenstig[tagVon[klemm(Math.floor(i), 0, N - 1)]]; let a = Math.round(i / Q - std() / 2) * Q; if (a < frueh() && i >= frueh()) a = frueh(); if (bestes && Math.abs(a - bestes.a) * ppq < 12) a = bestes.a;
  waehle(tag ? tag.a : a); sageFenster();
};
let haltT = 0, art = '', finger = 0, fingerRollt = false, ruheT = 0, rollziel = null;                       // art: womit zuletzt gedrückt wurde (ältere Safari nennen es beim Klick nicht)
rolle.addEventListener('pointerdown', e => {
  art = e.pointerType; clearTimeout(haltT); if (e.button || !e.isPrimary || !imBild(lokal(e), lokalY(e))) return; if (art === 'mouse') return void beginne(e, rolle, 0);
  const x = lokal(e); if (!aufTag(lokalY(e))) haltT = setTimeout(() => { if (geste) return; geste = { id: e.pointerId, liest: true }; lies(x); }, 280);
});
rolle.addEventListener('pointermove', e => { if (geste?.liest) return lies(lokal(e)); if (geste) return bewege(e); munter = performance.now(); if (e.pointerType === 'mouse') { const x = lokal(e), y = lokalY(e), da = imBild(x, y), tag = da && aufTag(y); rolle.classList.toggle('waehlt', tag); rolle.classList.toggle('ruht', !da); lies(tag || !da ? null : x); } wecke(); });
rolle.addEventListener('pointerup', e => { clearTimeout(haltT); if (geste?.liest) { geste = null; lies(null); rolle.gelesen = e.timeStamp; return; } const g = geste && beende(e); if (g) setzeLicht(g.x0, g.y0); });
rolle.addEventListener('pointercancel', e => { clearTimeout(haltT); if (geste?.liest) { geste = null; lies(null); } else beende(e); });
rolle.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !geste) lies(null); });
rolle.addEventListener('click', e => { if (art !== 'mouse' && !(e.timeStamp - rolle.gelesen < 400)) setzeLicht(lokal(e), lokalY(e)); });
rolle.addEventListener('touchmove', e => { if (geste?.liest) e.preventDefault(); else clearTimeout(haltT); }, { passive: false }); rolle.addEventListener('contextmenu', e => { if (geste?.liest) e.preventDefault(); });
// Bleibt die Landschaft knapp vor ihrem Ende stehen, rollt sie das letzte Stück selbst
const beruhige = () => { clearTimeout(ruheT); ruheT = setTimeout(() => { rollziel = null; const rest = rolle.scrollWidth - rolle.clientWidth - rolle.scrollLeft; wecke(); if (!finger && !geste && rest > 3 && rest < 48) rolle.scrollTo({ left: 1e6, behavior: ruhig.matches ? 'auto' : 'smooth' }); }, 170); };
for (const n of ['touchstart', 'touchend', 'touchcancel']) rolle.addEventListener(n, e => { finger = [...e.touches].filter(t => rolle.contains(t.target)).length; if (!finger) { fingerRollt = false; beruhige(); } }, { passive: true });
rolle.addEventListener('scroll', () => { if (!z.B) return; clearTimeout(haltT); fingerRollt = finger > 0; amEnde = rolle.scrollLeft >= rolle.scrollWidth - rolle.clientWidth - 3; mitteT = (rolle.scrollLeft + z.B / 2) / ppq; munter = gerollt = performance.now(); beruhige(); wecke(); }, { passive: true });
const blaettere = r => { rollziel = klemm((rollziel ?? rolle.scrollLeft) + r * z.B * .7, 0, rolle.scrollWidth - rolle.clientWidth); rolle.scrollTo({ left: rollziel, behavior: ruhig.matches ? 'auto' : 'smooth' }); };      // schnelle Klicks zählen alle
for (const e of [griff, $('.steuer')]) e.addEventListener('wheel', ev => { if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { ev.preventDefault(); rolle.scrollLeft += ev.deltaX; } }, { passive: false });      // auch über Griff und Reglern rollt die Landschaft
$('#zurueck').addEventListener('click', () => blaettere(-1)); $('#vor').addEventListener('click', () => blaettere(1)); $('#heute').addEventListener('click', () => { const f = gewaehlt(); if (f && f !== bestes && f.a < frueh()) zumBesten(); rolle.scrollTo({ left: 1e6, behavior: ruhig.matches ? 'auto' : 'smooth' }); });      // eine Zeit im Rückblick bleibt nicht ausgewählt
// Der Tipp, der das Menü schließt, bewirkt sonst nichts
{
  const menue = $('.menue'), auf = () => CSS.supports('selector(:popover-open)') && menue.matches(':popover-open'); let schluckt = false;
  addEventListener('pointerdown', e => { schluckt = auf() && !menue.contains(e.target) && !e.target.closest?.('.menueknopf'); if (schluckt) e.stopPropagation(); }, true); addEventListener('pointercancel', () => { schluckt = false; }, true);
  addEventListener('click', e => { if (schluckt) { schluckt = false; e.preventDefault(); e.stopPropagation(); } }, true);
}

// ---------------------------------------------------------------- Alles zusammen, und die Uhr
function alles(neuerTag) {
  stelleSkala(); schreibeRegler(); tage(); stundentafel(); schreibe(); negativ(); meinPreis(); alteKamera = NaN; wecke();
  const inhalt = $('#t-inhalt'), fokus = document.activeElement; if (offen < 0 || !neuerTag && (offen !== ih || fokus !== inhalt && inhalt.contains(fokus) || dTag.matches(':active'))) return;      // ein offenes Blatt ändert sich nur heute und nie, während jemand darin liest
  const s = inhalt.scrollTop; zeigeTag(); inhalt.scrollTop = s;
}
const zeigeNetz = NZ ? NZ.starte(() => datumsuhr.format(new Date()).slice(0, 10), neuePreise) : () => {};
let uhrStand = '', frueher = frueh();                                // frueher: die Viertelstunde der letzten Prüfung
const folgetag = new Date(Date.parse(`${D.ausgabe}T12:00:00Z`) + 864e5).toISOString().slice(0, 10), ausgabeTag = T.find(t => t.datum === D.ausgabe).lang;
function stelleUhr() {                                               // Vergangene Viertelstunden fallen aus jeder Empfehlung, um Mitternacht wechseln „Heute“ und „Morgen“
  const [tag, zeit] = datumsuhr.format(new Date()).split(' '), stand = `${tag} ${zeit.slice(0, 2)} ${Math.floor(zeit.slice(3) / 15)}`;
  if (stand === uhrStand) { if (!geste) { schreibe(); alteKamera = NaN; wecke(); } return; }
  uhrStand = stand; if (heute && tag.slice(0, 7) !== heute.slice(0, 7)) zeigeNetz();    // neues Preisblatt, neues Quartal
  const neuerTag = tag !== heute; heute = tag; ih = T.findIndex(t => t.datum === heute); const aus = frueh() > N - Q, V = $('#veraltet'), f0 = gewaehlt();
  V.hidden = !(aus || tag > folgetag || tag === folgetag && zeit >= '10'); setzText(V, aus ? `Vorhersage vom ${ausgabeTag.split(', ')[1].replace(' ', '\u00a0')} ist abgelaufen` : `Vorhersage vom ${ausgabeTag.replace(/ (\S+)$/, '\u00a0$1')}`); $('.regler').classList.toggle('leer', aus); if (aus) { V.setAttribute('role', 'heading'); V.setAttribute('aria-level', 1); }
  if (frei >= 0 && f0 && (aus || f0.a >= frueher && f0.a < frueh())) frei = -1; frueher = frueh();      // das gewählte Zeitfenster hat seit der letzten Prüfung begonnen, auch über Nacht: zurück zur Empfehlung
  rechne(); alles(neuerTag); if (!geste) leuchte(!himmel);
}

// ---------------------------------------------------------------- Start
stelleNetz(); stelleUhr(); if (!male) ohneGrafik(true);
const intern = (() => { try { return new URL(document.referrer).origin === location.origin; } catch { return false; } })(), zurueckNav = /back_forward|reload/.test((performance.getEntriesByType('navigation')[0] || {}).type);
document.documentElement.classList.add('da'); messen();
munter = performance.now();
// Beim ersten Aufruf wandert das Licht von jetzt ins Tal; die Antwort steht von Anfang an da
if (bestes && !ruhig.matches && !intern && !zurueckNav && !location.hash) { p.a = frueh(); himmel = null; wecke(); setTimeout(() => leuchte(), 220); } else leuchte(true);
ausAdresse();
new ResizeObserver(messen).observe(szene); new ResizeObserver(messen).observe($('.antwort')); document.fonts?.ready.then(messen);
dunkel.addEventListener('change', () => { hatteArbeit = true; leiste(); wecke(); }); hochkant.addEventListener('change', stundentafel); addEventListener('resize', () => { schreibeRegler(); schreibe(); });
// Liegt das Blatt ganz über der Szene, ruht das Zeichnen; liegt es über dem Kopf, übernimmt die Kurzantwort
new IntersectionObserver(([e]) => { sicht = e.isIntersecting; wecke(); }).observe(rolle);
new IntersectionObserver(([e]) => { verdeckt = !e.isIntersecting; if (verdeckt && flug) leuchte(true); wecke(); }, { rootMargin: '0px 0px 100000px' }).observe($('#waechter'));      // nach unten offen: Es zählt nur die Oberkante, auch nach einem Sprung
new IntersectionObserver(([e]) => { bedeckt = !e.isIntersecting; $('#kurz').classList.toggle('an', bedeckt); $('.kopf').classList.toggle('weg', bedeckt); leiste(); }, { rootMargin: '-78px 0px 100000px' }).observe($('#waechter'));
// Mit der Tastatur zurück in die Szene: Sie klebt unter dem Blatt, der Browser hält sie für sichtbar
for (const e of [szene, $('.kopf')]) e.addEventListener('focusin', ev => { if (scrollY > 0 && ev.target.matches(':focus-visible') && !ev.target.classList.contains('zeiger')) scrollTo({ top: 0, behavior: ruhig.matches ? 'auto' : 'smooth' }); });
$('#kurz').addEventListener('click', () => scrollTo({ top: 0, behavior: ruhig.matches ? 'auto' : 'smooth' }));
for (const n of ['pointermove', 'touchstart', 'keydown']) szene.addEventListener(n, () => { munter = performance.now(); wecke(); }, { passive: true });
// Druck: dasselbe Bild als Zeichnung in Seitenbreite, von jetzt bis zum letzten Tag
const drucke = an => {
  druckt = an; document.documentElement.classList.toggle('druck', an); if (!an) { szene.removeAttribute('style'); weite.style.width = ''; return messen(); }
  const y = leerBild(), f = gewaehlt(), von = Math.max(0, frueh() - 8), q = 720 / (N - von); y.B = 720; y.H = 160; platz(y); const m = skalaFuer(von, N, false); gelaende(y, kurven.stunden, von * q, q, 154, 148, m); y.masse = [0, 0, 154, 148]; y.licht = f ? [(f.a - von) * q, (f.a + dauer - von) * q, 1, 0] : [-9, -8, 0, 0];
  linien.svg.setAttribute('viewBox', '0 0 720 160'); for (const n of ['vortag', 'pegel', 'nullw']) linien[n].setAttribute('d', ''); zeichneFlach(y, 720);
  tagMarken.forEach((e, k) => { const j = Math.max(ih, 0) + k; e.hidden = j >= T.length; if (!e.hidden) { setzText(e, kurz(j)); setzVar(e, { x: `${(Math.max(0, (T[j].start - von) * q) / 7.2).toFixed(2)}%`, a: 1, t: '0px', ta: 0 }); } });
};
addEventListener('beforeprint', () => drucke(true)); addEventListener('afterprint', () => drucke(false));
setInterval(stelleUhr, 60000);
// Safari leert bei „Zurück“ die Felder
let werte = ''; addEventListener('pagehide', () => { werte = NZ ? NZ.gemerkt() : ''; });
addEventListener('pageshow', e => { if (!e.persisted) return; if (NZ && NZ.gemerkt() !== werte) return location.reload(); setTimeout(() => { zeigeAufschlag(); zeigeNetz(); stelleUhr(); messen(); }, 0); });
// Neue Vorhersage oder neue Börsenpreise: Eine offene Seite lädt sie nach, aber nie, während jemand sie bedient
let geprueft = Date.now(), bedient = 0; for (const n of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(n, () => { bedient = Date.now(); }, { capture: true, passive: true });
const frisch = async () => {
  if (document.hidden || geste || frei >= 0 && Date.now() - bedient < 18e5 || dPreis.open || dTag.open || Date.now() - geprueft < 6e5 || Date.now() - bedient < 6e4) return; geprueft = Date.now();
  try {
    const neu = (await fetch(location.pathname, { method: 'HEAD', cache: 'no-cache' })).headers.get('last-modified');
    if (!neu || !(Date.parse(neu) > Date.parse(document.lastModified)) || speicher.lies('geladen', 'sessionStorage') === neu) return; speicher.setz('geladen', neu, 'sessionStorage'); location.reload();      // je Stand nur einmal
  } catch { /* ohne Netz bleibt der Stand */ }
};
setInterval(frisch, 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) { stelleUhr(); frisch(); } });
})(); } catch (e) {                                                  // bricht das Skript ab, gilt wieder, was im HTML steht (stil.css, „Ohne Skript“)
  document.documentElement.className = 'ohne';
  throw e;
}
