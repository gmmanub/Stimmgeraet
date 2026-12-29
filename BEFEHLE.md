# Befehlssprache der Gitarren-App

**Version 1** (14.11.2026, ergänzt um Abspielen) · gilt für Sprechen und für Befehlsblöcke (Knopf „abc“, kommt mit Version 2)

Diese Datei ist die einzige Quelle für die Befehle. Ein Chat, der einen Befehlsblock schreibt, liest nur diese Datei.
Die App versteht feste Befehle, keine freie Sprache und keine KI. Ändert sich die Sprache, steigt die Versionsnummer.

## Befehlsblock (für den abc-Knopf)
- Erste Zeile: `befehle v1`. Passt die Version nicht zur App, meldet sie „Block für Befehle v1, App kann v…“.
- Danach **ein Befehl pro Zeile**. Leere Zeilen und Zeilen, die mit `#` beginnen, werden übersprungen.
- Die App prüft vorher jede Zeile (✓/✗ mit kurzem Grund). „Ausführen“ ist ein einziger Rückgängig-Schritt.
- Beim Sprechen dasselbe in einem Satz; mehrere Befehle mit „und dann“.

```
befehle v1
# Strophe mit Lauf
Strophe: G 6, Em 2, mal 3
Refrain: Asus2 4, D/F# 4, G 2, D 2, Em 4, mal 2
Ablauf: Strophe, Refrain
Takt 4, 1 B-Saite: 3, Slide 5, 3, 1, Pull-off 0
Takt 1 bis 2 kopieren nach Takt 9
```

## Schreibweisen
- **Stelle:** `Takt 4` (ganzer Takt) · `Takt 4, 2` (Zählzeit 2) · `Takt 4, 2+` oder `2 und` (Achtel) · `2e` / `2a` (Sechzehntel) · `Takt 4, 2 bis 3` · `Takt 1 bis 3` · `Takt 1 und 2`. Zwischen Takt und Zählzeit dürfen Saite, Akkordname, `Akkord` oder `von` stehen.
- **Saiten:** `E-Saite` = hohe e · `tiefe E-Saite` · `A-Saite` · `D-Saite` · `G-Saite` · `B-Saite` (H geht auch) · `zweite Saite` usw.
- **Akkorde geschrieben:** `G`, `Em`, `Am7`, `Cmaj7`, `Asus2`, `Esus4`, `Cadd9`, `D/F#`, `Bb`, `F#m` (B statt H; `H` wird als B gelesen).
- **Akkorde gesprochen:** `E-Moll`, `A sus 2`, `C add 9`, `C Major 7`, `D über Fis`, `Fis-Moll`.
- **Spieltechnik:** `Slide`, `Hammer-on`, `Pull-off` (englisch), `Anschlag`.
- Füllwörter („bitte“, „mal“, „mir“) und typische Verhörer (Seite/Saite, Tag/Takt, Pullover/Pull-off …) versteht die App.

## Ablauf (neu in v1)
- **Teil festlegen:** `Strophe: G 6, Em 2, mal 3` – die Zahl hinter dem Akkord zählt **Schläge** (Zählzeiten 1 2 3 4 im 4/4). `G 6` = G auf 1 2 3 4 1 2, dann der nächste Akkord. Ganze Takte: `G 2 Takte`.
- Wiederholung: `mal 3`, `3 mal`, `x3` oder `dreimal`. Zusammengeschrieben geht auch: `Strophe G6 Em2 x3` (`G7`/`Cadd9` bleiben Akkorde).
- **Teile:** Strophe, Refrain (auch Chorus), Pre-Chorus, Bridge, Intro, Outro, Solo, Zwischenteil, Teil A/B/C.
- **Reihenfolge:** `Ablauf: Strophe, Refrain, Strophe, Refrain` (aus gemerkten Teilen; `Refrain zweimal` geht auch). Ohne eigene Reihenfolge gelten die Teile in der angesagten Folge.
- `Ablauf aus` · `Ablauf an`.
- Der Ablauf wird gemerkt (auch im Mitschnitt) und gleich auf die letzte Aufnahme angewendet. Die Erkennung bestimmt dann nur noch, **wann** gewechselt wird. Der Ablauf ist verbindlich: Spielst du anders, wird die Stelle bernsteinfarben markiert („bitte drüberschauen“), der Ablauf bleibt.
- Passt der Ablauf nicht zur Aufnahme, bleiben die Akkorde unverändert. Ein halb verstandener Befehl ändert nichts.

