// =============================================================================
// ui-sheets: uma ficha de teste por linha de subclasse que ainda não tem ficha (a cobertura da tela)
// =============================================================================
// O QUE FAZ
//   Uso: npx vite-node scripts/ui-sheets.js [--level=<n>] [--list]
//   Os testes de interface rodam sobre fichas: os modelos do SRD, os modelos privados (legados e o Beyond SRD) e
//   os arquétipos. Eles cobriam 39 das 141 linhas de classe x subclasse que os seletores oferecem. Este script monta,
//   pelo `autoBuild`, uma ficha para CADA linha que nenhuma dessas tem (no nível 11, humano do XPHB, o kit inicial e,
//   no druida, as formas do Wild Shape) e grava `testing/ui-sheets.json` (privado: a pasta `testing/` não vai para o
//   espelho). A U1 e a U4 as abrem com a cópia local do 5e.tools.
//
// FUNÇÕES
//   read(path): as fichas de um arquivo (lista ou objeto).
//   build(db, row, level): a ficha de uma linha, ou os problemas do builder.
//
// DECISÕES E ARMADILHAS
//   - Só as linhas SEM ficha: as que já têm um modelo ou um arquétipo não ganham outra (o tempo da rodada noturna).
//   - O id é `sub-<classe>-<subclasse>-<fonte>` em minúsculas e com hífens; o nome começa por "Sub", para a tela.
//   - A ficha sai sem pendência do builder; a que não fecha fica de fora e é listada (o builder já é provado pela
//     régua do lançamento: aqui não é o lugar de achar isso).
//   - A ordem dos atributos segue a classe (a mesma tabela dos modelos), para a CD e o ataque serem os de um jogador.
//   - Gerado de novo quando a matriz muda (um livro novo no espelho) ou quando um modelo ou arquétipo passa a cobrir
//     uma linha (DDL-0354).
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import process from 'node:process';
import { loadDb } from './lib/loadDb.js';
import { classMatrix } from './lib/matrix.js';
import { autoBuild } from './lib/autoBuild.js';
import { hashSeed, mulberry32 } from './lib/rng.js';
import { withStartingKit } from './lib/startingKit.js';
import { withWildShapeForms, localBestiary } from './lib/wildShapeForms.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const LEVEL = Number(args.level) || 11;
const OUT = 'testing/ui-sheets.json';
const ORDER = {
  artificer: ['int', 'con', 'dex'], barbarian: ['str', 'con', 'dex'], bard: ['cha', 'dex', 'con'], cleric: ['wis', 'con', 'str'],
  druid: ['wis', 'con', 'dex'], fighter: ['str', 'con', 'dex'], monk: ['dex', 'wis', 'con'], paladin: ['str', 'cha', 'con'],
  ranger: ['dex', 'wis', 'con'], rogue: ['dex', 'con', 'int'], sorcerer: ['cha', 'con', 'dex'], warlock: ['cha', 'con', 'dex'],
  wizard: ['int', 'con', 'dex'],
};

/** As fichas de um arquivo (lista ou objeto). */
function read(path) {
  if (!fs.existsSync(path)) return [];
  const raw = JSON.parse(fs.readFileSync(path, 'utf8'));
  return Array.isArray(raw) ? raw : Object.values(raw);
}

/** A ficha de uma linha, ou os problemas do builder. */
function build(db, row, level, beasts) {
  const id = `sub-${row.classId}-${row.subclassId}-${row.subclassSource}`.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-');
  const built = autoBuild(db, {
    id, name: id, classId: row.classId, classSource: row.classSource, subclassId: row.subclassId, subclassSource: row.subclassSource,
    speciesId: 'human', speciesSource: 'XPHB', level, seed: hashSeed(id, level), abilityOrder: ORDER[row.classId],
  });
  const c = built.character;
  c.id = id;
  c.meta.name = `Sub ${row.subclassId} ${row.className ?? row.classId}`;
  const problems = [];
  withStartingKit(db, c, mulberry32(hashSeed(id, 9)), problems);
  withWildShapeForms(db, c, beasts, mulberry32(hashSeed(`${id}:forms`)));
  if (!built.ok) problems.push(`${built.pendencies.total} pendências`);
  return { character: c, problems };
}

const db = loadDb();
const sheets = [...read('src/dev/playModels.json'), ...read('testing/play-models/legacy-characters.json'), ...read('testing/feature-audit/check-archetypes.json')];
const covered = new Set(sheets.map((c) => `${c.classes?.[0]?.classId}|${c.classes?.[0]?.subclassId}|${c.classes?.[0]?.subclassSource}`));
const rows = classMatrix(db).filter((r) => r.subclassId && !covered.has(`${r.classId}|${r.subclassId}|${r.subclassSource}`));
const beasts = localBestiary();
const out = [];
const skipped = [];
for (const row of rows) {
  const { character, problems } = build(db, row, LEVEL, beasts);
  if (problems.length) skipped.push(`${row.id}: ${problems.join('; ')}`);
  else out.push(character);
  if (args.list) console.log(`${problems.length ? 'FORA' : 'ok  '} ${character.id}${problems.length ? ` (${problems.join('; ')})` : ''}`);
}
fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`ui-sheets: ${rows.length} linhas sem ficha, ${out.length} fichas em ${OUT}${skipped.length ? `, ${skipped.length} de fora:` : ''}`);
for (const s of skipped) console.log(`  ${s}`);
