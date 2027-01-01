# Spielzüge (Taktiktafel)

Ziel: Ein Spielzug entsteht am Handy durch Antippen. Ansagen, Name und sinnvolle Zielpositionen kommen von der App.

## Datenmodell (`shared/plays/types.ts`)
- Ein Spielzug ist eine Liste von Schritten. Schritt 0 = Startaufstellung.
- `p`: Position jeder Figur am Ende des Schritts, in Metern wie bei den Wurfbildern (x −10 … +10, y = Abstand zur Torlinie).
  `LA … KM` Angriff, `D1 … D6` Abwehr (nur bei der gewählten Formation), `TW` Torwart.
- `b`: Ball bei einem Angreifer, `'tor'` oder freie Koordinate.
- `c`: Bögen je Figur als Abstand der Wegmitte von der geraden Linie; fehlt = gerade. Ansagen hängen nur an Start und Ziel.
- `n`: eigene Ansage. Leer = automatisch. Automatische Texte werden **nie gespeichert**, sonst veralten sie beim Ändern.
- `name: null` = automatischer Name.

## Klassen (`shared/plays/`, Tests in `tests/plays.test.ts`)
| Klasse | Aufgabe |
| --- | --- |
| `PlayFormations` | Startaufstellungen gegen 6:0, 5:1, 3:2:1, ohne Abwehr |
| `PlaySteps` | Bearbeiten ohne Seiteneffekte; spätere Schritte ziehen mit, solange die Figur dort gleich steht; `act` legt bei Bedarf selbst einen Schritt an |
| `PlayReader` | erkennt aus zwei Schritten, was passiert (Kreuzung mit/ohne Ball, Einlaufen, Sperre, Stoßen, Pass, Wurf …) |
| `PlayNarrator` | formuliert Ansage und Name, erkennt den Jugo |
| `PlayAdvisor` | Aktionen für eine angetippte Figur samt Zielposition (freie Lücken, Mitspieler, Ball) |
| `PlayPath` | Laufweg gerade oder als Bogen: Punkt unterwegs, Pfeil, Bogen durch einen gezogenen Punkt |
| `PlayTemplates` | Standardspielzüge zum Übernehmen, für links aufgeschrieben |
| `PlaySides` | links/rechts: spiegeln (auch eigene Texte), Seite erkennen, Ansicht wählen |
| `PlayText` | Kopieren/Einfügen als Text (`TRAINERBANK-SPIELZUG {…}`), prüft Eingefügtes streng |

**Jugo** (auch Leerkreuz, leeres Kreuzen) = A passt zu C, B kreuzt ohne Ball hinter A, C spielt auf B zurück.
Die Weiterspiel-Varianten (direkt auf Mitte, Parallelpass, Kreisanspiel) folgen Beschreibungen auf handballtraining.de und handball-uebungen.de. Die Vorlage stammt aus einem Spielzug des Trainers.
**Hoher Einläufer** = Außen kommt hinter dem Rückraum hoch und läuft von dort ein. Dafür ist die Tafel bis 17 m ab Torlinie nutzbar (`PlaySteps.DEPTH`).

Die übrigen Standardspielzüge sind gängige Grundformen mit beschreibenden Namen (Bezeichnungen sind je Verein verschieden).
Neuer Standardspielzug: Eintrag in `PlayTemplates.LIST`; die Tests prüfen Ansagen, Abstände und Spiegelung mit.

Die Schwellen (ab wann eine Bewegung „stoßen" oder „nach links" heißt) sind Faustregeln in `PlayReader`. Neue Aktionen brauchen
einen Ereignistyp dort, einen Text im `PlayNarrator` und meist einen Vorschlag im `PlayAdvisor`.

## Oberfläche
- `/teams/:id/spielzuege` Liste, `/teams/:id/spielzuege/:playId` Tafel (`PlayEditor`, `PlayCourt`, `usePlayPlayer`).
- Antippen = auswählen, Vorschlag antippen (Feld oder Knopf) = ausführen, ziehen = freier Laufweg, Ball ziehen = Pass, Tor = Wurf, Punkt auf dem Laufweg ziehen = Bogen.
- Änderungen speichern sich gebündelt von selbst (1 s, beim Verlassen sofort); auch offline über die Warteschlange.

## Links und rechts
Ein Spielzug wird einmal angelegt; beim Anschauen schaltet man zwischen links und rechts um, auch Spieler:innen.
Die andere Seite ist gespiegelt und wird nicht gespeichert, Änderungen gelten für beide Seiten. Nur wenn eine Seite anders
läuft, bekommt sie über „… anders spielen" eine eigene Version (`otherSteps`, Spalte `other_steps`, Migration
`20270101150000_plays_other_side.sql`). Fehlt die Spalte, geht alles außer dem Speichern eigener Versionen.

## Rechte
Alle Mitglieder sehen die Spielzüge, Trainer:in und Co-Trainer:innen bearbeiten sie (`TeamAccess.editPlays`, RLS in der Tabelle `plays`).
Ohne die Migration `20270101100000_plays.sql` zeigt die Seite einen Hinweis, der Rest der App läuft weiter.
