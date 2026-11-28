// =============================================================================
// ui-check-lists: a lista que cada seletor do guia ofereceu, conferida no motor (U3)
// =============================================================================
// O QUE FAZ
//   Lê as listas que o guia leu NA TELA (`testing/ui/guideDriver.js`: cada seletor de escolha do
//   ChoiceList, na primeira vez que abre, com a ficha gravada naquele momento) e confere cada uma
//   com os candidatos que o motor dá à mesma escolha (`choiceCandidates` em scripts/lib/autoBuild.js,
//   a mesma conta com que o `autoBuild` sorteia): o que a tela oferece e o motor não, e o que o
//   motor oferece e a tela esconde. Escreve o resultado em JSON na saída.
//
//   npx vite-node scripts/ui-check-lists.js <arquivo.json>
//
// FUNÇÕES
//   norm(kind, id): a chave de comparação (o nome, ou "nome|fonte" no talento, opção e magia).
//   compare(list, db): os problemas de uma lista.
//
// DECISÕES E ARMADILHAS
//   - A tela pode ter um filtro já marcado (o pré-requisito cumprido nas invocações): a lista bate
//     se for igual aos candidatos TODOS ou aos de pré-requisito cumprido (`ok`); senão, a diferença
//     se mede contra o mais perto.
//   - Sem pré-requisito conta como cumprido, como no filtro da tela (`prereq: ['ok']` na entity).
//   - Um kind sem gabarito no motor (a escolha mista do Samurai, o atributo) passa sem conferir.
//   - Uma escolha com o mesmo id em mais de um lugar (a perícia do talento e a da classe) bate se
//     algum deles bate.
//   - A perícia, a ferramenta e o idioma se comparam pelo nome (a tela usa o nome como id); a arma,
//     o talento, a opção e a magia pelo par nome e fonte, menos a arma, cujo candidato é só o nome.
//   - O arquivo diz a fonte (`local` é a cópia do 5e.tools, a mesma que o teste serve; senão o SRD
//     embutido).
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import process from 'node:process';
import bundle from '../src/data/srdBundle.json' with { type: 'json' };
import { prepareDb } from '../src/engine/prepareDb.js';
import { loadDb } from './lib/loadDb.js';
import { choiceCandidates } from './lib/autoBuild.js';

const PAIRED = new Set(['feat', 'optionalfeature', 'spell']);

/** A chave de comparação de um id. */
const norm = (kind, id) => (PAIRED.has(kind) ? String(id) : String(id).split('|')[0]).toLowerCase();

/** Os problemas de uma lista. */
function compare(list, db) {
  const where = `${list.heading || 'seletor'} (${list.choice})`;
  if (list.ids.length < list.total) return [`${where}: a tela listou ${list.ids.length} de ${list.total} (as levas não carregaram)`];
  const found = choiceCandidates(db, list.character, list.choice);
  if (!found.length) return [`${where}: o motor não acha a escolha na ficha`];
  if (found.every((f) => f.unsupported)) return [];
  let best = null;
  for (const f of found.filter((x) => !x.unsupported)) {
    const screen = new Set(list.ids.map((id) => norm(f.kind, id)));
    for (const set of [f.ids, f.ok]) {
      const engine = new Set(set.map((id) => norm(f.kind, id)));
      const extra = [...screen].filter((x) => !engine.has(x));
      const missing = [...engine].filter((x) => !screen.has(x));
      if (!extra.length && !missing.length) return [];
      const cost = extra.length + missing.length;
      if (!best || cost < best.cost) best = { cost, extra, missing, f };
    }
  }
  const out = [];
  const cut = (xs) => `${xs.slice(0, 8).join(', ')}${xs.length > 8 ? ` e mais ${xs.length - 8}` : ''}`;
  if (best.extra.length) out.push(`${where} [${best.f.where}]: a tela oferece e o motor não: ${cut(best.extra)}`);
  if (best.missing.length) out.push(`${where} [${best.f.where}]: o motor oferece e a tela esconde: ${cut(best.missing)}`);
  return out;
}

const file = process.argv[2];
const input = JSON.parse(fs.readFileSync(file, 'utf8'));
const db = input.source === 'local' ? await loadDb() : prepareDb(bundle);
const problems = (input.lists ?? []).flatMap((l) => compare(l, db));
console.log(JSON.stringify({ lists: input.lists?.length ?? 0, problems }));
