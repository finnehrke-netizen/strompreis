// Zeitabhängige Netzentgelte (§ 14a EnWG, Modul 3) für Startseite (app.js) und Smart-Home-Seite (smarthome.js): Auswahl, Felder, Rechnung.
// Preise in ct/kWh ohne Mehrwertsteuer wie im Preisblatt, Uhrzeiten in Minuten ab 0 Uhr. Läuft für die Prüfung der Vorlagen auch ohne Browser.
'use strict';
globalThis.NETZ = (() => {
  // Je Netzbetreiber: Kennung, Name und je Jahr [Standard, Hoch, Niedrig, Zeiten Hoch, Zeiten Niedrig, Quartale, Preisblatt] (netzentgelte.json, setzt webseite.py ein)
  const NETZE = [["badenova-netze","badenovaNETZE",{"2026":[7.29,8.75,2.51,[[480,1260]],[[0,450],[1350,1440]],[1,4],"https://a.storyblok.com/f/307935/x/d69043aead/nne_strom_2026_preisblatt_final.pdf"],"2027":[8.41,11.35,1.38,[[480,1260]],[[0,450],[1350,1440]],[1,2,3,4],"https://a.storyblok.com/f/307935/x/a0926454f4/nne_strom_2027_preisblatt.pdf"]}],["bayernwerk-netz","Bayernwerk Netz",{"2026":[4.72,9.03,0.47,[[1020,1320]],[[600,900]],[2,3],"https://www.bayernwerk-netz.de/content/dam/revu-global/bayernwerk-netz/files/netz/netzzugang/netzentgeltestrom/bayernwerk-preisblatt-netzentgelte-2026.pdf"],"2027":[5.51,8.74,0.55,[[1080,1260]],[[600,900]],[2,3],"https://www.bayernwerk-netz.de/content/dam/revu-global/bayernwerk-netz/files/netz/netzzugang/netzentgeltestrom/bayernwerk-preisblatt-netzentgelte-2027-vorlauefig.pdf"]}],["bs-netz","Braunschweiger Netz",{"2026":[5.75,6.84,2.3,[[1005,1185]],[[105,300]],[1,4],"https://www.bs-netz.de/fileadmin/BSNetz/Main_Menu/Partner/Stromlieferanten/Download___Links/Preisblatt-Strom-2026-Stand-19.12.2025-BSNETZ.pdf"],"2027":[5.74,6.88,2.3,[[1020,1185]],[[120,315]],[1,4],"https://www.bs-netz.de/fileadmin/2026-12-18_endgueltiges_Preisblatt_Strom_2027.pdf"]}],["donetz","Dortmunder Netz",{"2026":[5.3,6.68,2.12,[[900,1200]],[[0,330],[1410,1440]],[1,2,3,4],"https://do-netz.de/fileadmin/user_upload/Dokumente/PDF/Netzentgelte/Strom/2026/NNE_Final_2026/251222_DONETZ_Preisblatt_1_NNE_Strom_2026.pdf"],"2027":[5.94,7.48,2.38,[[900,1200]],[[0,330],[1410,1440]],[1,2,3,4],"https://do-netz.de/fileadmin/user_upload/Dokumente/PDF/Netzentgelte/Strom/2027/Endgueltige_Preisblaetter/DONETZ_Preisblatt_1_NNE_Strom_2027.pdf"]}],["enercity-netz","enercity Netz (Hannover)",{"2026":[8.54,13.35,0.86,[[990,1215]],[[0,360]],[1,2,3,4],"https://www.enercity-netz.de/assets/cms/eng/marktpartner/pdfs/netzentgelte-strom/preisblatt-netznutzung-strom-2026-jahr.pdf"],"2027":[8.76,17.34,0.88,[[960,1215]],[[0,465],[1335,1440]],[1,2,3,4],"https://www.enercity-netz.de/assets/cms/eng/marktpartner/pdfs/netzentgelte-strom/Vorl-ufiges-Preisblatt-Netzentgelte-Strom-2027-Jahr-2.pdf"]}],["ewe-netz","EWE NETZ",{"2027":[3.48,5.52,0.35,[[990,1230]],[[0,300],[1380,1440]],[1,2,3,4],"https://www.ewe-netz.de/-/media/hip/ewe-netz/dokumente-medienportal/strom/strom---marktpartner/preise-und-entgelte/2026_12_17_ewe_netz_nne_strom_2027.pdf"]}],["hamburger-energienetze","Hamburger Energienetze",{"2026":[9.7,13.1,3.88,[[1035,1260]],[[30,420]],[1,2,3,4],"https://www.hamburger-energienetze.de/partner/marktpartner/energielieferanten/vertragliche-regelungen-stromnetz/netzentgelte-stromnetz"],"2027":[10.82,14.61,4.33,[[1035,1260]],[[30,420]],[1,2,3,4],"https://www.hamburger-energienetze.de/partner/marktpartner/energielieferanten/vertragliche-regelungen-stromnetz/netzentgelte-stromnetz"]}],["lew-verteilnetz","LEW Verteilnetz",{"2027":[4.36,6.73,0.44,[[1020,1260]],[[600,900]],[1,2,3,4],"https://www.lew-verteilnetz.de/media/r30neyj5/20261203-lvn_netzentgelte-strom-ab-01012027.pdf"]}],["mitnetz-strom","MITNETZ STROM",{"2027":[5.67,11.34,0.62,[[480,720],[1020,1140]],[[0,180],[1140,1440]],[1,4],"https://www.mitnetz-strom.de/Media/docs/default-source/datei-ablage/2027_mns_pb_endgültig.pdf?sfvrsn=392a5ff8_0"]}],["mvv-netze","MVV Netze (Mannheim)",{"2026":[4.32,5.96,1.73,[[1020,1200]],[[120,360]],[1,4],"https://www.mvv-netze.de/fileadmin/user_upload_mvv-netze/Dokumente/energie_beziehen/netzentgelte/strom/251218_MVV_Netze_finale_Preisblaetter_Strom_2026_Ma_ohneUmlagen.pdf"],"2027":[5.25,7.2,2.1,[[960,1200]],[[0,360]],[1,4],"https://www.mvv-netze.de/fileadmin/user_upload_mvv-netze/Dokumente/energie_beziehen/netzentgelte/strom/20261012_MVV_Netze_vorlaeufige_Preisblaetter_Strom_2027_Ma_ohneUmlagen.pdf"]}],["netz-leipzig","Netz Leipzig",{"2026":[4.29,4.85,1.66,[[1020,1140]],[[150,210]],[1,4],"https://files.l.de/lde-typo3/Netz/Downloads/Netznutzung/Strom/Netz_Leipzig_Preisblatt_NNE_Strom_2026_final.pdf"],"2027":[4.57,5.16,1.64,[[1050,1170]],[[165,225]],[1,4],"https://files.l.de/lde-typo3/Netz/Downloads/Netznutzung/Strom/Netz_Leipzig_Preisblatt_voraussichtlicheNNE_Strom_2027.pdf"]}],["netze-bw","Netze BW",{"2026":[7.57,11.06,3.03,[[1020,1320]],[[600,840]],[1,2,3,4],"https://assets.ctfassets.net/xytfb1vrn7of/7eQvxehZzn3ECbR9rALmyD/ecc795b9dcd666ce1f53d9d04362a321/netzentgelte-strom-netze-bw-gmbh-2026.pdf"],"2027":[7.17,10.47,2.87,[[1020,1320]],[[600,840]],[1,2,3,4],"https://assets.cdn.netze-bw.de/xytfb1vrn7of/7n2uyuVHCiQYxVweEU4nhE/a3578c1e11b061ed49b50cca39f69d19/netzentgelte-strom-2027.pdf"]}],["netze-duisburg","Netze Duisburg",{"2026":[6.94,9.77,2.09,[[855,1125]],[[0,360]],[1,4],"https://www.netze-duisburg.de/fileadmin/user_upload/Netz_nutzen/Netzentgelte/Strom/251215_Netze_Duisburg_-_Preisblatt_Strom_2026_Final.pdf"],"2027":[7.38,9.99,2.95,[[885,1155]],[[15,375]],[1,4],"https://www.netze-duisburg.de/fileadmin/user_upload/Netz_nutzen/Netzentgelte/Strom/261215_Netze_Duisburg_-_Preisblatt_Strom_2027_Final.pdf"]}],["netz-duesseldorf","Netzgesellschaft Düsseldorf",{"2026":[7.91,8.19,3.16,[[1080,1200]],[[270,300]],[1,4],"https://a.storyblok.com/f/274773/x/dc3a61c884/2025-12-12_finales-preisblatt-nne-strom-2026.pdf"],"2027":[7.75,9.3,2.04,[[1020,1200]],[[120,300]],[1,4],"https://a.storyblok.com/f/274773/x/ba777a189c/2026-12-07_preisblatt-nne-strom-2027.pdf"]}],["ngp-potsdam","Netzgesellschaft Potsdam",{"2026":[7.31,9.56,1.46,[[630,870],[1035,1290]],[[0,420],[1425,1440]],[1,4],"https://www.ngp-potsdam.de/content/pdf/unsere_sparten_1/strom_1/veroeffentlichungspflichten_strom/netzentgelte_strom/preisblatt_strom_2026_end_22_12_2025.pdf"],"2027":[7.56,11.05,1.51,[[675,795],[1020,1185]],[[0,360]],[1,4],"https://www.ngp-potsdam.de/content/pdf/unsere_sparten_1/strom_1/veroeffentlichungspflichten_strom/netzentgelte_strom/preisblatt_strom_2027_endg__nne_17_12__mit_umlagen.pdf"]}],["rheinnetz","RheinNetz (Köln)",{"2026":[3.78,6.64,1.13,[[1020,1170]],[[0,345],[1425,1440]],[1,2,3,4],"https://www.rheinnetz.de/netzentgelte-strom-ab-dem-01.01.2026.pdfx"],"2027":[4.12,7.25,1.24,[[1035,1170]],[[0,345],[1425,1440]],[1,2,3,4],"https://www.rheinnetz.de/vorlaeufige-netzentgelte-strom-2027-ab-dem-01.01.2027.pdfx"]}],["stromnetz-berlin","Stromnetz Berlin",{"2026":[7.46,13.94,2.61,[[1035,1215]],[[0,390],[1335,1440]],[1,2,3,4],"https://www.stromnetz.berlin/files/globalassets/dokumente/entgelte/zugang/entgelte-01-01-2026/nne-b-2026_20260522.pdf"],"2027":[8.18,15.39,2.86,[[1035,1215]],[[0,360],[1320,1440]],[1,2,3,4],"https://www.stromnetz.berlin/files/globalassets/dokumente/entgelte/zugang/entgelte-01-01-2027/nne-b-2027_20261215.pdf"]}],["stuttgart-netze","Stuttgart Netze",{"2026":[10.16,14.81,1.52,[[1020,1275]],[[120,300]],[1,4],"https://www.stuttgart-netze.de/ueber-uns/services/veroffentlichungen-strom/"],"2027":[10.95,13.98,1.64,[[1050,1260]],[[120,300]],[1,4],"https://www.stuttgart-netze.de/ueber-uns/services/veroffentlichungen-strom/"]}],["swm-infrastruktur","SWM Infrastruktur (München)",{"2026":[6.47,7.14,2.59,[[510,1245]],[[45,405]],[1,4],"https://www.swm-infrastruktur.de/dam/swm-infrastruktur/dokumente/strom/netzzugang-netznutzungsentgelte/preisblaetter-2026/strom-preisblatt-2026.pdf"],"2027":[6.33,7.42,1.27,[[390,1260]],[[0,390],[1380,1440]],[1,2,3,4],"https://www.swm-infrastruktur.de/dam/swm-infrastruktur/dokumente/strom/netzzugang-netznutzungsentgelte/preisblaetter-2027/strom-preisblatt-2027.pdf"]}],["ten-thueringen","Thüringer Energienetze",{"2027":[5.41,8.39,1.62,[[480,540],[630,720],[1050,1140]],[[0,360],[1320,1440]],[1,4],"https://www.thueringer-energienetze.com/Content/Documents/Energiepartner/TEN_NNE_Strom_2027.pdf"]}],["westnetz","Westnetz",{"2026":[9.53,15.65,0.95,[[900,1200]],[[0,420]],[1,2,3,4],"https://www.westnetz.de/content/dam/revu-global/westnetz/documents/ueber-westnetz/unser-netz/netzentgelte-strom/preisblaetter-westnetz-strom-01-01-2026.pdf"],"2027":[8.39,13.78,0.84,[[900,1200]],[[0,420]],[1,2,3,4],"https://www.westnetz.de/content/dam/revu-global/westnetz/documents/ueber-westnetz/unser-netz/netzentgelte-strom/entwurf-preisblaetter-strom-2027-01-01.pdf"]}]];
  const MWST = 1.19, ALLE = [1, 2, 3, 4];
  let wahl = '', eigen = { st: null, ht: null, nt: null, htz: [], ntz: [], q: ALLE }, melde = () => {}, falsch = () => false;                 // falsch: In einem Feld steht etwas Unlesbares

  // ---------------------------------------------------------------- Lesen und Schreiben
  const lesePreis = s => {                                           // „8,39“ → 8.39, sonst null
    const x = /^\s*\d+([.,]\d*)?\s*(ct)?\s*$/i.test(s) ? Math.round(parseFloat(s.replace(',', '.')) * 1e4) / 1e4 : NaN;
    return x <= 100 ? x : null;
  };
  // „17–21“, „16:30-20:15“, „22–6 Uhr, 12–14“ → [[1020, 1260]]; über Mitternacht in zwei Teilen. Nur volle Viertelstunden, sonst null
  const leseZeiten = s => {
    const aus = [];
    for (const teil of s.replace(/uhr/gi, '').split(/[,;+]|und/i)) {
      if (!teil.trim()) continue;
      const m = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:[-–—]|bis)\s*(\d{1,2})(?:[:.](\d{2}))?\s*$/i.exec(teil);
      if (!m) return null;
      const a = m[1] * 60 + +(m[2] || 0), b = m[3] * 60 + +(m[4] || 0);
      if (a > 1440 || b > 1440 || a % 15 || b % 15 || a % 1440 === b % 1440) return null;
      if (a < b) aus.push([a, b]); else { if (a < 1440) aus.push([a, 1440]); if (b) aus.push([0, b]); }
    }
    return aus.sort((x, y) => x[0] - y[0]);
  };
  const uhr = (m, lang) => `${Math.floor(m / 60)}${lang || m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''}`;
  const schreibeZeiten = z => {                                      // zwei Teile um Mitternacht werden wieder einer
    const nacht = z.length > 1 && z[0][0] === 0 && z[z.length - 1][1] === 1440;
    const teile = nacht ? [...z.slice(1, -1), [z[z.length - 1][0], z[0][1]]] : z;
    return teile.map(([a, b]) => { const lang = a % 60 || b % 60; return `${uhr(a, lang)}–${uhr(b, lang)}`; }).join(', ');
  };
  const schreibePreis = x => x == null ? '' : x.toFixed(Math.round(x * 1e4) % 100 ? 4 : 2).replace('.', ',');

  // ---------------------------------------------------------------- Tarif an einem Tag
  function tarif(datum) {                                            // null: keine Auswahl. Fehlt das Jahr, gilt das letzte Preisblatt davor, sonst das erste danach (ab dessen Beginn)
    if (!wahl) return null;
    if (wahl === 'eigen') return eigen;
    const jahre = NETZE.find(n => n[0] === wahl)[2], alle = Object.keys(jahre).sort(), jahr = alle.filter(j => j <= datum.slice(0, 4)).pop() || alle[0];
    const [st, ht, nt, htz, ntz, q, blatt] = jahre[jahr];
    return { st, ht, nt, htz, ntz, q, blatt, jahr };
  }
  const gilt = (t, datum) => !t.jahr || t.jahr <= datum.slice(0, 4);
  const heute = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const quartal = datum => Math.ceil(datum.slice(5, 7) / 3);
  const zonen = t => t == null || t.st == null ? [] : [...t.ntz.map(z => [...z, t.nt]), ...t.htz.map(z => [...z, t.ht])].filter(z => z[2] != null).sort((a, b) => a[0] - b[0]);
  // Abstand zum Standardtarif in einer Viertelstunde, €/MWh ohne Mehrwertsteuer; den Standardtarif enthält der Aufschlag
  function abstand(datum, minute) {
    const t = tarif(datum);
    if (!t || !gilt(t, datum) || !t.q.includes(quartal(datum))) return 0;
    const z = zonen(t).find(([a, b]) => a <= minute && minute < b);
    return z ? Math.round((z[2] - t.st) * 1e5) / 1e4 : 0;
  }

  // ---------------------------------------------------------------- Werte für die Vorlagen; aufschlag in ct/kWh mit Mehrwertsteuer, im Standardtarif
  const MONATE = ['Jan-Mar', 'Apr-Jun', 'Jul-Sep', 'Oct-Dec'];
  function vorlage(aufschlag, datum) {                               // auch mit einem Preisblatt, das erst bald gilt: Die Vorlage bleibt länger in Betrieb
    const t = tarif(datum), Z = t && t.q.length ? zonen(t) : [];
    const brutto = ct => +(aufschlag + (ct - t.st) * MWST).toFixed(2), netto = ct => (aufschlag / 100 / MWST + (ct - t.st) / 100).toFixed(4);
    const zeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    return {
      zonen: `[${Z.map(([a, b, ct]) => `(${a / 60}, ${b / 60}, ${brutto(ct)})`).join(', ')}]`,
      monate: `[${Z.length ? t.q.flatMap(q => [3 * q - 2, 3 * q - 1, 3 * q]).join(', ') : ''}]`,
      evcc: ein => Z.length ? ['chargesZones:', ...Z.flatMap(([a, b, ct]) => [`  - charges: ${netto(ct)}`, `    hours: "${zeit(a)}-${zeit(b)}"`,
        ...(t.q.length < 4 ? [`    months: ${t.q.map(q => MONATE[q - 1]).join(',')}`] : [])])].map(z => '\n' + ' '.repeat(ein) + z).join('') : ''
    };
  }

  // ---------------------------------------------------------------- Auswahl und Felder auf der Seite
  const gemerkt = () => { try { return ['aufschlag', 'netz', 'dauer'].map(k => localStorage.getItem(k)).join('|'); } catch (e) { return ''; } };   // hat die andere Seite etwas geändert?
  const merke = () => { try { localStorage.setItem('netz', JSON.stringify({ wahl, eigen })); } catch (e) { /* Speicher gesperrt */ } };
  function starte(datum, beiAenderung) {                             // datum: Tag, dessen Preisblatt die Felder zeigen
    const $ = id => document.getElementById(id), feld = $('netz-wahl'), quartale = [...document.querySelectorAll('#netz [data-q]')];
    const PREISE = ['nt', 'st', 'ht'], ZEITEN = ['ntz', 'htz'];
    falsch = () => [...PREISE, ...ZEITEN].some(k => $('netz-' + k).fehler);
    melde = beiAenderung;
    try {
      const g = JSON.parse(localStorage.getItem('netz') || '{}'), e = g.eigen || {}, preis = x => typeof x === 'number' && x >= 0 && x <= 100 ? x : null;
      const zeiten = z => Array.isArray(z) && leseZeiten(schreibeZeiten(z)) || [];
      eigen = { st: preis(e.st), ht: preis(e.ht), nt: preis(e.nt), htz: zeiten(e.htz), ntz: zeiten(e.ntz), q: Array.isArray(e.q) ? ALLE.filter(q => e.q.includes(q)) : ALLE };
      if (g.wahl === 'eigen' || NETZE.some(n => n[0] === g.wahl)) wahl = g.wahl;
    } catch (e) { /* Speicher gesperrt oder unlesbar */ }
    const mach = (art, inhalt, klasse) => { const e = document.createElement(art); e.append(...inhalt); if (klasse) e.className = klasse; return e; };
    const zeigeStand = () => {                                       // Netzbetreiber: seine Tarife als Text; eigene Werte: Felder
      const t = tarif(datum()), fest = $('netz-fest'), eigene = wahl === 'eigen';
      $('netz-werte').hidden = !eigene;
      fest.hidden = !t || eigene;
      const d = heute(), h = tarif(d);
      $('netz-ruht').hidden = !h || !zonen(h).length || gilt(h, d) && h.q.includes(quartal(d));   // „zurzeit“: heute, auch wenn die Vorlage schon das neue Preisblatt nimmt
      if (eigene && !$('netz-st').fehler) melden('st', t.st == null && (t.nt != null && t.ntz.length || t.ht != null && t.htz.length) ? 'fehlt' : '');   // ohne Standardtarif kein Abstand
      if (fest.hidden) return;
      const zeile = (name, zeiten, preis, klasse) => {             // Abstand zum Standardtarif mit Mehrwertsteuer: so steht er in der Rechnung
        const d = Math.round((preis - t.st) * MWST * 10) / 10;
        return mach('span', [name + ' ', mach('span', [`${schreibeZeiten(zeiten)} Uhr `, mach('b', [`${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1).replace('.', ',')} ct`])])], klasse);
      };
      const blatt = mach('a', [`Preisblatt ${t.jahr}`]);
      blatt.href = t.blatt; blatt.rel = 'noopener';
      fest.replaceChildren(zeile('Niedertarif', t.ntz, t.nt, 'niedrig'), ' ', zeile('Hochtarif', t.htz, t.ht, 'hoch'), ' ',
        mach('span', [[t.q.length < 4 && `im ${t.q.slice(0, -1).map(q => q + '.').join(', ')}${t.q.length > 1 ? ' und ' : ''}${t.q[t.q.length - 1]}. Quartal`, !gilt(t, d) && `ab 1.1.${t.jahr}${datum() > d ? ', in der Vorlage schon jetzt' : ''}`].filter(Boolean).map(x => x + ' · ').join(''), blatt], 'dazu'));
    };
    const melden = (k, text) => { $('netz-' + k).setAttribute('aria-invalid', String(!!text)); $(`netz-${k}-fehler`).textContent = text; };
    const zeige = () => {
      const t = tarif(datum());
      feld.value = wahl;
      if (t) {
        PREISE.forEach(k => { $('netz-' + k).value = schreibePreis(t[k]); });
        ZEITEN.forEach(k => { $('netz-' + k).value = schreibeZeiten(t[k]); });
        quartale.forEach(x => { x.checked = t.q.includes(+x.dataset.q); });
        [...PREISE, ...ZEITEN].forEach(k => { $('netz-' + k).fehler = ''; $('netz-' + k).fest = t[k]; melden(k, ''); });
      }
      zeigeStand();
    };
    const uebernimm = () => { wahl = feld.value = 'eigen'; merke(); zeigeStand(); melde(); };
    feld.addEventListener('change', () => {
      const t = tarif(datum());
      if (feld.value === 'eigen' && t) { const { st, ht, nt, htz, ntz, q } = t; eigen = { st, ht, nt, htz, ntz, q }; }   // eigene Werte beginnen mit denen des Netzbetreibers
      wahl = feld.value;
      merke(); zeige(); melde();
    });
    const pruefePaare = () => {                                      // ein Preis braucht seine Uhrzeit und umgekehrt
      if (wahl !== 'eigen') return;
      for (const [p, z] of [['nt', 'ntz'], ['ht', 'htz']]) for (const [k, da, fehlt] of [[p, eigen[z].length, eigen[p] == null], [z, eigen[p] != null, !eigen[z].length]])
        if (!$('netz-' + k).fehler && document.activeElement !== $('netz-' + k)) melden(k, da && fehlt ? 'fehlt' : '');
    };
    const eingabe = (k, lese) => {
      const f = $('netz-' + k);
      f.addEventListener('input', () => {
        const x = lese(f.value), andere = k === 'ntz' ? 'htz' : 'ntz', t = tarif(datum());
        const doppelt = Array.isArray(x) && x.some(([a, b]) => t[andere].some(([c, d]) => a < d && c < b));                // Hoch- und Niedertarif zugleich
        const fehler = doppelt ? `überschneidet ${k === 'ntz' ? 'Hochtarif' : 'Niedertarif'}` : x == null && f.value.trim() !== '' ? ZEITEN.includes(k) ? `z. B. ${k === 'ntz' ? '0–6' : '17–21'}` : '0 bis 100' : '';
        f.fehler = fehler;
        if (!fehler || f.getAttribute('aria-invalid') === 'true') melden(k, fehler);                                      // neue Fehler erst beim Verlassen des Feldes
        const { st, ht, nt, htz, ntz, q } = t;
        eigen = { st, ht, nt, htz, ntz, q, [k]: fehler ? f.fest : x };                                                    // Falsches rechnet nicht mit seinem Anfang weiter
        uebernimm();
        if (fehler) return;
        if (document.activeElement !== f) f.fest = x;
        if (ZEITEN.includes(k) && $('netz-' + andere).getAttribute('aria-invalid') === 'true') {            // jetzt vielleicht ohne Überschneidung
          $('netz-' + andere).dispatchEvent(new Event('input'));
          if (!$('netz-' + andere).fehler) f.fest = x;                                                        // der alte Wert könnte sich mit dem neuen des anderen überschneiden
        }
      });
      f.addEventListener('focus', () => { if (!f.fehler) f.fest = tarif(datum())[k]; requestAnimationFrame(() => f.select()); });   // Tippen ersetzt den Wert
      f.addEventListener('change', () => {                                          // nur dieses Feld ordnen: Falsches in anderen bleibt mit seiner Meldung stehen
        if (f.fehler) { melden(k, f.fehler); return; }
        const x = f.fest = tarif(datum())[k];
        f.value = ZEITEN.includes(k) ? schreibeZeiten(x) : schreibePreis(x);
        melden(k, '');
        zeigeStand();
      });
      f.addEventListener('blur', () => setTimeout(pruefePaare));
    };
    PREISE.forEach(k => eingabe(k, lesePreis));
    ZEITEN.forEach(k => eingabe(k, leseZeiten));
    quartale.forEach(x => x.addEventListener('change', () => {
      const { st, ht, nt, htz, ntz } = tarif(datum());
      eigen = { st, ht, nt, htz, ntz, q: quartale.filter(y => y.checked).map(y => +y.dataset.q) };
      uebernimm();
    }));
    zeige();
    return zeige;
  }
  return { starte, gemerkt, ungueltig: () => wahl === 'eigen' && falsch(), abstand, vorlage, leseZeiten, schreibeZeiten, setze: (w, e) => { wahl = w; if (e) eigen = e; }, NETZE };
})();