## Auswählen
- `Takt 3 bis 5 markieren` → Edit-Modus an, Takte gewählt. Befehle ohne Stelle wirken danach auf die Markierung.
- **Alles:** `alles markieren` · `alles auswählen` · `alle Takte markieren` · `das ganze Stück / Lied markieren`. „Alles“ geht auch bei Kopieren/Löschen (`alles nach Takt 9 kopieren`; `alles löschen` fragt vorher nach). `Takt 4 alle Töne löschen` bleibt in Takt 4.
- **Bis zum Ende:** `Takt 3 bis zum Ende` · `Takt 3 bis Schluss`.
- **Auswahl aufheben:** `Markierung weg` · `Markierung(en) aufheben` · `keine Markierung(en) mehr` · `Auswahl weg/aufheben` · `alles abwählen` · `wähle alles ab` · `nichts mehr markiert` · `hebe die Markierung auf`.
- **Bernstein-Hinweise („bitte drüberschauen“) entfernen:** `Hinweise weg` (im Menü: „Markierungen weg“).
- Per Finger: Knopf **„Alle“** in der Edit-Leiste (bei allem gewählt: „Keine“).

## Löschen
- `Takt 4 löschen` · `Takt 4, 2 bis 3 löschen` · `Takt 4 Töne löschen` (nur Einzeltöne) · `Takt 4 B-Saite löschen` · `Takt 4 Akkord löschen`.
- Ohne Stelle: das Markierte bzw. das Angetippte.

## Kopieren, Verschieben
- `Takt 1 bis 2 kopieren nach Takt 9` · `Takt 4 verschieben nach Takt 12, 3` · `Takt 1, 2 G auf die 1 schieben` (nur der Akkord, im selben Takt).
- `… kopieren auf alle ähnlichen` → Vorschlag (blau gestrichelt), dann „Übernehmen“.
- Ohne Quelle: das Markierte.

## Verbundene Takte (2.6)
- `Takt 5 bis 8 ist wie Takt 1 bis 4` · `… ist genau dasselbe wie …` · `… ist das Gleiche wie …` · `… sind genauso wie …` · `… soll genau so sein wie …` · `Verbinde Takt 5 bis 8 mit Takt 1 bis 4`. Es gilt der Inhalt der **zuletzt** genannten Takte. Ohne Ziel: die markierten Takte (`gleich wie Takt 1`).
- Nur ein Takt als Vorlage genannt (`Takt 5 bis 8 ist wie Takt 1`): die App fragt zurück. Verschieden viele Takte: Erklärung, nichts wird geändert.
- Nach einer Korrektur: `übernehmen` · `ja` · `auch dort` · `überall` oder `nur hier` · `nein` · `so lassen`.
- `Verbindung von Takt 5 lösen` · `Takt 5 bis 8 Verbindung entfernen` · `alle Verbindungen lösen`.

## Akkorde setzen
- `Takt 5, 3 Em` – Akkord an der Stelle.
- `Takt 5, 3 bis 6, 1 Em` – gilt dort, andere Akkorde in dem Bereich fallen weg.
- Ohne Stelle: der angetippte Akkord wird geändert.

## Töne setzen
- `Takt 3, 2+ B-Saite Bund 3` – ein Ton.
- `Takt 4, 1 B-Saite: 3, Slide 5, 3, 1, Pull-off 0` – Tonfolge; die App legt sie auf die gehörten Anschläge (sonst Achtel).
- Nach Antippen eines Tons: `Bund 5` · `G-Saite` · `Slide` · `Hammer-on` · `Pull-off` · `Anschlag`.

