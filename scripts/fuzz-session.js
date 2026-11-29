// =============================================================================
// fuzz-session: sessões longas e aleatórias no motor, conferidas por invariantes (U5)
// =============================================================================
// O QUE FAZ
//   Uso: npx vite-node scripts/fuzz-session.js [--turns=<n por ficha>] [--seed=<n>] [--only=<pedaço do id>] [--list]
//   A U5 do docs/UI-TEST-PLAN.md: o que acontece AO LONGO do tempo. Para cada ficha (os modelos do SRD, os
//   legados e os arquétipos), joga uma sessão de `--turns` passos sorteados com os MESMOS construtores de evento
//   da tela: usar uma activity de feature, registrar uma feature que gasta, lançar uma magia numa forma
//   disponível, levar dano, curar, ganhar PV temporário, descanso curto (com dados de vida) e longo, combate
//   (começar, passar o turno, acabar), e desfazer ou refazer. Depois de cada evento confere:
//   - PV atual entre 0 e o máximo, temporário e dano nunca negativos;
//   - todo recurso com gasto entre 0 e o máximo, menos o que o próprio evento marcou que faltou (o "Use anyway");
//   - nenhum gasto num espaço ou recurso que a ficha não tem;
//   - uma concentração por vez: sem concentração, nenhum efeito ou summon preso a uma;
//   - o descanso devolve o que o PERIODS diz (o longo: todo recurso de `lr` cheio, PV cheio, sem temporário nem
//     concentração; o curto: todo recurso de `sr` cheio);
//   - desfazer volta exatamente ao estado anterior e refazer volta ao seguinte.
//   Imprime as famílias de violação e quantos eventos de cada tipo rodaram; com `--list`, cada violação. Com
//   `--plant=rest` o descanso longo perde a primeira devolução, e com `--plant=short` a marca de "faltou" do evento é
//   ignorada: nos dois tem de aparecer violação (a sonda não está cega).
//
// FUNÇÕES
//   sheets(): as fichas (modelos do SRD, legados e arquétipos).
//   pick(rng, list): um item ao acaso.
//   choices(catalog, state, character, db): as ações possíveis agora, cada uma com o evento que a tela gravaria.
//   session(character, db, turns, rng): a sessão de uma ficha e as violações.
//
// DECISÕES E ARMADILHAS
//   - O estado de cada passo é o do documento (`recordEvent`, `undoEvent`, `redoEvent`, `currentPlayState`), como
//     a tela: o desfazer é o do documento, não um estado guardado à parte.
//   - O catálogo de cada passo é o da tela (`screenCatalog` sobre o estado), como o Play.jsx: a forma, o máximo
//     ajustado à mão e o resto entram.
//   - O gasto além do que sobra é legítimo quando o evento o marca (`payload.short`, a tela pergunta "Use
//     anyway?"): a chave fica liberada até um descanso a devolver. Um gasto além do máximo SEM essa marca é violação.
//   - Depois de um desfazer, o excesso marcado se refaz pelo documento (`docProblems`): o descanso desfeito devolve o
//     gasto além do máximo, e com ele a marca que o descanso tinha tirado.
//   - O sorteio escolhe o TIPO de ação primeiro e depois o item: por item, as magias de um mago (dezenas) tomavam a
//     sessão inteira.
//   - O sorteio prefere o que dá para pagar (nove em dez); o resto vai "anyway", para o invariante do excesso
//     marcado ter o que conferir.
//   - Os invariantes moram em scripts/lib/sessionInvariants.js, os mesmos da sessão feita na tela (U5).
//   - Semente fixa por padrão: o mesmo `--seed` acha a mesma violação de novo.
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import process from 'node:process';
import { loadDb } from './lib/loadDb.js';
import { hashSeed, mulberry32 } from './lib/rng.js';
import { derivePlayCatalog } from '../src/engine/playCatalog.js';
import { screenCatalog } from '../src/engine/playView.js';
import { createPlayDoc, recordEvent, undoEvent, redoEvent, currentPlayState, hpView, deepEqual } from '../src/engine/playState.js';
import { stateProblems, restProblems, markOverdraft, docProblems } from './lib/sessionInvariants.js';
import { activityEvent, featureLogEvent, resolveCosts, left } from '../src/engine/playUse.js';
import { featureUseOf } from '../src/engine/playFeatureRolls.js';
import { makeModifier } from '../src/engine/playEffects.js';
import { castWays, castEvent } from '../src/engine/playCast.js';
import { hurtEvent, healEvent, tempHpEvent } from '../src/engine/playHealth.js';
import { shortRestEvent, longRestEvent, rollHitDie, hitDiceLeft } from '../src/engine/playRest.js';
import { startCombatEvent, nextTurnEvent, endCombatEvent } from '../src/engine/playCombat.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const TURNS = Number(args.turns) || 100;
const SEED = Number(args.seed) || 1;
const TYPES = ['', 'fire', 'cold', 'slashing', 'piercing', 'necrotic', 'psychic'];

