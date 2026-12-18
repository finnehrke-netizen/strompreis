// Smart-Home-Seite: setzt den eigenen Aufschlag und die Netzentgelte (netz.js) in die Vorlagen ein und kopiert sie. Beides gilt auch auf der
// Startseite (app.js).
'use strict';
(() => {
  const MWST = 1.19, feld = document.getElementById('aufschlag');
  const lese = s => {                                                // wie leseAufschlag in app.js
    const x = /^\s*\d+([.,]\d+)?\s*$/.test(s) ? Math.round(parseFloat(s.replace(',', '.')) * 10) / 10 : NaN;
    return x <= 100 ? x : null;
  };
  let aufschlag = 19;
  try { const a = lese(localStorage.getItem('aufschlag') || ''); if (a != null) aufschlag = a; } catch (e) { /* Speicher gesperrt */ }
  const zeige = () => { feld.value = aufschlag.toFixed(1).replace('.', ','); feld.removeAttribute('aria-invalid'); };
  // Vorlagen bleiben lange im Einsatz: Ab Mitte Dezember gilt das Preisblatt des neuen Jahres
  const tag = () => new Date(Date.now() + 17 * 864e5).toISOString().slice(0, 10);
  const setze = () => {
    const v = NETZ.vorlage(aufschlag, tag());
    const werte = { brutto: aufschlag.toFixed(1), netto: (aufschlag / 100 / MWST).toFixed(4), zonen: v.zonen, monate: v.monate };
    document.querySelectorAll('[data-wert]').forEach(x => { x.textContent = x.dataset.wert === 'evcc' ? v.evcc(+x.dataset.ein) : werte[x.dataset.wert]; });
  };
  feld.addEventListener('input', () => {
    const x = lese(feld.value);
    feld.setAttribute('aria-invalid', String(x == null));
    if (x == null) return;
    aufschlag = x;
    setze();
    try { localStorage.setItem('aufschlag', String(x)); } catch (e) { /* Speicher gesperrt */ }
  });
  feld.addEventListener('change', zeige);
  zeige();
  NETZ.starte(tag, setze);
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
  document.querySelectorAll('.vorlage button').forEach(k => {
    let uhr = 0;
    k.hidden = false;
    k.addEventListener('click', async () => {
      const text = await kopiere(k.parentElement.querySelector('pre')) ? 'Kopiert' : 'Markiert';
      k.textContent = ansage.textContent = text;
      clearTimeout(uhr);
      uhr = setTimeout(() => { k.textContent = 'Kopieren'; ansage.textContent = ''; }, 2000);
    });
  });
  document.querySelectorAll('[data-nur-mit-skript]').forEach(x => { x.hidden = false; });
})();
