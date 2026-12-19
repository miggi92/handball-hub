# Datenquelle handball4all (h4a)

Öffentlich, ohne Schlüssel. Wir sind höflich: Caching, max. 4 parallele Berichts-Downloads, User-Agent `Trainerbank/1.0`.

## JSON-Schnittstelle `https://spo.handball4all.de/service/if_g_json.php`
Antwort ist immer ein Array mit einem Objekt `{ header, menu, head, content, error }`.
Erlaubte Kommandos laut Fehlermeldung: `po, pcu, pgy, ps, cs, gs, gi, refSL` (`pt` u. a. sind gesperrt).

| Aufruf | Liefert |
| --- | --- |
| `cmd=po&og=216` | Ligen des Verbands (`content.classes[]`: `gClassID`, `gClassSname`, `gClassLname`, `gClassGender`, `gClassAGsDesc`), im `menu.org.list` die Bezirke (`231` Neckar-Franken …) |
| `cmd=po&og=216&o=231` | Ligen eines Bezirks |
| `cmd=ps&og=216&cl=<gClassID>&ca=1` | Spielplan (`content.futureGames.games[]` enthält bei `ca=1` **alle** Spiele), Tabelle (`content.score[]`), `teamsList` |

Spiel-Felder (Auszug): `gID`, `sGID` (Bericht; `0` = keiner), `gNo`, `gDate` (`20.09.26`), `gTime`, `gWDay`,
`gHomeTeam`/`gGuestTeam` (**Kurznamen**), `gHomeGoals`/`gGuestGoals` (`" "` wenn offen), `gHomeGoals_1` (Halbzeit),
`gGymnasiumName/Street/Postal/Town`, `gComment`.
Tabellen-Felder: `tabScore` (Platz), `tabTeamID`, `tabTeamname` (**Langname**), `numPlayedGames`, `numWonGames`,
`numEqualGames`, `numLostGames`, `numGoalsShot`, `numGoalsGot`, `pointsPlus`, `pointsMinus`.
`og=216` = Baden-Württembergischer HV. Weitere Verbände: `app/app.config.ts → trainerbank.verbaende`.

### Stolperfalle Teamnamen
Spielplan nutzt Kurznamen („TSV Hardth.“, „SU Neckarsulm 3“, „Bottwar SG 2“), die Tabelle Langnamen
(„TSV Hardthausen“, „Sport-Union Neckarsulm 3“, „TV 1895 Flein 2“). `TeamNameMatcher`: Wörter als Präfix,
Initialen („SU“ ↔ „Sport-Union“), Mannschaftsnummer muss passen, Jahreszahlen werden ignoriert,
ein übrig gebliebenes Paar wird zugeordnet. **Wir speichern immer den Kurznamen** (der steht auch in den Berichten).

## Spielbericht-PDF `https://spo.handball4all.de/misc/sboPublicReports.php?sGID=<sGID>`
Text mit `unpdf` (`extractText`, `mergePages: true`). Aufbau:

**Seite 1 – Spieldaten**
```
Spielort BUchsBAchtalHalle in Hardthausen (1068)
Endstand 22:40 (9:17) , Sieger TV Mosbach Zuschauer: 30
```
**Seite 2 – Mannschaftslisten** (Kopf endet mit der Zeile `Strafe`)
```
Heim: TB Richen                      ← Langname
Nr. Name Jahrgang M R Tore … Strafe
8 Fiona Muster 2 1/0                ← Nr, Name, Tore, 7m-Versuche/7m-Tore
29 Emma Beispiel 39:01             ← Zeiten = Strafen (Spalten nicht eindeutig → nicht auswerten)
A N.N. N.N.                          ← Offizielle A–E (N.N. = leer)
Gast: Handballregion Bottwar SG 2
```
Jahrgang ist in öffentlichen Berichten leer.

**Seite 3+ – Spielverlauf**
```
Zeit Spielzeit Spielstand Aktion
11:18:17 01:45 0:1 Tor durch Emma Muster (4, Bottwar SG 2)
11:27:37 10:51 7m, KEIN Tor durch Marlene Muster (9, TB Richen)
11:37:19 18:32 7:11 7m-Tor durch Leah Muster (24, Bottwar SG 2)
11:23:32 06:49 Verwarnung für Hanna Muster (54, Bottwar SG 2)
12:12:00 39:01 2-min Strafe für Emma Muster (29, Bottwar SG 2)
17:54:19 46:40 Disqualifikation für Vali Muster (2, SU Neckarsulm 3)
11:30:00 13:07 Auszeit TB Richen
11:40:00 25:00 Verwarnung für Offizieller B, TSV Hardth.
```
- Teamname im Verlauf = Kurzname aus dem Spielplan (bei Auszeiten teils Langname) → `EventParser` ordnet zu über
  übergebene Kurznamen, Kader (Nr + Name), „endet auf“-Vergleich, zuletzt über die Spielstandänderung.
- Ereignistypen in 25 Berichten: Tor, 7m-Tor, 7m KEIN Tor, Verwarnung, 2-min Strafe, Disqualifikation, Auszeit.
  Unbekanntes landet als `type: 'other'` mit `raw`.
- Bei Parser-Änderungen `ReportStore.PARSER_VERSION` erhöhen → gecachte Berichte werden neu geparst.

## Testdaten
`tests/fixtures/report.txt` ist ein **anonymisierter** Bericht im echten Format. Keine echten Spielernamen ins Repo.
