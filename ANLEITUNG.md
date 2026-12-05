# Kartenportal – Anleitung

Das Portal ist eine einfache Website ohne Datenbank und ohne Login. Es läuft kostenlos auf **GitHub Pages**.

- **Deine Karten** pflegst du in einer **Google-Tabelle**.
- **Die Preise** holt sich das Portal automatisch alle 3 Stunden aus dem öffentlichen Cardmarket-Preisguide. Cardmarket aktualisiert ihn einmal täglich.
- **Preisvorschläge** kommen per E-Mail an `j.d.button.tcg@gmail.com`. Annehmen, ablehnen oder ein Gegenangebot machen: einfach auf die E-Mail antworten (Vorlagen siehe unten).

Einrichtung: etwa 30–45 Minuten, einmalig.

---

## 1. GitHub-Konto und Projekt anlegen

1. Auf **github.com** ein kostenloses Konto anlegen. Der Benutzername steht später in der Adresse, z. B. `jdbutton` → `https://jdbutton.github.io/op-portal/`.
2. Oben rechts auf **+ → New repository**.
   - Name: `op-portal`
   - **Public** auswählen (nötig für kostenloses GitHub Pages)
   - **Create repository**
3. Auf der neuen, leeren Seite auf **„uploading an existing file“** klicken.
4. Die ZIP-Datei auf deinem PC entpacken und den **gesamten Inhalt** des Ordners `op-portal` in das Browserfenster ziehen. Wichtig: der Ordner `.github` muss mit hochgeladen werden. Unter Windows: im Explorer „Ansicht → Ausgeblendete Elemente“ einschalten, falls er nicht sichtbar ist.
5. Unten auf **Commit changes**.

## 2. Website einschalten

1. Im Projekt auf **Settings → Pages**.
2. Unter „Build and deployment“: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)** → **Save**.
3. Nach 1–2 Minuten steht oben die Adresse deiner Seite, z. B. `https://jdbutton.github.io/op-portal/`.

## 3. Automatische Preise starten

1. Reiter **Actions**. Falls gefragt: „I understand my workflows, go ahead and enable them“.
2. Links **„Preise und Bestand aktualisieren“** → rechts **Run workflow** → **Run workflow**.
3. Nach etwa 1 Minute ist der Lauf grün. Danach liegen im Ordner `data/` zwei neue Dateien:
   - `preise.json`: die Preise für deine Karten
   - `katalog.csv`: **alle** One-Piece-Karten von Cardmarket mit Trendpreis. Das ist deine Erfassungshilfe (Schritt 4).

Falls der Lauf rot wird mit „Permission denied“: **Settings → Actions → General → Workflow permissions → Read and write permissions → Save** und noch einmal starten.

## 4. Google-Tabelle anlegen und Karten erfassen

1. In Google Drive eine neue Google-Tabelle anlegen, z. B. „OP-TCG Bestand“.
2. **Datei → Importieren → Hochladen** → `vorlagen/Bestand-Vorlage.csv` → „Tabelle ersetzen“, Trennzeichen **Semikolon**. Das Tabellenblatt in **Bestand** umbenennen.
3. Den Katalog als zweites Blatt dazuholen: `data/katalog.csv` aus GitHub herunterladen (Datei anklicken → Download-Symbol). Dann **Datei → Importieren → Hochladen → „Neues Tabellenblatt einfügen“**, Trennzeichen Semikolon.
4. Im Katalog-Blatt einen **Filter** setzen (Daten → Filter erstellen), z. B. Spalte **CM-Trend ≥ 5**.
5. Zeilen von Karten, die du hast, **komplett kopieren** und im Blatt **Bestand** einfügen. Danach **Anzahl** eintragen und bei Bedarf Zustand und Seltenheit. Die Spalten CM-Trend, CM-Ab und „Versionen gesamt“ darfst du mitkopieren, die Website ignoriert sie.

**Die Spalten im Bestand:**

| Spalte | Bedeutung |
|---|---|
| Code | Kartennummer, z. B. `OP01-120`, `EB02-010`, `P-001`. Für Bulk z. B. `BULK-C100` |
| Name | Kartenname |
| Version | Cardmarket-Version: 1 = erste Version (meist normal), 2, 3 … = Alt-Arts/Parallel/Manga. Bei Zeilen aus dem Katalog schon richtig |
| Seltenheit | frei, z. B. `C`, `UC`, `R`, `SR`, `SEC`, `L`, `SP`, `TR`, `Manga`, `AA` (erscheint als Filter) |
| Zustand | z. B. `NM`, `EX`, `GD` |
| **Anzahl** | Stückzahl. **Leer oder 0 = wird nicht angezeigt** (z. B. verkauft) |
| Typ | `Karte` oder `Bulk` |
| Richtpreis | nur für Bulk (oder wenn du statt Cardmarket einen eigenen Preis zeigen willst) |
| Karten je Einheit | nur für Bulk, z. B. `100` (wichtig für die Versandberechnung) |
| Cardmarket-ID | macht die Preis-Zuordnung eindeutig. Bei Zeilen aus dem Katalog schon ausgefüllt |
| Cardmarket-Link | optional, genauer Link zur Kartenseite. Sonst verlinkt die Seite die Cardmarket-Suche |
| Bild | optional: Link `https://…` zu einem Foto oder Datei im Ordner `bilder/` (z. B. `bilder/OP01-120-v2.jpg`) |
| Notiz | optional, wird klein unter der Karte angezeigt |

