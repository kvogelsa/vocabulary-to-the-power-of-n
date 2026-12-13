# Grundsätze

Diese Regeln gelten für jede Änderung am Projekt.

## 1. Schlicht bleiben
- Möglichst wenig externe Pakete. Jedes Paket ist Wartung, Angriffsfläche und Lizenzpflicht.
- Zuerst nutzen, was schon da ist: Browser-APIs (`fetch`, IndexedDB, Service Worker, Kamera),
  Node-Bordmittel (`node:test`, TypeScript-Ausführung) und bereits eingebundene Pakete.
- Keine zwei Pakete für dieselbe Aufgabe.
- Keine KI-SDKs der Anbieter. Wir sprechen die HTTP-APIs direkt mit `fetch` an.
- Kein UI-Framework, solange die Oberfläche ohne auskommt.

## 2. Wann ein Paket trotzdem erlaubt ist
Ein Paket ersetzt eigenen Quellcode nur, wenn alle drei Punkte stimmen:
1. **Aufwand:** Der Eigenbau wäre deutlich mehr als rund 100 Zeilen oder schwer zu testen.
2. **Fehlerrisiko:** Die Aufgabe ist subtil (Algorithmus, Transaktionen, Kryptografie).
3. **Kosten des Pakets:** Lizenz ist permissiv (MIT, Apache-2.0, BSD, ISC), es hat keine oder
   kaum transitive Abhängigkeiten, es wird gepflegt.

Jede Entscheidung steht in `docs/ABHAENGIGKEITEN.md` mit Begründung und Alternative.
Ein Test (`tests/deps.test.ts`) lässt den Build scheitern, wenn ein Produktionspaket
ohne diese Freigabe dazukommt.

## 3. Lizenzen und SBOM
- Das Projekt steht unter **AGPL-3.0-or-later** (`LICENSE`). Beiträge werden unter derselben Lizenz angenommen.
- Die App verlinkt in den Einstellungen auf ihren Quellcode (AGPL § 13).
- Produktionspakete nur mit permissiver Lizenz. Starkes Copyleft (GPL, AGPL, LGPL) ist ausgeschlossen, weil es die Wahl der Projektlizenz einschränkt. Dass das Projekt selbst AGPL ist, ändert daran nichts.
- Dev-Werkzeuge werden nicht ausgeliefert. Dort sind auch MPL-2.0-Pakete hinnehmbar, die nur als
  optionale Plattform-Binärdateien im Lockfile stehen und nicht installiert werden.
- Die SBOM wird mit `npm run sbom` neu erzeugt und mit jeder Änderung an `package-lock.json`
  eingecheckt. Formate: CycloneDX und SPDX. Sie enthält Name, Version, Lizenz, purl und Hash.
- Versionen werden über `package-lock.json` exakt festgehalten.

## 4. KI-agnostisch
- Die App kennt keinen Anbieter, sondern nur die Schnittstelle `AIProvider` (`src/ai/provider.ts`).
- Anbieter werden über zwei kleine Adapter angebunden:
  - **OpenAI-kompatibel** (`/v1/chat/completions`, frei einstellbare Basis-URL): OpenAI,
    Google Gemini (OpenAI-kompatibler Endpunkt), Mistral, Groq, Together, OpenRouter, DeepSeek,
    xAI sowie lokal Ollama, LM Studio und vLLM.
  - **Anthropic Messages** (`/v1/messages`).
- Der Schüler trägt Anbieter, Basis-URL, Modell und eigenen Schlüssel ein. Es gibt keinen
  eigenen Server und keinen Schlüssel des Projekts.
- Prompts und JSON-Auswertung liegen genau einmal im eigenen Code. Die Adapter liefern nur
  Text zurück. Ein neuer Anbieter bedeutet höchstens einen neuen kleinen Adapter.
- Fotoimport und Auswertung brauchen ein Modell mit Bildeingabe. Reine Textmodelle gehen
  für Übersetzung und Auswertung, nicht fürs Foto.

## 5. Datenschutz
- Alle Lerndaten bleiben lokal im Gerät (IndexedDB). Der Schlüssel liegt nur lokal.
- Nur beim Foto-Import und bei der Auswertung gehen Inhalte an den vom Schüler gewählten Anbieter.
  Das wird in der App so angezeigt. Schulbuchseiten gehören nicht in die Cloud, ohne dass der
  Schüler es weiß; das ist besonders bei Minderjährigen wichtig.
- Keine Tracker, keine Analyse, keine Fremd-Schriften oder CDN-Einbindungen.

## 6. Qualität
- Der Kern (`src/core`) hat keine Abhängigkeit zur Oberfläche und ist komplett getestet.
- `npm run typecheck` und `npm test` müssen vor jedem Commit grün sein.
- Geheimnisse (API-Schlüssel) nie im Repository. `.env*` ist ausgeschlossen.
