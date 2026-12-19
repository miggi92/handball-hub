# Festspielen-Einbindung

- Regeln: `shared/festspielen.js` = Kopie von `miggi92/Festspielen/shared/festspielen.js` (Kopfkommentar markiert das).
  Bei Regeländerungen **dort** ändern, testen (`npm test` im Festspielen-Repo) und die Datei hierher kopieren.
  Typen dazu: `shared/festspielen.d.ts`.
- Daten: `GET /api/festspielen` reicht `https://miggi92.github.io/Festspielen/data/data.json` durch
  (alle 3 h von der Festspielen-Action aktualisiert). Lokal kann `NUXT_FESTSPIELEN_DATA_URL` auf
  `../Festspielen/public/data/data.json` zeigen.
- Abdeckung: Vereine des Bezirks Neckar-Franken (+ extraDistricts), Frauen + wA/wB. Andere Vereine → Hinweis in der UI.
- Trainerbank-Mehrwert: Spielerinfo „U21“ überschreibt den Status zu „frei (U21 – spielt sich nicht fest)“.
- Vereinsname: `parseTeam(Kurzname).club` – identisch in beiden Projekten, daher passt die Zuordnung direkt.
- Möglicher nächster Schritt: Festspielen-Parser um Tore/7m/Strafen erweitern, dann könnte Trainerbank für
  Bezirksvereine ganz auf dessen Daten aufsetzen (oder umgekehrt: Festspielen nutzt `shared/h4a` von hier).