**Alt-Arts richtig zuordnen:** Cardmarket nummeriert Versionen als V.1, V.2, V.3 … Welche Version das Alt-Art oder die Manga-Karte ist, siehst du auf Cardmarket auf der Kartenseite. Am sichersten ist es, die Zeile aus dem Katalog zu kopieren, denn dann ist die Cardmarket-ID dabei.

**Bulk:** pro Paket eine Zeile, z. B. „100 Commons gemischt“, Typ `Bulk`, Richtpreis `3,00`, Karten je Einheit `100`, Anzahl = wie viele solcher Pakete du anbieten willst.

## 5. Tabelle mit der Website verbinden

1. In der Google-Tabelle: **Datei → Freigeben → Im Web veröffentlichen**.
2. Statt „Gesamtes Dokument“ das Blatt **Bestand** wählen und als Format **Kommagetrennte Werte (.csv)**. Dann **Veröffentlichen** und den Link kopieren.
3. Auf GitHub die Datei `einstellungen.json` öffnen → Stift-Symbol (Bearbeiten). Zwei Änderungen:
   - den Link bei `"bestandCsvUrl": ""` zwischen die Anführungszeichen setzen
   - `"vorschau": true` auf `"vorschau": false` ändern. Damit verschwindet das gelbe Vorschau-Banner, und das Formular verschickt echte E-Mails. Die Beispielkarten werden beim nächsten Lauf durch deine Tabelle ersetzt.

   Dann **Commit changes**.
4. Unter Actions den Workflow einmal von Hand starten (wie in Schritt 3). Ab jetzt holt sich die Seite deine Tabelle **alle 3 Stunden automatisch**. Willst du eine Änderung sofort online haben, startest du den Workflow von Hand.

Hinweis: „Im Web veröffentlichen“ macht nur dieses Blatt als Datei abrufbar. Dort sollte also nichts Privates stehen. Das Katalog-Blatt wird nicht veröffentlicht.

## 6. Impressum und Datenschutz ausfüllen

In `impressum.html` und `datenschutz.html` jeweils `[Straße und Hausnummer]` und `[PLZ]` ersetzen (auf GitHub mit dem Stift-Symbol). Eine ladungsfähige Anschrift ist Pflicht, ein Postfach reicht nicht.

## 7. E-Mail-Formular aktivieren (einmalig)

Das Formular verschickt über den kostenlosen Dienst **FormSubmit**.

1. Auf deiner Seite einen Test-Preisvorschlag absenden, mit deiner eigenen E-Mail als Absender.
2. FormSubmit schickt an `j.d.button.tcg@gmail.com` eine Mail **„Activate Form“** → auf **Activate** klicken. Auch im Spam-Ordner nachsehen.
3. Ab jetzt kommen alle Vorschläge als E-Mail an. Der Kunde bekommt automatisch eine Eingangsbestätigung.
4. Optional: FormSubmit zeigt dir nach der Aktivierung eine zufällige Zeichenfolge. Trägst du sie in `einstellungen.json` bei `"formsubmitAdresse"` ein, steht deine E-Mail-Adresse nicht mehr im Seitenquelltext.

## Kartenbilder

Die Seite zeigt automatisch das **offizielle Kartenbild** von der One-Piece-Card-Game-Website zu jeder Kartennummer (Einstellung `"kartenbilder"` in `einstellungen.json`). Version 1 bekommt das normale Bild, Version 2 das erste Parallel-Motiv (`_p1`) usw. Gibt es kein passendes Bild, erscheint eine gestaltete Platzhalter-Karte mit Nummer, Seltenheit und Name.

