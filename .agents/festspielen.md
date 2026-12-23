# Festspielen-Einbindung

- Regeln: `shared/festspielen.js` = Kopie von `miggi92/Festspielen/shared/festspielen.js` (Kopfkommentar markiert das).
  Bei Regeländerungen **dort** ändern, testen (`npm test` im Festspielen-Repo) und die Datei hierher kopieren.
  Typen dazu: `shared/festspielen.d.ts`.
- **Klasse zuerst:** Männer und Frauen eines Vereins heißen gleich („TV Flein“) und werden nie gemischt. `LeagueClass`
  liest sie aus dem Anfang des Liga-Kürzels: `M-`/`mA-`/`mB-` = Männer, `F-`/`wA-`/`wB-` = Frauen. C-Jugend und jünger,
  Ü32 (`M32-`) und gemischte Ligen (`gE-`) zählen nicht.
- Daten Frauen: `https://miggi92.github.io/Festspielen/data/` – `index.json` (Bezirke, Vereine, `clubDistricts`) und
  `d-<bezirk>.json` (Spiele mit Kadern; alle 3 h von der Festspielen-Action aktualisiert). Die frühere `data.json` gibt es
  nicht mehr. Lokal kann `NUXT_FESTSPIELEN_DATA_URL` auf `../Festspielen/public/data` zeigen.
- Daten Männer: enthält das Festspielen-Projekt nicht. `FestspielenSource.men` lädt die M-/mA-/mB-Ligen des Verbands und der
  Bezirke des Vereins (aus `clubDistricts`) und die Berichte der eigenen Spiele über `ReportStore`.
  Erster Abruf eines Vereins ~20 s, danach sofort: `FestspielenStore` hält das Ergebnis dauerhaft in `festspielen_cache`.
  Älter als 30 min → Antwort mit `stale: true`, die App zeigt den Stand sofort und holt mit `fresh=1` den neuen (~2 s: nur die
  Ligen, in denen der Verein spielt; einmal am Tag werden wieder alle durchsucht).
  Fällt eine Liga aus, gibt es einen Fehler statt eines falschen Status; fehlende Berichte zeigt die UI als Hinweis.
- Die Regeldatei kennt nur `F/wA/wB`. `ClubFestspielen` bildet die männlichen Klassen darauf ab und schreibt die Texte um –
  so bleibt die Kopie unverändert.
- Abdeckung: ganzer BWHV. Vereine ohne Mannschaft in der Klasse → Hinweis in der UI.
- Trainerbank-Mehrwert: Spielerinfo „U21“ überschreibt den Status zu „frei (U21 – spielt sich nicht fest)“.
- Vereinsname: `parseTeam(Kurzname).club` – identisch in beiden Projekten, daher passt die Zuordnung direkt.
- Möglicher nächster Schritt: Festspielen-Parser um Tore/7m/Strafen erweitern, dann könnte Trainerbank für
  Bezirksvereine ganz auf dessen Daten aufsetzen (oder umgekehrt: Festspielen nutzt `shared/h4a` von hier).
