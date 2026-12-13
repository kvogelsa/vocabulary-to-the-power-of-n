**ACHTUNG**
**App wird noch entwickelt und ist weit entfernt von Marktreife. Sei vorsichtig!**

# Vokabel

Vokabeltrainer als Web-App (PWA) für iPhone und Android. Läuft komplett im Browser, ohne eigenen Server.

- **Mehrere Sprachen gleichzeitig** (z. B. Latein, Englisch, Französisch). Pro Richtung einstellbar, ob beim Üben einer Sprache die anderen mitabgefragt werden.
- **Anki-Prinzip:** Karten, Tageslimit für neue Karten, Aufdecken, vier Bewertungen (Nochmal, Schwer, Gut, Leicht) mit dem FSRS-Algorithmus.
- **Besonderheiten pro Sprache:** Grammatik als Freitext (z. B. Genitiv und Genus bei Latein, Stammformen, Plural) und Beispielsätze mit deutscher Übersetzung. Pro Sprache einstellbar, ob die Grammatik bei Deutsch → Fremdsprache mitgeprüft wird.
- **Foto-Import:** Schulbuchseite fotografieren, die KI liest die Vokabeln samt Grammatik und ergänzt fehlende Sprachen und Beispielsätze. Vorhandene Vokabeln werden erkannt und nicht doppelt angelegt. Erkanntes wird vor dem Speichern angezeigt und kann korrigiert werden.
- **KI-Auswertung** von getippten Antworten (optional). Erst prüft die App selbst, nur bei Unklarem fragt sie die KI.
- **KI-agnostisch:** Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Ollama oder jeder OpenAI-kompatible Anbieter. Jeder trägt seinen eigenen Schlüssel ein; er bleibt auf dem Gerät.

## Starten

```sh
npm install
npm run dev        # Entwicklung
npm test           # Tests (node:test)
npm run typecheck
npm run build      # Ausgabe nach dist/
npm run sbom       # SBOM neu erzeugen (nach Änderungen an package-lock.json)
```

Benötigt Node 22.18 oder neuer.

## Auf das iPhone

Die gebaute App (`dist/`) auf einen HTTPS-Webspace legen. Kostenlos geht das mit GitHub Pages; der Workflow `.github/workflows/pages.yml` baut und veröffentlicht bei jedem Push auf `main`. Auf dem iPhone die Adresse in Safari öffnen, Teilen, **Zum Home-Bildschirm**. Danach läuft sie wie eine App, auch offline. Android: Chrome, Menü, **App installieren**.

## KI-Zugang

In den Einstellungen Anbieter wählen, Schlüssel eintragen, „Verbindung testen". Adresse und Modellname sind frei änderbar, weil sich Modellnamen ändern. Für den Foto-Import muss das Modell Bilder verstehen. Der Anbieter muss Aufrufe aus dem Browser zulassen (CORS); bei Ollama lokal über die Umgebungsvariable `OLLAMA_ORIGINS`.

## Quellcode-Struktur

```
src/
  core/        Fachlogik. Kennt weder Oberfläche noch KI-Anbieter. Vollständig getestet.
    types.ts       Datenmodell (Concept, Entry, Card, Settings)
    languages.ts   Liste der wählbaren Sprachen
    scheduler.ts   FSRS-Anbindung, Bewertung, Intervall-Anzeige
    session.ts     Lernreihenfolge, Tageslimit, gekoppelte Abfrage
    vocab.ts       Duplikat-Suche, fehlende Angaben, Karten erzeugen
    import.ts      Wörter einsortieren, KI gesammelt nachfragen
    grading.ts     Antwortprüfung ohne KI
    backup.ts      Sicherung (Export/Import)
    db.ts          IndexedDB (einzige Stelle, die die Datenbank kennt)
  ai/          KI-Anbindung
    provider.ts    Was die App von einer KI braucht (AIProvider)
    llm.ts         Kleinste Schnittstelle: Text/Bild rein, Text raus
    openai.ts      Adapter OpenAI-kompatibel
    anthropic.ts   Adapter Anthropic
    tasks.ts       Alle Prompts und die Auswertung, einmal und anbieterunabhängig
    config.ts      Anbieter-Voreinstellungen und Zugang
  ui/          Oberfläche ohne Framework
    app.ts         Routen und Start
    context.ts     Was Ansichten bekommen
    dom.ts         DOM-Helfer (setzt Text nie als HTML ein)
    views/         Eine Datei pro Ansicht
tests/         node:test
public/        Manifest, Service Worker, Symbole
docs/          Grundsätze und Begründung der Abhängigkeiten
sbom/          Software-Stückliste (CycloneDX, SPDX)
```

## Was ändere ich wo?

| Ich möchte … | Datei |
|---|---|
| eine Sprache hinzufügen | `src/core/languages.ts` (eine Zeile) |
| einen KI-Anbieter hinzufügen | `src/ai/config.ts` (eine Zeile in `PRESETS`) |
| ein Anbieter spricht ein neues Format | neuer Adapter nach dem Muster `src/ai/openai.ts` |
| Prompts ändern | `src/ai/tasks.ts` |
| Lernlogik oder Kopplung ändern | `src/core/session.ts` |
| eine neue Ansicht | Datei in `src/ui/views/` und eine Zeile in `ROUTES` (`src/ui/app.ts`) |
| Aussehen ändern | `src/ui/styles.css` |
| ein neues Feld pro Vokabel (z. B. Wortart) | `Entry` in `src/core/types.ts`, dann `tasks.ts` und `views/vocab.ts` |

Regeln fürs Weiterentwickeln stehen in [docs/GRUNDSAETZE.md](docs/GRUNDSAETZE.md).

## Lizenz

Dieses Projekt steht unter der **GNU Affero General Public License, Version 3 oder neuer** (AGPL-3.0-or-later), siehe [LICENSE](LICENSE).
Wer die App verändert und im Netz für andere bereitstellt, muss den geänderten Quellcode ebenfalls unter der AGPL anbieten (§ 13). Die App verlinkt deshalb in den Einstellungen auf ihren Quellcode.
Die Abhängigkeiten (`ts-fsrs`: MIT, `dexie`: Apache-2.0) sind mit der AGPL vereinbar. Details in [docs/ABHAENGIGKEITEN.md](docs/ABHAENGIGKEITEN.md) und in der SBOM.

## Dank und Quellen

- **[ClashJB/Babelangue](https://github.com/ClashJB/Babelangue)** von einem Freund hat die Idee geliefert: Vokabelkarten mit mehreren Sprachen pro Karte und automatischer Übersetzung beim Anlegen. Es wurde kein Code übernommen. Vokabel ist eine eigenständige Neuentwicklung.
- **[Anki](https://github.com/ankitects/anki)** ist das Vorbild für den Lernablauf (Karten, Intervalle, vier Bewertungen). Es wurde kein Anki-Code übernommen.
- **[FSRS](https://github.com/open-spaced-repetition)** ist der Lernalgorithmus, hier über das Paket [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) (MIT).
- **[Dexie](https://dexie.org)** (Apache-2.0) für die lokale Datenbank im Browser.