## Abspielen
- **Start:** `Play` · `spiel` · `spiel ab` · `abspielen` · `los` · `weiter` · `anhören`. Ohne Ort: ab markierten Takten, sonst ab der Stoppstelle, sonst von Anfang an.
- **Mit Ort:** `Play ab Takt 4` · `ab Takt 4 abspielen` · `spiel von Takt 2` · `Takt 3 bis 5 abspielen` (hält am Ende an) · `nur Takt 3 abspielen` · `spiel das Markierte`.
- **Von vorne:** `von vorne` · `nochmal abspielen` · `zurück zum Anfang`.
- **Liedteile** (stehen im Blatt, sobald ein Ablauf angesagt ist): `spiel Strophe 2` · `spiel die Bridge` · `spiel den Refrain` (= Refrain 1) · `zweite Strophe` · `spiel den zweiten Durchlauf von Refrain 2` · `Strophe 1, dritter Durchgang abspielen`.
- **Stopp:** `Stopp` · `Pause` · `halt` · `anhalten`.
- Solange zugehört wird, pausiert die Wiedergabe; danach geht es weiter (bzw. dorthin, wo der Befehl hinwill).
- **Loop:** `Takt 3 bis 5 loopen` · `Loop Takt 3 bis 5` · `Takt 3 bis 5 in Schleife abspielen` · `spiel Takt 2 bis 4 immer wieder` · `Refrain 1 loopen` · `Loop das Markierte` · `Loop` (= den letzten Loop wieder) · `Loop aus` / `Schleife beenden` (spielt weiter). Pause behält den Loop, Springen außerhalb beendet ihn.
- **Tempo** (Tonhöhe bleibt): `langsamer` · `schneller` (je 5 %) · `Tempo 75 Prozent` · `75 Prozent` · `langsamer 60` · `halbes Tempo` · `normales Tempo`. Per Finger: Play gedrückt halten.

## Hinweise, Ausrichten, Schieben, Einfügen
- `nächster Hinweis` · `vorheriger Hinweis` (springt zur Bernstein-Stelle und öffnet sie).
- `Takt 3 ausrichten` · `alles ausrichten` · `ausrichten` (das Markierte) · `quantisieren`.
- `Takt 2 einen Schlag später` · `ein Achtel früher` · `Takt 4 zwei Sechzehntel später` (ohne Stelle: das Markierte bzw. Angetippte).
- `Takt 1 bis 2 kopieren` (ohne Ziel = Zwischenablage) → `einfügen bei Takt 9` · `einfügen bei Takt 9, 3`.

## Ansicht und Einstellungen
- `Edit an` · `Edit aus` · `fertig`.
- `geh zu Takt 12` · `zeig mir Takt 3` (beim Abspielen: dorthin springen).
- `Zoom rein` · `Zoom raus` · `Zoom normal` · `Wellenform an/aus`.
- **Bereich wechseln (2.13):** `Play öffnen` · `nach Play wechseln` · `rüber ins Play`, genauso mit `Edit` und `Tune`. Die alten Namen gehen weiter. `Play` allein spielt ab, `Edit an` schaltet das Bearbeiten ein.
- `Tune` · `Stimmgerät` (auch `Tuner`, `Gitarre stimmen`) · `Klick lauter/leiser` · `Klick 40 Prozent` (auch `Metronom …`).
- `Spielweise Zupfen` · `Spielweise Strummen` · `Spielweise Strummen mit Melodie`.
- `Metronom an` · `Metronom aus`.
- `mit Klang speichern` · `speichern` · `Hilfe` (So geht’s) · `Was kann ich sagen?` (Sprachbefehle) · `letzte Sitzung wiederherstellen`.
- `Stücke` / `Stückliste` / `Stück wechseln` (Stücke-Fenster) · `neues Stück` / `neues Lied anfangen`.
- `alles sichern` · `Sicherung erstellen` · `Backup` (öffnet die Datensicherung und packt; zum Ablegen einmal tippen) · `Sicherung laden` (öffnet die Datensicherung). Gilt auch in der Band.
- **Löschen per Sprache fragt immer nach.**

## Sonstiges
- `Rückgängig` · `zurück` · `dreimal rückgängig` · `letzten Schritt zurück`.
- `Wiederholen` (= wiederherstellen; zum erneuten Abspielen: `nochmal abspielen`).

## Noch nicht in v1 (geplant)
- **Punch-in:** `ab Takt 12 neu` · `ab Takt 12 neu aufnehmen` (Einzähler mit Klicks direkt vor der Stelle, ab dort ersetzen; kommt mit Version 2).
- Bestimmter Griff (`Griff x57765`), mehrere Töne gleichzeitig (`zusammen`), Griff halten und einzelne Saiten anschlagen.

# Version 2 – für Band-Stücke (21.12.2026)

Gilt im Bereich **Band** (`js/band-block.js`). Der „abc“-Knopf der Akkord-Ansicht ist noch nicht gebaut.

