// =============================================================================
// ui-check-session: a sessão que a U5 jogou NA TELA, conferida passo a passo no motor
// =============================================================================
// O QUE FAZ
//   Lê o documento de jogo e a ficha que o `testing/ui/u5.spec.js` deixou no IndexedDB depois de uma sessão longa
//   feita pela tela, e confere cada passo, do começo ao cursor, pelos invariantes da U5
//   (scripts/lib/sessionInvariants.js: PV, recursos, concentração, descansos). Escreve o resultado em JSON.
//
//   npx vite-node scripts/ui-check-session.js <arquivo.json>
//
// FUNÇÕES
//   (nenhuma: lê, deriva e chama `docProblems`)
//
// DECISÕES E ARMADILHAS
//   - O catálogo é o da ficha gravada; a fonte (`local`, a cópia do 5e.tools, ou o SRD embutido) vem no arquivo.
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import process from 'node:process';
import bundle from '../src/data/srdBundle.json' with { type: 'json' };
import { prepareDb } from '../src/engine/prepareDb.js';
import { derivePlayCatalog } from '../src/engine/playCatalog.js';
import { normalizePlayDoc } from '../src/engine/playState.js';
import { loadDb } from './lib/loadDb.js';
import { docProblems } from './lib/sessionInvariants.js';

const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const db = input.source === 'local' ? await loadDb() : prepareDb(bundle);
const doc = normalizePlayDoc(input.doc, input.character.id);
const problems = docProblems(doc, derivePlayCatalog(input.character, db));
const kinds = {};
for (const e of doc.events.slice(0, doc.cursor)) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
console.log(JSON.stringify({ events: doc.cursor, kinds, problems }));
