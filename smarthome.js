// Smart-Home-Seite: setzt den eigenen Aufschlag und die Netzentgelte (netz.js) in die Vorlagen ein und kopiert sie. Beides gilt auch auf der
// Startseite (app.js).
'use strict';
(() => {
  const MWST = 1.19, feld = document.getElementById('aufschlag');
  const lese = s => {                                                // wie leseAufschlag in app.js
    const x = /^\s*\d+([.,]\d*)?\s*(ct)?\s*$/i.test(s) ? Math.round(parseFloat(s.replace(',', '.')) * 10) / 10 : NaN;
    return x <= 100 ? x : null;
  };
  let aufschlag = 19, eigen = false;                                 // eigen: selbst eingetragen, hier oder auf der Startseite
  try { const a = lese(localStorage.getItem('aufschlag') || ''); if (a != null) { aufschlag = a; eigen = true; } } catch (e) { /* Speicher gesperrt */ }
  let dauer = 3;                                                     // Stunden, eingestellt auf der Startseite
  const leseDauer = () => { try { const l = parseInt(localStorage.getItem('dauer'), 10); dauer = l >= 1 && l <= 12 ? l : 3; } catch (e) { /* Speicher gesperrt */ } };
  const melden = text => { feld.setAttribute('aria-invalid', String(!!text)); document.getElementById('aufschlag-fehler').textContent = text; };
  const zeige = () => { feld.value = aufschlag.toFixed(1).replace('.', ','); document.getElementById('vorgabe').hidden = eigen; melden(''); };
  // Vorlagen bleiben lange im Einsatz: Ab Mitte Dezember gilt das Preisblatt des neuen Jahres
  const tag = () => new Date(Date.now() + 17 * 864e5).toISOString().slice(0, 10);
  const setze = () => {
    leseDauer();
    const v = NETZ.vorlage(aufschlag, tag());
    const werte = { brutto: aufschlag.toFixed(1), netto: (aufschlag / 100 / MWST).toFixed(4), zonen: v.zonen, monate: v.monate, stunden: dauer, dauer: dauer === 1 ? 'Stunde' : `${dauer} Stunden` };
    document.querySelectorAll('[data-wert]').forEach(x => { const w = x.dataset.wert === 'evcc' ? v.evcc(+x.dataset.ein) : String(werte[x.dataset.wert]); if (x.dataset.wert === 'evcc') x.previousElementSibling.textContent = w.slice(0, 1); x.textContent = x.dataset.wert === 'evcc' ? w.slice(1) : w; });
  };
  let bestaetigt = aufschlag;                                        // gilt, solange Falsches im Feld steht
  feld.addEventListener('input', () => {
    const x = lese(feld.value);
    if (x != null) { melden(''); eigen = document.getElementById('vorgabe').hidden = true; }
    aufschlag = x ?? bestaetigt;
    setze();
    try { if (eigen) localStorage.setItem('aufschlag', String(aufschlag)); } catch (e) { /* Speicher gesperrt */ }
  });
  feld.addEventListener('focus', () => { if (lese(feld.value) != null) bestaetigt = aufschlag; requestAnimationFrame(() => feld.select()); });
  feld.addEventListener('change', () => { if (lese(feld.value) != null) { bestaetigt = aufschlag; zeige(); } else melden('Zahl von 0 bis 100'); });
  zeige();
  const zeigeNetz = NETZ.starte(tag, setze);
  let werte = '';
  addEventListener('pagehide', () => { werte = NETZ.gemerkt(); });
  addEventListener('pageshow', ev => { if (ev.persisted && NETZ.gemerkt() !== werte) location.reload(); else if (ev.persisted) setTimeout(() => { zeige(); zeigeNetz(); setze(); }, 0); });   // Safari leert die Felder bei „Zurück“
  document.getElementById('netz').hidden = false;
  setze();

  const kopiere = async pre => {
    try { await navigator.clipboard.writeText(pre.textContent); return true; } catch (e) { /* ohne HTTPS oder ohne Erlaubnis: über die Auswahl */ }
    const wahl = getSelection(), bereich = document.createRange();
    bereich.selectNodeContents(pre);
    wahl.removeAllRanges();
    wahl.addRange(bereich);
    return document.execCommand('copy');                             // gelingt es nicht, bleibt der Text ausgewählt
  };
  const ansage = document.getElementById('ansage');
  document.querySelectorAll('.vorlage .kopie').forEach(k => {
    let uhr = 0;
    k.hidden = false;
    k.addEventListener('click', async () => {
      const text = await kopiere(k.parentElement.querySelector('pre')) ? 'Kopiert' : 'Markiert';
      k.textContent = ansage.textContent = text;
      clearTimeout(uhr);
      uhr = setTimeout(() => { k.textContent = 'Kopieren'; ansage.textContent = ''; }, 2000);
    });
  });
  document.querySelectorAll('.vorlage .alles').forEach(k => {           // lange Vorlagen ausklappen
    const name = k.textContent;
    k.hidden = false; k.parentElement.classList.add('lang');
    k.addEventListener('click', () => {
      const offen = k.parentElement.classList.toggle('offen');
      k.setAttribute('aria-expanded', String(offen));
      k.textContent = offen ? 'Weniger zeigen' : name;
      if (!offen) k.parentElement.scrollIntoView({ block: 'nearest' });
    });
  });
  document.querySelectorAll('[data-nur-mit-skript]').forEach(x => { x.hidden = false; });
})();