- **Eigene Fotos haben Vorrang:** Trägst du in der Spalte **Bild** ein Foto ein (z. B. `bilder/OP01-120-v2.jpg`, hochgeladen in den Ordner `bilder/`), wird dein Foto gezeigt. Für wertvolle Karten empfehle ich das ohnehin, denn Käufer wollen den echten Zustand sehen.
- **Alt-Arts:** Die Reihenfolge der Versionen bei Cardmarket (V.1, V.2 …) und auf der offiziellen Seite (_p1, _p2 …) passt nicht immer zusammen. Prüf bei Alt-Arts kurz, ob das richtige Motiv erscheint, sonst eigenes Foto eintragen.
- **Rechtlicher Hinweis:** Die Kartenbilder sind urheberrechtlich geschützt (Bandai/Eiichiro Oda/Shueisha). Bei Privatverkäufen ist das Zeigen der verkauften Karte üblich, ein Restrisiko für eine Abmahnung bleibt aber. Wer ganz sicher gehen will, setzt `"offiziell": false` und nutzt nur eigene Fotos.

## 8. Tagesgeschäft

**Ein Vorschlag kommt rein.** In der E-Mail stehen Angebots-Nr., Karten, Cardmarket-Wert, Preisvorschlag, Versandart und Gesamtsumme. Du antwortest einfach auf die E-Mail; sie geht direkt an den Kunden.

**Vorlage: Annehmen**
> Hallo [Name],
> dein Preisvorschlag [Nr.] über [Betrag] € passt. Mit Versand ([Versandart]) sind es [Gesamt] €.
> Bitte überweise an [Zahlungsdaten] bzw. per PayPal (Waren & Dienstleistungen) an [Adresse] und schick mir deine Lieferadresse. Nach Zahlungseingang geht die Sendung mit Sendungsnummer raus.
> Viele Grüße

**Vorlage: Gegenangebot**
> Hallo [Name],
> danke für deinen Vorschlag [Nr.]. [Betrag] € ist mir leider etwas zu wenig. Für [Gegenangebot] € (+ [Versand] € Versand) gebe ich dir die Karten gern. Passt das für dich?
> Viele Grüße

**Vorlage: Ablehnen**
> Hallo [Name],
> danke für deinen Vorschlag [Nr.]. Den kann ich leider nicht annehmen, die Karten behalte ich vorerst. Schau gern ein anderes Mal wieder vorbei.
> Viele Grüße

**Nach dem Verkauf:** In der Tabelle die **Anzahl** reduzieren (0 = ausgeblendet). Spätestens beim nächsten automatischen Lauf ist das online.

Tipp: In Gmail die Vorlagen als **„Vorlagen“** speichern (Einstellungen → Erweitert → Vorlagen aktivieren). Dann geht eine Antwort mit zwei Klicks.

## 9. Versandkosten pflegen

Alle Versandarten stehen in `einstellungen.json` unter `"versand"`:

- `porto`: Preis je Gültigkeitsdatum. Die Briefpreise ab **1.1.2027** sind schon eingetragen und werden automatisch umgestellt.
- `maxKarten` und `maxWert`: welche Versandart bei wie vielen Karten und welchem Warenwert angeboten wird. Einschreiben Einwurf haftet nur bis 20 €. Darüber bietet die Seite nur versicherte Varianten an (Einschreiben Wert oder DHL Paket, bis 500 €). Über 500 € steht „nach Absprache“.
- `verpackung`: deine Pauschale für Toploader, Hülle und Umschlag (aktuell 0,50 €).

Ab 2027 bekommen auch **DHL Päckchen** Sendungsverfolgung, aber nur 20 € Haftung. Wenn du das nutzen willst, kannst du eine weitere Versandart mit `maxWert: 20` ergänzen.

## 10. Wichtig: privat oder gewerblich?

Die Seite ist als **Privatverkauf** aufgebaut (Gewährleistung ausgeschlossen, keine Rücknahme). Wer regelmäßig und in größerem Umfang verkauft, besonders Ware aus extra dafür gekauften Displays oder Cases, kann als **gewerblich** eingestuft werden. Dann gelten Widerrufsrecht, Gewährleistung, AGB-Pflichten und steuerliche Folgen. Kläre das am besten kurz mit deinem Steuerberater, bevor du größere Mengen verkaufst. Diese Vorlagen ersetzen keine Rechtsberatung.

## Dateien im Überblick

```
index.html             Startseite mit Kartenliste und Angebotsformular
impressum.html         Impressum (Adresse ergänzen!)
datenschutz.html       Datenschutzerklärung (Adresse ergänzen!)
einstellungen.json     Shop-Name, E-Mail, Tabellen-Link, Zahlung, Versand
assets/                Aussehen (style.css) und Programm (app.js)
data/bestand.csv       dein Bestand (wird automatisch aus der Google-Tabelle überschrieben)
data/preise.json       Cardmarket-Preise (automatisch)
data/katalog.csv       alle Cardmarket-Karten als Erfassungshilfe (automatisch)
bilder/                eigene Kartenfotos (optional)
scripts/, .github/     Automatik – nicht ändern
vorlagen/              Vorlage für die Google-Tabelle
```