/** As fichas (modelos do SRD, legados e arquétipos). */
function sheets() {
  const read = (p) => {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(raw) ? raw : Object.values(raw);
  };
  return [...read('src/dev/playModels.json'), ...read('testing/play-models/legacy-characters.json'), ...read('testing/feature-audit/check-archetypes.json')];
}

/** Um item ao acaso. */
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/** As ações possíveis agora, cada uma com o evento que a tela gravaria. */
function choices(catalog, state, rng) {
  const out = [];
  for (const action of catalog.actions ?? []) {
    if (action.group === 'basic') continue;
    for (const activity of action.activities ?? []) {
      out.push({
        kind: 'use',
        what: `${action.name} > ${activity.name}`,
        short: resolveCosts(catalog, state, activity, {}).some((c) => c.amount > 0 && left(catalog, state, c.key) < c.amount),
        make: () => activityEvent({ catalog, state, action, activity, options: { applyHeal: true }, rng }),
      });
    }
  }
  for (const feature of catalog.featureList ?? []) {
    const use = featureUseOf(feature, catalog);
    if (!use?.spend) continue;
    out.push({
      kind: 'log',
      what: feature.name,
      short: left(catalog, state, use.spend) < (use.spent ?? 1),
      make: () => featureLogEvent({ catalog, state, feature, spend: use.spend, amount: use.spent ?? 1, modifier: use.modifier ? makeModifier(use.modifier) : null, roll: use.roll ?? null, apply: use.apply ?? null, restore: use.restore ?? null }),
    });
  }
  for (const origin of catalog.spells ?? []) {
    for (const spell of origin.spells ?? []) {
      const ways = castWays(catalog, state, spell).filter((w) => w.left == null || w.left > 0);
      if (!ways.length) continue;
      const way = pick(rng, ways);
      out.push({ kind: 'cast', what: `${spell.name} (${way.label})`, short: false, make: () => castEvent({ state, catalog, origin, spell, way }) });
    }
  }
  const hpMax = hpView(state, catalog.stats?.hpMax ?? 0).max;
  out.push({ kind: 'hurt', what: 'dano', short: false, make: () => hurtEvent({ state, catalog, amount: 1 + Math.floor(rng() * Math.max(2, hpMax * 0.6)), type: pick(rng, TYPES) }) });
  out.push({ kind: 'heal', what: 'cura', short: false, make: () => healEvent({ state, catalog, amount: 1 + Math.floor(rng() * 20) }) });
  out.push({ kind: 'temp', what: 'PV temporário', short: false, make: () => tempHpEvent({ state, catalog, amount: 1 + Math.floor(rng() * 12) }) });
  const dice = hitDiceLeft(catalog, state).filter((r) => r.left > 0);
  out.push({
    kind: 'short',
    what: 'descanso curto',
    short: false,
    make: () => shortRestEvent({ state, catalog, rng, spends: dice.length && rng() < 0.7 ? [rollHitDie({ catalog, faces: pick(rng, dice).faces, rng, rest: true })] : [] }),
  });
  out.push({ kind: 'long', what: 'descanso longo', short: false, make: () => longRestEvent({ state, catalog, rng }) });
  if (!state.combat) out.push({ kind: 'combat', what: 'começar o combate', short: false, make: () => startCombatEvent({ catalog, rng }) });
  else {
    out.push({ kind: 'turn', what: 'próximo turno', short: false, make: () => nextTurnEvent({ state }) });
    out.push({ kind: 'endCombat', what: 'acabar o combate', short: false, make: () => endCombatEvent({ state }) });
  }
  return out;
}

