import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Freigegebene Produktionspakete. Neue Einträge nur zusammen mit docs/ABHAENGIGKEITEN.md.
const ERLAUBT = ["dexie", "ts-fsrs"];
const PERMISSIV = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);

it("Produktion hat nur freigegebene Pakete", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}).sort(), ERLAUBT);
});

it("Produktionspakete sind in der SBOM und permissiv lizenziert", () => {
  const sbom = JSON.parse(readFileSync("sbom/sbom.cdx.json", "utf8"));
  const names = sbom.components.map((c: { name: string }) => c.name).sort();
  assert.deepEqual(names, ERLAUBT, "SBOM veraltet: npm run sbom");
  for (const c of sbom.components) {
    const id = c.licenses?.[0]?.license?.id;
    assert.ok(PERMISSIV.has(id), `${c.name}: Lizenz ${id} nicht erlaubt`);
  }
});