Für Band-Stücke: Der Block kommt aus einem Chat (Akkorde, Ablauf und Text stehen fest), die Aufnahme liefert die Zeiten. Alles aus v1 gilt weiter, soweit hier nichts anderes steht. Erste Zeile: `befehle v2`.

```
befehle v2
Titel: Beispielsong
Tempo: 66
Taktart: 4/4
Kapo: 2
Akkorde: Griff
Intro: G 2, Em/A 2, Cadd9 2, G 1, D 1, mal 2
Strophe: Em9 4, C2 4, mal 3, Em9 4, C2 2
Refrain: C2 2, G 4, D 2 Takte
Outro: G 4, Pause 4
Ablauf: Intro, Strophe, Refrain, Strophe, Refrain, Outro
Text Strophe 1: [Em9]Erste Zeile vom [C2]Lied / [Em9]zweite Zeile vom [C2]Lied / [Em9]dritte Zeile vom [C2]Lied / [Em9]vierte Zeile vom [C2]Lied
Griff C2: 870080
Griff Em/A: x02033
```

## Kopf
- `Titel:` · `Tempo:` (Schläge pro Minute) · `Taktart:` · `Kapo:` (0 = ohne).
- `Akkorde: klingend` oder `Akkorde: Griff` (Griffe mit Kapo; klingend = Griff + Kapo).
- `?` statt einer Zahl = offen (`Tempo: ?`, `G ?`, `G 4?`). `G ?` zählt als ein Takt. Alles mit `?` ist im Blatt bernstein.

## Teile
- Die Zahl zählt Schläge. **Zwischen Akkord und Zahl steht immer ein Leerzeichen** (`C2 4`). Die Kurzform `Em2` aus v1 gilt in v2 nicht, sonst wäre `C2` zweideutig.
- `mal 3` wiederholt alles davor seit dem letzten `mal`; danach dürfen weitere Akkorde folgen (`Em9 4, C2 4, mal 3, Em9 4, C2 2`).
- `Pause 4` = Schläge ohne Akkord.
- **Ein Durchgang ist anders (seit App 2.7):** `Strophe 2: Em9 4, G 4, …` gilt nur für den zweiten Durchgang, `Strophe:` für alle übrigen. Der Text (`Text Strophe 2`) richtet sich nach dieser Zeile. Die App schreibt solche Zeilen selbst, wenn du in Akkorde „Nur hier“ wählst.
- Ein Teil darf mitten im Takt beginnen (Auftakt); Taktstriche zählen durch das ganze Stück.
- Auch eigene Akkordnamen sind erlaubt (`C2`, `A9sus`, `D11/A`, `Em/A`), wenn es eine `Griff`-Zeile dazu gibt.

## Text
- `Text Strophe 2: [Em9]… [C2]… / …` gehört zum zweiten Durchgang von „Strophe“ im Ablauf. `[Akkord]` steht vor der Silbe, auf der gewechselt wird, in derselben Reihenfolge wie im Teil (Wiederholungen mitgezählt). `/` trennt Zeilen.
- Passen Anzahl oder Namen nicht zum Teil: ✗ mit Grund.

## Griff
- `Griff <Akkordname>: <6 Zeichen>`, eine Zeile pro Akkord, am Ende des Blocks. Reihenfolge Saite 6 (tief) bis Saite 1 (hoch): `x` = gedämpft, `0` = leer, Ziffer = Bund, ab 10 in Klammern (`(10)`).
- Bünde zählen ab Kapo. Der Akkordname ist der Schlüssel, die Schreibweise muss genau stimmen. Verschiedene Griffe haben verschiedene Namen (`C2` 870080, `Cadd9` x32033).
- Griffbild: Passt der Griff in die Bünde 1–4, beginnt es am Sattel. Sonst beginnt es beim tiefsten gegriffenen Bund **und zeigt immer die Bundnummer** (z. B. 554030 → „3fr“). `o` und `x` stehen über dem Gitter.
- Fehlt die Zeile oder steht dort `?`: eigenes Griffbild der App. Zeile ohne verwendeten Akkord: ignorieren.
- Nach Transponieren oder Kapo-Wechsel gelten die Zeilen nicht mehr, die App nimmt eigene Griffe.
- Zählt nicht bei Schlägen, Text oder Ablauf mit.

