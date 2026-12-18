// Meldet den Aufruf an GoatCounter: nur Seite, Titel und verweisende Seite. Keine Cookies, keine Gerätedaten.
'use strict';
(() => {
  const ziel = document.currentScript.dataset.ziel;
  if (/^(localhost$|127\.|\[::1\])/.test(location.hostname) || navigator.webdriver) return;   // eigene Vorschau und Testprogramme nicht zählen
  const zaehle = () => {
    let von = '';
    try { if (new URL(document.referrer).host !== location.host) von = document.referrer; } catch { /* ohne verweisende Seite */ }
    const url = ziel + '?' + new URLSearchParams({ p: location.pathname, t: document.title, r: von, rnd: Math.random().toString(36).slice(2, 8) });
    if (!navigator.sendBeacon || !navigator.sendBeacon(url)) fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true }).catch(() => {});
  };
  // Vorab geladene Seiten zählen erst, wenn sie jemand wirklich öffnet
  if (document.prerendering) document.addEventListener('prerenderingchange', zaehle, { once: true });
  else zaehle();
})();
