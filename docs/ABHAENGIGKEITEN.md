# Abhängigkeiten und Entscheidungen

Stand: siehe `sbom/` (maschinenlesbar). Diese Datei begründet die Auswahl.

## Produktion (wird ausgeliefert)

| Paket | Version | Lizenz | Transitive Abh. | Ersetzt | Entscheidung |
|---|---|---|---|---|---|
| `ts-fsrs` | 5.4.2 | MIT | 0 | FSRS-Scheduler (Ankis aktueller Standard) | **behalten.** Der Algorithmus hat 19 trainierte Parameter und ist fehleranfällig. Eigenbau wäre schwer zu testen. Als Notlösung gäbe es SM-2 in etwa 30 Zeilen, aber mit schlechterer Lernleistung. |
| `dexie` | 4.4.7 | Apache-2.0 | 0 | Hülle um IndexedDB | **behalten, mit Vorbehalt.** Spart etwa 100 Zeilen Code für Versionierung, Transaktionen und Indizes. Bei einem Eigenbau liegt das Risiko in der Migration. Wir nutzen nur 3 Tabellen. Wenn Dexie wegfällt, bleibt `src/core/db.ts` die einzige Stelle, die sich ändert. |

## Entwicklung (nicht ausgeliefert)

| Paket | Lizenz | Zweck | Entscheidung |
|---|---|---|---|
| `typescript` | Apache-2.0 | Typprüfung | behalten |
| `vite` | MIT | Dev-Server und Bündelung | behalten. Bündeln mit Bordmitteln ginge nicht. |
| `@types/node` | MIT | Typen für `node:test` | behalten, nur Typen |
| `fake-indexeddb` | Apache-2.0 | IndexedDB im Test | behalten. Ohne es wäre `db.ts` ungetestet. |

## Bewusst abgelehnt

| Paket | Grund |
|---|---|
| `vitest` | Etwa 23 direkte Abhängigkeiten. `node:test` kann das Nötige. |
| `vite-plugin-pwa` (Workbox) | Rund 340 zusätzliche Pakete. Ein eigener Service Worker braucht etwa 30 Zeilen. |
| KI-SDKs (`openai`, `@anthropic-ai/sdk`, `@google/generative-ai`) | Binden an einen Anbieter, `fetch` genügt. |
| DeepL (aus Babelangue) | Kennt kein Latein und ist ein weiterer Anbieter. |
| UI-Frameworks (React, Vue usw.) | Vorerst unnötig. Wird neu bewertet, wenn die Oberfläche es verlangt. |

## Quellen und Hinweise
- Idee und Datenmodell lehnen sich an `ClashJB/Babelangue` an (von einem Freund, mit Dank genannt in der README). Es wurde **kein Code übernommen**,
  das Repository nennt keine Lizenz.
- Der Lernablauf orientiert sich an Anki (AGPL-3.0). Es wurde **kein Anki-Code übernommen**.
  `ts-fsrs` ist eine unabhängige MIT-Implementierung des offenen FSRS-Algorithmus.

## Lizenzvereinbarkeit
Projektlizenz AGPL-3.0-or-later. `ts-fsrs` (MIT) und `dexie` (Apache-2.0) dürfen darin verwendet werden (Apache-2.0 ist mit GPLv3/AGPLv3 vereinbar). Dev-Werkzeuge werden nicht ausgeliefert.
