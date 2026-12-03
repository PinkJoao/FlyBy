// =============================================================================
// survey-target-effects: as fontes do turno do jogador que ficam sem conta (o modo de combate, CM3, DDL-0390)
// =============================================================================
// O QUE FAZ
//   Passa cada magia oferecida que atinge outros (salvaguarda, ataque, dano ou condição no dado, ou curada) pelo
//   targetEffectsOf e conta o que o PlayerComposer preenche sozinho: dano (a linha com o dado e o tipo), uma condição,
//   um efeito com mecânica, condições sugeridas. "Sem conta" é a magia que pede salvaguarda ou ataque e não deixa nada
//   para aplicar: o mestre preenche à mão, e é a lista do registro curado TARGET_EFFECTS crescer. Mostra o SRD à parte.
//
//   npx vite-node scripts/survey-target-effects.js            o resumo
//   npx vite-node scripts/survey-target-effects.js --list     as magias sem conta, com o livro
//   npx vite-node scripts/survey-target-effects.js --srd      só o SRD
//
// FUNÇÕES
//   classify(raw): 'damage', 'condition', 'effect', 'choices', 'note' (narrada, com o resumo da regra do registro) ou
//     'none' (sem conta), pelo preparo da magia.
//
// DECISÕES E ARMADILHAS
//   - A magia é a da lista do app (allSpells: a versão mais nova de cada, DDL-0212), no compêndio do mesmo prepareDb.
//   - O SRD é a marca `srd52` do 5e.tools ou o livro XPHB das que o pacote embutido tem; aqui conta o `srd52`.
//   - "Sem conta" não é erro: muitas mexem com o mundo (Banishment, Teleport) e o mestre narra; o número diz o tamanho
//     do que falta curar, e a lista diz quais. Desde o DDL-0404 cada uma tem um efeito ou o `note` do registro (0 sem
//     conta): uma magia nova do espelho aparece aqui.
// -----------------------------------------------------------------------------

import process from 'node:process';
import { loadDb } from './lib/loadDb.js';
import { allSpells } from '../src/engine/spells.js';
import { targetEffectsOf } from '../src/engine/targetEffects.js';
import { targetsOthers } from '../src/selector/entities/source.js';

const args = new Set(process.argv.slice(2));

/** O que o compositor preenche sozinho para a magia. */
function classify(raw) {
  const p = targetEffectsOf({ kind: 'spell', raw }, { casterLevel: 5 });
  if (p.damage.length) return 'damage';
  if (p.effects.some((e) => e.kind === 'condition')) return 'condition';
  if (p.effects.length) return 'effect';
  if (p.conditionChoices.length) return 'choices';
  if (p.note) return 'note';
  return 'none';
}

const db = loadDb();
const spells = allSpells(db).filter((s) => targetsOthers(s) && (!args.has('--srd') || s.srd52));
const counts = {};
const none = [];
for (const s of spells) {
  const c = classify(s);
  counts[c] = (counts[c] ?? 0) + 1;
  if (c === 'none') none.push(`${s.name} (${s.source})`);
}
console.log(`Magias que atingem outros${args.has('--srd') ? ' (SRD)' : ''}: ${spells.length}`);
for (const [k, label] of [['damage', 'com dano'], ['condition', 'com condição'], ['effect', 'com efeito curado'], ['choices', 'com condições sugeridas'], ['note', 'narradas, com o resumo da regra'], ['none', 'sem conta (à mão)']]) {
  console.log(`  ${label}: ${counts[k] ?? 0}`);
}
if (args.has('--list')) for (const n of none.sort()) console.log(`  - ${n}`);