## Anlegen an die Aufnahme
- Jeder Schlag bekommt eine eigene Zeit (Tempo darf schwanken), `Tempo:` ist nur der Startwert.
- Weicht die Aufnahme vom Ablauf ab (eine Zeile mehr im Solo, längeres Outro), **beschreibt der Block, was gespielt wurde** (der Chat passt ihn beim Anlegen an). `?` hinter der Zahl (`G 2?`) markiert die Stelle bernstein. Bei eigenen Aufnahmen in der App bleibt der Ablauf verbindlich wie in v1.

## Takt-Zeiten (seit App 2.12, nur unter „Mit Claude ausarbeiten“)
- `Takt-Zeiten: 1=0.52, 9=17.90, 17=35.31` in einer Antwort setzt die Takte auf der Aufnahme neu: Taktnummer = Beginn in Sekunden (auch `0:17.90` oder negativ), dazwischen und danach gleichmäßig. Mindestens zwei Angaben, Dezimalpunkt.
- Die Zeile gehört nicht zum gespeicherten Block. Unter „Akkorde und Text ändern“ und „Vorlage einfügen“ kennt die App sie nicht.

## Sprachbefehle in Play (früher Band-Player)
- `Play` · `Pause` · `von vorne` · `ab Takt 12` · `Refrain 2` · `Bridge` (springt und spielt)
- `Refrain 1 loopen` · `Takt 5 bis 8 loopen` · `Loop aus` · `75 Prozent` · `langsamer` · `schneller` · `normales Tempo`
- `Lead aufnehmen` · `Leadgitarre stumm` · `Band laut` · `Spuren`
- `Lead fertig` · `Lead kleiner speichern` · `Platz sparen` (fragt nach, dann „Fertig – Platz sparen“)
- `Mikrofon Spark` · `Mikrofon USB` · `Handymikrofon` · `Mikrofon automatisch` · `Mikrofon` (öffnet das Aufnahme-Fenster)
- `Edit öffnen` · `nach Edit wechseln` · `Akkorde bearbeiten` (dasselbe Stück in Edit, dort zurück mit `nach Play wechseln`)
- `Tab an/aus` · `Tab von Lead` (dazu) · `Lead Tab aus` · `nur Tab von Lead` · `alle Tabs` · `Lead-Tab bearbeiten`
- `Gitarre 1 sperren` · `Gitarre 1 entsperren` · `Akkorde sperren` (seit 2.14, auch in Edit; dort meint `sperren` allein das, was offen ist, `zu Gitarre 1 wechseln` · `zu den Akkorden wechseln` tauscht die Spur)
- `Mit Claude ausarbeiten` · `an Claude schicken` (öffnet das Fenster, auch aus Akkorde) · `Antwort von Claude einfügen` · `Fassungen vergleichen mit Claude` (Verhörer wie „Cloud“ und „Klaus“ gehen auch)
- `Lied stimmen` (wie `Stimmgerät`: öffnet es mit dem Kammerton der Aufnahme)
- `Takt 17 bis 24 neu einspielen` · `Refrain 2 neu einspielen` · `Kommentar zu Takt 12` · `Bühnenansicht`
- `Noch mal` (= letzten Versuch in den Papierkorb legen und dieselbe Stelle gleich neu aufnehmen; auch `neuer Versuch`, `noch einmal aufnehmen`)
- Fragen gehen an die Hilfe: `Wie kann ich langsamer üben?` · `Was ist Capo?` · `Hilfe` · `Was kann ich sagen?` (Liste der Sprachbefehle)
- `Karaoke an/aus` · `Text an/aus` · `nur Akkorde` · `Klick an/aus` · `Klick halb/normal/doppelt` · `Klick lauter/leiser` · `Klick 40 Prozent` · `Stimmgerät` · `Vorzähler an/aus` · `Capo` · `No Capo`
- `Griffe immer/bei Pause/aus` · `gleitend scrollen` · `zeilenweise scrollen` · `Vollbild` · `Ansicht` · `Üben` (öffnen die Fenster)
- `Loop mir die Bridge` · `zweiten Refrain loopen` · `letzten Refrain loopen` · `wiederhole das Intro` · `übe den Refrain` · `Loop an` (letzter Loop) · `Loop aus`. Ohne Nummer: der Teil, in dem man ist, sonst der nächste.