/** A sessão de uma ficha e as violações. */
function session(character, db, turns, rng) {
  const base = derivePlayCatalog(character, db);
  let doc = createPlayDoc(character.id);
  const found = [];
  const overdraft = new Set();
  const say = (turn, what, msg) => found.push({ id: character.id, turn, what, msg });
  for (let turn = 1; turn <= turns; turn++) {
    const state = currentPlayState(doc);
    const catalog = screenCatalog(base, state);
    const roll = rng();
    if (roll < 0.06 && doc.cursor > 0) {
      const u = undoEvent(doc);
      const back = currentPlayState(u.doc);
      const again = redoEvent(u.doc);
      if (!deepEqual(currentPlayState(again.doc), state)) say(turn, 'desfazer e refazer', 'refazer não volta ao estado de antes do desfazer');
      doc = rng() < 0.5 ? u.doc : again.doc;
      overdraft.clear();
      docProblems(doc, base, overdraft);
      for (const m of stateProblems(screenCatalog(base, currentPlayState(doc)), currentPlayState(doc), overdraft)) say(turn, 'desfazer', m);
      if (doc === u.doc && !deepEqual(currentPlayState(doc), back)) say(turn, 'desfazer', 'o estado do desfazer mudou');
      continue;
    }
    const all = choices(catalog, state, rng);
    const payable = all.filter((c) => !c.short);
    const weighted = rng() < 0.9 && payable.length ? payable : all;
    const rests = weighted.filter((c) => c.kind === 'short' || c.kind === 'long');
    const pool = rng() < 0.08 && rests.length ? rests : weighted.filter((c) => c.kind !== 'short' && c.kind !== 'long');
    const from = pool.length ? pool : weighted;
    const kind = pick(rng, [...new Set(from.map((c) => c.kind))]);
    const choice = pick(rng, from.filter((c) => c.kind === kind));
    let event;
    try {
      event = choice.make();
    } catch (e) {
      say(turn, choice.what, `o evento quebrou: ${String(e?.message ?? e).slice(0, 160)}`);
      continue;
    }
    if (!event) continue;
    if (args.plant === 'rest' && choice.kind === 'long') event = { ...event, ops: (event.ops ?? []).filter((o, i, a) => !(o.op === 'restore' && a.findIndex((x) => x.op === 'restore') === i)) };
    kinds.set(choice.kind, (kinds.get(choice.kind) ?? 0) + 1);
    if (args.plant !== 'short') markOverdraft(event, overdraft, choice.short);
    doc = recordEvent(doc, event).doc;
    const after = currentPlayState(doc);
    const undone = undoEvent(doc);
    if (!deepEqual(currentPlayState(undone.doc), state)) say(turn, choice.what, 'desfazer não volta ao estado de antes');
    if (!deepEqual(currentPlayState(redoEvent(undone.doc).doc), after)) say(turn, choice.what, 'refazer não volta ao estado de depois');
    const cat = screenCatalog(base, after);
    for (const m of stateProblems(cat, after, overdraft)) say(turn, choice.what, m);
    if (choice.kind === 'long' || choice.kind === 'short') {
      for (const m of restProblems(cat, state, after, choice.kind === 'long' ? 'longRest' : 'shortRest', overdraft)) say(turn, choice.what, m);
    }
  }
  return { found, events: doc.events.length };
}

const db = loadDb();
const list = sheets().filter((c) => !args.only || c.id.includes(args.only));
const all = [];
const kinds = new Map();
let turns = 0;
for (const c of list) {
  const rng = mulberry32(hashSeed(`${c.id}:session`, SEED));
  const { found } = session(c, db, TURNS, rng);
  turns += TURNS;
  all.push(...found);
  if (args.list) for (const f of found) console.log(`${f.id} #${f.turn} ${f.what}: ${f.msg}`);
}
const fam = new Map();
for (const f of all) {
  const k = f.msg.replace(/\d+/g, 'N');
  fam.set(k, [...(fam.get(k) ?? []), f]);
}
console.log(`fuzz-session: ${list.length} fichas, ${turns} turnos, ${all.length} violações em ${fam.size} famílias`);
console.log(`  eventos: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}`);
for (const [k, fs2] of [...fam].sort((a, b) => b[1].length - a[1].length)) console.log(`  [${fs2.length}] ${k}  (ex.: ${fs2[0].id} #${fs2[0].turn} ${fs2[0].what})`);
process.exitCode = all.length ? 1 : 0;
