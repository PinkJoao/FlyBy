// =============================================================================
// sim-adventure: uma run inteira de uma aventura do FlyBy do mestre, jogada no motor dos dois lados da mesa
// =============================================================================
// O QUE FAZ
//   Uso: npx vite-node scripts/sim-adventure.js --file=<arquivo .flyby-adventure.json> [--party=krusk,sefris,morthos,riswynn]
//        [--level=5] [--seed=<n>] [--out=test-results/sim]
//   Joga a aventura cena a cena com os premades oficiais (a pasta Standard Premade Characters, importados pelo
//   foundryToCharacter como no app), usando os MESMOS construtores de evento das telas:
//   - o mestre (engine/sceneState): a iniciativa (a dos jogadores rolada na ficha de cada um), o começo do turno com
//     recargas e lendárias, o multiataque de cada monstro, as magias do bloco (castSpellEvent), as ações de salvaguarda,
//     o "Log what they did" com o dano aplicado aos monstros, o save de concentração pedido pelo dano;
//   - cada jogador (engine/playActions, playCast, playHealth, playRest): ataques com o Extra Attack, o Divine Smite, o
//     Eldritch Blast em raios, o Fireball contra grupos, o ataque furtivo, o dano recebido com resistências e salvaguarda,
//     o save de concentração, os testes contra a morte, o descanso curto entre combates.
//   A cada evento confere invariantes (o PV dos membros e dos jogadores, os gastos dentro do máximo, as ações lendárias,
//   a concentração e o que depende dela, a iniciativa esquecida no fim, e que desfazer volta ao estado anterior). Grava em
//   `--out` o diário da run em Markdown e um arquivo de aventura "depois da run" (o grupo de premades no Party e o
//   histórico de cada cena dentro, DDL-0380), para abrir no app. `--party` aceita qualquer premade pelo nome do arquivo
//   (akra, randal...); o nível escolhe a versão (1, 5, 11 ou 17).
//
// FUNÇÕES
//   loadParty(ids, level, db): os premades como personagens e catálogos de jogo.
//   foesOf(scene, groups, plan): os grupos hostis da cena pelo plano da aventura (PLANS).
//   avgOf(formula): a média de uma fórmula simples, para escolher o melhor ataque.
//   multiattackOf(stats): o ataque e as salvaguardas de um multiataque que o multiattackPlan do app não lê (o resto).
//   runCombat(ctx, scene): um combate até um dos lados cair (ou 30 rodadas).
//   playerTurn(ctx, pc), creatureTurn(ctx, unit), legendaryAfter(ctx): os turnos.
//   checkScene(ctx, before, event), checkPlayer(ctx, pc): os invariantes. dm(ctx, event), play(ctx, pc, event): gravar.
//   hitFoe, concentrationSave, pcTarget, hitPlayer, attackPlayer, savePlayer, aliveOf, afterCombat: os passos.
//   report(ctx): o diário em Markdown.
//   actionAvg, pcState, pcCatalog, pcHp, pcUp, pcAlive, foesAlive: leituras curtas do estado de cada lado.
//
// DECISÕES E ARMADILHAS
//   - O que a tela NÃO faz e o simulador teve de contornar vira "atrito" no diário (contado por tipo): é o achado de
//     uso que o teste existe para mostrar, não um erro do script.
//   - Quem é hostil em cada cena vem de PLANS (pelo nome da aventura): os corvitropos não lutam, a fase 2 do oblex só
//     entra quando a fase 1 cai (`later`, e o apêndice ladino sai com `retire`), os reforços entram numa rodada (`waves`),
//     uma segunda luta vem depois de um descanso curto (`second`), os NPCs sociais ficam fora. Os reforços e a
//     fase entram pelo joinCombatEvent (a fase com a iniciativa e o lugar da anterior), quem sai pelo leaveCombatEvent, e
//     um NPC chega na cena seguinte como estava na anterior pelo carryOverEvent, como o "Carry over" da tela (DDL-0384).
//   - Os dados são semeados (`--seed`): o mesmo seed repete a run. O rng do dado devolve 1..faces (o contrato do dice.js).
//   - A política é simples de propósito (o mais ferido primeiro, o melhor ataque, Fireball contra três ou mais): o teste
//     é do app, não da tática.
//   - O turno do jogador usa o melhor ataque de arma ou cantrip de dano do catálogo; o do monstro usa primeiro uma ação
//     com recarga pronta, às vezes uma magia de dano do bloco, e então o multiataque pelo caminho da tela (multiattackPlan e
//     multiattackEvents, uma forma sorteada; as ações que a forma usa à mão vão como salvaguarda); a área de um jogador
//     vai pelo "Log what they did" com a salvaguarda de cada alvo (DDL-0383).
//   - Na `runCombat`, a fase seguinte entra quando a anterior cai (o oblex) e os reforços entram no começo da rodada
//     marcada, com a iniciativa rolada à parte.
//   - O jogador lança Fireball (ou outra área de dano) quando há três ou mais inimigos de pé.
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { loadDb } from './lib/loadDb.js';
import { localBestiary } from './lib/wildShapeForms.js';
import { hashSeed, mulberry32 } from './lib/rng.js';
import { foundryToCharacter } from '../src/engine/foundryImport.js';
import { derivePlayCatalog } from '../src/engine/playCatalog.js';
import { screenCatalog } from '../src/engine/playView.js';
import { createPlayDoc, recordEvent, undoEvent, currentPlayState, hpView, deepEqual } from '../src/engine/playState.js';
import { rollTestEvent, rollAttackEvent, rollDamageEvent } from '../src/engine/playActions.js';
import { castWays, castEvent, spellAttackOf } from '../src/engine/playCast.js';
import { hurtEvent as playerHurt, deathSaveEvent, concentrationCheckEvent, healEvent as playerHeal } from '../src/engine/playHealth.js';
import { shortRestEvent, rollHitDie, hitDiceLeft } from '../src/engine/playRest.js';
import { effectiveAc } from '../src/engine/playEffects.js';
import { stateProblems } from './lib/sessionInvariants.js';
import { migrateAdventure, migrateNpc, migrateScene } from '../src/schema/adventure.js';
import { adventureFile } from '../src/schema/dmFiles.js';
import { applyCreaturePatch, patchFor } from '../src/engine/creaturePatch.js';
import { creatureStats } from '../src/engine/creature.js';
import { creatureSpells } from '../src/engine/creatureSpells.js';
import { multiattackPlan } from '../src/engine/multiattack.js';
import { pickCreature } from '../src/selector/entities/creature.js';
import * as S from '../src/engine/sceneState.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const PREMADES = 'DnD Source Material/Character Sheets in JSON/Standard Premade Characters';
const OUT = args.out || 'test-results/sim';

/** Quem é hostil em cada cena (o resto do elenco não luta) e quem entra depois, por aventura. */
const PLANS = {
  'Ep 01 · O Chalé dos Corvos': {
    skip: ['Madrina', 'Gaspar', 'Remi', 'Monique', 'Homem em trapos'],
    waves: { Ghoul: 2, 'Catherine Brantifax': 2 },
  },
  'Ep 02 · Uma Escuridão Profunda e Rastejante': {
    skip: ['Lukas Grosvenor', 'Astra Vorn', 'Madame Dalva', 'Dorival Cavaleiro', 'Nilo', 'Nilo (réplica)', 'Réplica (Vulto)'],
    later: { 'Oblex Transfigurado (fase 2)': 'Oblex Ancião (fase 1)', 'Apêndice Bárbaro': 'Oblex Ancião (fase 1)' },
    retire: { 'Oblex Ancião (fase 1)': ['Apêndice Ladino'] },
    alone: ['Caetano Haldane'],
  },
  'Book of the Raven (Candlekeep Mysteries)': {
    skip: ['Madrina Natterask', 'Taspar Hatchhill', 'Rennick Groka', 'Vinique', 'Raven', 'Wraith'],
    waves: { Ghoul: 2 },
    second: ['Wight', 'Warhorse Skeleton'],
  },
  'A Deep and Creeping Darkness (Candlekeep Mysteries)': {
    skip: ['Lukas Grosvenor', 'Astra Vorn'],
    calm: ['Vermeillon: Lurking Danger'],
  },
};

const PREMADE = { krusk: 'krusk-KruskLv', sefris: 'sefris-SefrisLv', morthos: 'morthos-MorthosLv', riswynn: 'riswynn-RiswynnLv' };
const AOE = new Set(['fireball', 'lightning bolt', 'cone of cold', 'hypnotic pattern', 'shatter', 'thunderwave']);
const WORDS = { one: 1, two: 2, three: 3, four: 4, uma: 1, um: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4 };

/** Os premades como personagens e catálogos de jogo. */
function loadParty(ids, level, db) {
  const files = fs.readdirSync(PREMADES);
  return ids.map((key) => {
    const prefix = PREMADE[key] ?? key;
    const file = files.find((f) => f.includes(prefix) && f.includes(`Lv${String(level).padStart(2, '0')}`));
    if (!file) throw new Error(`premade ausente: ${key} nível ${level}`);
    const character = foundryToCharacter(JSON.parse(fs.readFileSync(path.join(PREMADES, file), 'utf8')), db);
    return { key, name: character.meta?.name ?? key, character, base: derivePlayCatalog(character, db), doc: createPlayDoc(character.id), log: [] };
  });
}

/** A média de uma fórmula simples ("2d6 + 3" dá 10). */
function avgOf(formula) {
  let sum = 0;
  for (const [, sign, n, m, k] of String(formula ?? '').replace(/\s+/g, '').matchAll(/([+-]?)(?:(\d+)d(\d+)|(\d+))/g)) {
    const v = m ? (Number(n) * (Number(m) + 1)) / 2 : Number(k);
    sum += sign === '-' ? -v : v;
  }
  return sum;
}
const actionAvg = (a) => (a?.damage ?? []).reduce((s, d) => s + avgOf(d.formula), 0);

/** O ataque e as salvaguardas que o multiataque manda fazer, e quantos ataques. */
function multiattackOf(stats) {
  const all = [...(stats.actions ?? [])];
  const multi = all.find((a) => /multi/i.test(a.name));
  const attacks = all.filter((a) => a.attack && a.damage.length);
  const saves = all.filter((a) => !a.attack && a.save && a.damage.length && !/multi/i.test(a.name));
  const best = [...attacks].sort((x, y) => actionAvg(y) - actionAvg(x))[0] ?? null;
  if (!multi) return { attack: best, times: best ? 1 : 0, saves: best ? [] : saves.slice(0, 1) };
  const text = JSON.stringify(multi.text ?? '').toLowerCase();
  const named = attacks.filter((a) => text.includes(a.name.toLowerCase().replace(/\s*\{@recharge[^}]*\}/, '')));
  const word = Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(text));
  return {
    attack: [...(named.length ? named : attacks)].sort((x, y) => actionAvg(y) - actionAvg(x))[0] ?? null,
    times: word ? WORDS[word] : 2,
    saves: saves.filter((s) => text.includes(s.name.toLowerCase())),
  };
}


/** Confere o estado da cena depois de um evento, e que desfazer volta ao estado de antes. */
function checkScene(ctx, before, event) {
  const st = S.currentSceneState(ctx.doc);
  const undone = undoEvent(ctx.doc);
  if (undone && !deepEqual(S.currentSceneState(undone.doc), before)) ctx.bug(`desfazer "${event.label}" não volta ao estado de antes`);
  for (const g of ctx.groups) {
    if (!g.stats) continue;
    for (const m of g.members) {
      const raw = S.memberOf(st, m);
      if (raw.damage < 0 || raw.temp < 0) ctx.bug(`${m}: dano ou temporário negativo`);
      if (raw.damage > Math.max(0, g.max + raw.maxDelta)) ctx.bug(`${m}: dano ${raw.damage} acima do máximo ${g.max + raw.maxDelta}`);
      if ((raw.spent.legendary ?? 0) > g.stats.legendaryActions) ctx.bug(`${m}: ${raw.spent.legendary} ações lendárias gastas de ${g.stats.legendaryActions}`);
      for (const [k, n] of Object.entries(raw.spent)) {
        if (k.startsWith('recharge:') && n > 1) ctx.bug(`${m}: recarga ${k} gasta ${n} vezes`);
      }
      for (const mod of raw.modifiers ?? []) {
        if (mod.concentrationOf && !S.memberOf(st, mod.concentrationOf).concentration) ctx.bug(`${m}: ${mod.label} preso a uma concentração que acabou`);
      }
    }
  }
}

/** Confere a ficha de um jogador. */
function checkPlayer(ctx, pc) {
  const state = currentPlayState(pc.doc);
  for (const msg of stateProblems(screenCatalog(pc.base, state), state, new Set())) ctx.bug(`${pc.name}: ${msg}`);
}


/** Grava no documento da cena e confere. */
function dm(ctx, event) {
  if (!event) return null;
  const before = S.currentSceneState(ctx.doc);
  ctx.doc = recordEvent(ctx.doc, event).doc;
  checkScene(ctx, before, event);
  ctx.events.set(event.kind, (ctx.events.get(event.kind) ?? 0) + 1);
  return event;
}

/** Grava na ficha de um jogador e confere. */
function play(ctx, pc, event) {
  if (!event) return null;
  pc.doc = recordEvent(pc.doc, event).doc;
  checkPlayer(ctx, pc);
  return event;
}

const pcState = (pc) => currentPlayState(pc.doc);
const pcCatalog = (pc) => screenCatalog(pc.base, pcState(pc));
const pcHp = (pc) => hpView(pcState(pc), pc.base.stats?.hpMax ?? 0);
const pcUp = (pc) => pcHp(pc).current > 0;
const pcAlive = (pc) => !pcState(pc).death?.dead;

/** Os membros vivos de um grupo (com o PV de cada um). */
function aliveOf(ctx, g) {
  const st = S.currentSceneState(ctx.doc);
  return g.members.map((m) => ({ member: m, group: g, view: S.memberView(st, m, g.max) })).filter((x) => !x.view.down);
}
const foesAlive = (ctx) => ctx.foes.filter((g) => ctx.active.has(g.id)).flatMap((g) => aliveOf(ctx, g));

/** O dano de um jogador num membro: o "Log what they did" com o dano aplicado, e o save de concentração que ele pede. */
function hitFoe(ctx, pc, foe, amount, type, what, text) {
  const st = S.currentSceneState(ctx.doc);
  const target = { member: foe.member, name: ctx.nameOf(foe.member), max: foe.group.max, defenses: foe.group.defenses };
  const ev = dm(ctx, S.playerNoteEvent({ state: st, player: pc.name, what, text, targets: [target], amount, type, apply: true }));
  ctx.stat(pc.name, 'dealt', amount);
  for (const c of ev?.payload?.concentration ?? []) concentrationSave(ctx, c.member, c.dc);
}

/** O save de concentração de um membro (o botão do card de dano). */
function concentrationSave(ctx, member, dc) {
  const g = ctx.byId.get(member.replace(/#\d+$/, ''));
  const st = S.currentSceneState(ctx.doc);
  const view = S.memberView(st, member, g.max);
  if (!view.concentration) return;
  const bonus = g.stats.saves?.con != null ? Number(String(g.stats.saves.con).replace(/[^-\d]/g, '')) : g.stats.mods.con;
  const ev = dm(ctx, S.concentrationSaveEvent({ state: st, member, name: ctx.nameOf(member), dc, bonus, view, rng: ctx.dice }));
  ctx.note(`${ctx.nameOf(member)} save de concentração CD ${dc}: ${ev.payload.kept ? 'manteve' : 'perdeu'} ${ev.payload.name}`);
}

/** O turno de um jogador. */
function playerTurn(ctx, pc) {
  const state = pcState(pc);
  if (!pcAlive(pc)) return;
  if (!pcUp(pc)) {
    const ev = play(ctx, pc, deathSaveEvent({ state, catalog: pcCatalog(pc), rng: ctx.dice }));
    ctx.note(`${pc.name} (0 PV) teste contra a morte: ${ev.rolls.total} ${ev.payload.result ?? ''}`);
    return;
  }
  const catalog = pcCatalog(pc);
  const foes = foesAlive(ctx);
  if (!foes.length) return;
  const target = () => foesAlive(ctx).sort((a, b) => a.view.current - b.view.current)[0];

  for (const origin of catalog.spells ?? []) {
    for (const spell of origin.spells ?? []) {
      if (!AOE.has(spell.name.toLowerCase()) || foes.length < 3) continue;
      const ways = castWays(catalog, state, spell).filter((w) => w.left == null || w.left > 0);
      const way = ways.find((w) => w.kind === 'slot') ?? ways[0];
      if (!way) continue;
      play(ctx, pc, castEvent({ state, catalog, origin, spell, way }));
      const atk = spellAttackOf(origin, spell, way.level ?? spell.level);
      const dmg = play(ctx, pc, rollDamageEvent({ catalog: pcCatalog(pc), attack: atk, rng: ctx.dice }));
      const hit = foesAlive(ctx).slice(0, 4);
      const save = atk.save ? { ability: atk.save.ability, dc: atk.save.dc, onSave: 'half' } : null;
      const targets = hit.map((foe) => ({ member: foe.member, name: ctx.nameOf(foe.member), max: foe.group.max, defenses: foe.group.defenses, saveBonus: S.saveBonusOf(foe.group.stats, atk.save?.ability) }));
      const note = dm(ctx, S.playerNoteEvent({ state: S.currentSceneState(ctx.doc), player: pc.name, what: 'Spell', text: spell.name, targets, amount: dmg.rolls.total, type: atk.damage?.types?.[0] ?? '', apply: true, save, rng: ctx.dice }));
      ctx.stat(pc.name, 'dealt', note.ops.filter((o) => o.op === 'hp').reduce((s, o) => s + (o.damage ?? 0) - (o.temp ?? 0), 0));
      ctx.note(`${pc.name} lança ${spell.name} (${way.label}, sobravam ${way.left ?? "-"}; ${dmg.rolls.total} de dano) em ${hit.length} alvos`);
      return;
    }
  }

  const usable = (catalog.attacks ?? []).filter((a) => a.damage?.dice && (a.toHit || a.attack));
  let options = usable.filter((a) => a.equipped !== false);
  if (!options.length && usable.length) {
    options = usable;
    ctx.friction(`${pc.name} começa sem arma empunhada (o premade traz a arma guardada): o jogador a empunha no Inventory`);
  }
  const score = (a) => (avgOf(a.damage.dice) + (a.damage.bonus ?? 0)) * (/eldritch blast/i.test(a.name) ? 2 : 1);
  const attack = options.sort((x, y) => score(y) - score(x))[0];
  if (!attack) {
    ctx.note(`${pc.name} não tem ataque`);
    return;
  }
  const extra = (catalog.featureList ?? []).some((f) => /^Extra Attack/i.test(f.name)) && !['spell', 'cantrip'].includes(attack.kind) && !attack.cantrip;
  const beams = /eldritch blast/i.test(attack.name) ? (ctx.level >= 11 ? 3 : ctx.level >= 5 ? 2 : 1) : 1;
  const swings = extra ? 2 : beams;
  let smitten = false;
  let sneak = false;
  for (let i = 0; i < swings; i++) {
    const foe = target();
    if (!foe) return;
    const ac = S.memberEffective(foe.group.stats, foe.view).ac ?? foe.group.stats.ac.value ?? 10;
    const atkEv = play(ctx, pc, rollAttackEvent({ catalog: pcCatalog(pc), attack, rng: ctx.dice }));
    const crit = atkEv.rolls.natural === 20;
    const hits = crit || (atkEv.rolls.natural !== 1 && atkEv.rolls.total >= ac);
    ctx.stat(pc.name, hits ? 'hits' : 'misses', 1);
    if (!hits) continue;
    const opts = { critical: crit };
    if (/riswynn/i.test(pc.key) && !sneak) {
      opts.bonus = '3d6';
      sneak = true;
      ctx.friction('ataque furtivo: o simulador soma 3d6 pelo bônus livre (na tela é o extra do diálogo de dano)');
    }
    const dmg = play(ctx, pc, rollDamageEvent({ catalog: pcCatalog(pc), attack, options: opts, rng: ctx.dice }));
    let total = dmg.rolls.total;
    const type = dmg.payload?.types?.[0] ?? attack.damage?.types?.[0] ?? '';
    if (/krusk/i.test(pc.key) && !smitten) {
      const smite = (pcCatalog(pc).spells ?? []).flatMap((o) => o.spells.map((s) => ({ o, s }))).find((x) => /divine smite/i.test(x.s.name));
      const st = pcState(pc);
      const way = smite ? castWays(pcCatalog(pc), st, smite.s).find((w) => w.left == null || w.left > 0) : null;
      if (way && foe.view.current > total) {
        play(ctx, pc, castEvent({ state: st, catalog: pcCatalog(pc), origin: smite.o, spell: smite.s, way }));
        const sd = play(ctx, pc, rollDamageEvent({ catalog: pcCatalog(pc), attack: spellAttackOf(smite.o, smite.s, way.level ?? 1), options: { critical: crit }, rng: ctx.dice }));
        total += sd.rolls.total;
        smitten = true;
        ctx.note(`${pc.name} Divine Smite (+${sd.rolls.total})`);
      }
    }
    hitFoe(ctx, pc, foe, total, type, 'Attack', attack.name);
  }
}

/** O alvo de um monstro: um jogador de pé ao acaso (ou caído, se todos caíram). */
function pcTarget(ctx) {
  const up = ctx.party.filter(pcUp);
  const pool = up.length ? up : ctx.party.filter(pcAlive);
  return pool.length ? pool[Math.floor(ctx.rng() * pool.length)] : null;
}

/** O dano de um monstro num jogador: a rolagem no histórico do mestre, o Hurt na ficha do jogador, e a concentração dele. */
function hitPlayer(ctx, member, pc, action, critical, save = null) {
  const name = ctx.nameOf(member);
  const roll = dm(ctx, S.damageRollEvent({ label: `${name}: ${action.name} damage`, damage: action.damage, critical, modifiers: S.memberOf(S.currentSceneState(ctx.doc), member).modifiers, rng: ctx.dice, payload: { member } }));
  const type = action.damage.find((d) => d.type)?.type ?? '';
  const st = pcState(pc);
  const hurt = play(ctx, pc, playerHurt({ state: st, catalog: pcCatalog(pc), amount: roll.rolls.total, type, save, label: `${name}: ${action.name}` }));
  const applied = S.playerNoteEvent({ state: S.currentSceneState(ctx.doc), player: name, what: 'applied', targets: [{ key: `p:${pc.key}`, name: pc.name }], amount: roll.rolls.total, type });
  dm(ctx, { ...applied, payload: { ...applied.payload, source: member } });
  ctx.stat(pc.name, 'taken', hurt.payload?.taken ?? roll.rolls.total);
  const dc = hurt.payload?.concentrationDc;
  if (dc && pcState(pc).concentration) {
    const c = play(ctx, pc, concentrationCheckEvent({ state: pcState(pc), catalog: pcCatalog(pc), dc, rng: ctx.dice }));
    ctx.note(`${pc.name} save de concentração CD ${dc}: ${c.payload.kept ? 'manteve' : 'perdeu'}`);
  }
}

/** Um ataque de um membro num jogador. */
function attackPlayer(ctx, foe, action, rolled = null) {
  const pc = pcTarget(ctx);
  if (!pc) return;
  const ac = effectiveAc(pcCatalog(pc), pcState(pc)) ?? pc.base.stats?.ac ?? 10;
  const v = foe.view;
  const ev = dm(ctx, rolled ?? S.testEvent({ label: `${ctx.nameOf(foe.member)}: ${action.name}`, bonus: action.attack.bonus ?? 0, kind: 'attack', conditions: v.conditions, exhaustion: v.exhaustion, modifiers: v.modifiers, rng: ctx.dice, payload: { member: foe.member } }));
  const crit = ev.rolls.natural === 20;
  const down = !pcUp(pc);
  if (crit || down || (ev.rolls.natural !== 1 && ev.rolls.total >= ac)) hitPlayer(ctx, foe.member, pc, action, crit || down);
}

/** Uma ação de salvaguarda de um membro contra um jogador (ou contra todos, numa área). */
function savePlayer(ctx, foe, action, all = false) {
  const targets = all ? ctx.party.filter(pcUp) : [pcTarget(ctx)].filter(Boolean);
  for (const pc of targets) {
    const ev = play(ctx, pc, rollTestEvent({ catalog: pcCatalog(pc), test: { type: 'save', id: action.save.ability }, name: `${action.save.ability.toUpperCase()} save`, rng: ctx.dice }));
    const saved = ev.rolls.total >= (action.save.dc ?? 10);
    hitPlayer(ctx, foe.member, pc, action, false, saved ? 'saved' : 'failed');
  }
}

/** O turno de uma unidade de monstros ou NPCs. */
function creatureTurn(ctx, unit) {
  const g = ctx.byId.get(unit.groupId ?? unit.id);
  if (!g?.stats) return;
  for (const member of unit.members ?? g.members) {
    const st = S.currentSceneState(ctx.doc);
    const view = S.memberView(st, member, g.max);
    if (view.down || !ctx.party.some(pcAlive)) continue;
    const foe = { member, group: g, view };
    const ready = (g.stats.actions ?? []).map((a, i) => ({ a, i })).find(({ a, i }) => a.recharge && !view.spent[`recharge:actions:${i}`] && a.damage.length);
    if (ready) {
      dm(ctx, S.spendEvent({ member, name: ctx.nameOf(member), action: ready.a, section: 'actions', index: ready.i }));
      if (ready.a.save) savePlayer(ctx, foe, ready.a, true);
      else if (ready.a.attack) attackPlayer(ctx, foe, ready.a);
      continue;
    }
    const spells = creatureSpells(g.stats, ctx.db);
    const castable = spells.flatMap((grp) => grp.rows.map((row, i) => ({ grp, row, i }))).filter(({ grp, row }) => row.action?.damage?.length && grp.cost === 'action'
      && (!row.use || (row.use.max && (view.spent[row.use.key] ?? 0) < row.use.max) || (row.use.recharge && !view.spent[row.use.key])));
    if (castable.length && ctx.rng() < 0.5) {
      const pick = castable.sort((x, y) => actionAvg(y.row.action) - actionAvg(x.row.action))[0];
      dm(ctx, S.castSpellEvent({ state: st, member, name: ctx.nameOf(member), group: pick.grp, row: pick.row, index: pick.i }));
      const action = { ...pick.row.action, name: pick.row.name };
      if (action.attack) attackPlayer(ctx, foe, action);
      else if (action.save) savePlayer(ctx, foe, action, AOE.has(pick.row.name.toLowerCase()));
      else hitPlayer(ctx, member, pcTarget(ctx) ?? ctx.party[0], action, false);
      ctx.note(`${ctx.nameOf(member)} lança ${pick.row.name}`);
      continue;
    }
    const read = multiattackPlan(g.stats);
    if (read) {
      const option = read.options[Math.floor(ctx.rng() * read.options.length)];
      for (const ev of S.multiattackEvents({ member, name: ctx.nameOf(member), stats: g.stats, option, conditions: view.conditions, exhaustion: view.exhaustion, modifiers: view.modifiers, rng: ctx.dice })) {
        if (!ctx.party.some(pcUp)) break;
        attackPlayer(ctx, foe, g.stats.actions[Number(ev.payload.attackKey.split(':').pop())], ev);
      }
      for (const use of option.uses) {
        const a = g.stats.actions.find((x) => x.name.replace(/\s*[{(].*$/, '') === use && x.save && x.damage.length);
        if (a) savePlayer(ctx, foe, a);
      }
      continue;
    }
    const plan = multiattackOf(g.stats);
    if (plan.attack) {
      if (plan.times > 1) ctx.friction('multiataque que a ficha não lê: o mestre toca Attack várias vezes');
      for (let k = 0; k < plan.times; k++) attackPlayer(ctx, foe, plan.attack);
    }
    for (const s of plan.saves) savePlayer(ctx, foe, s);
    if (!plan.attack && !plan.saves.length) ctx.note(`${ctx.nameOf(member)} não tem ação de dano`);
  }
}

/** Depois do turno de um jogador, cada monstro com ação lendária usa uma (metade das vezes). */
function legendaryAfter(ctx) {
  for (const g of ctx.foes.filter((x) => ctx.active.has(x.id) && x.stats?.legendaryActions)) {
    for (const foe of aliveOf(ctx, g)) {
      if ((foe.view.spent.legendary ?? 0) >= g.stats.legendaryActions || ctx.rng() < 0.5) continue;
      const atk = (g.stats.legendary ?? []).find((a) => a.attack && a.damage.length) ?? multiattackOf(g.stats).attack;
      if (!atk) continue;
      dm(ctx, S.legendaryEvent({ member: foe.member, name: ctx.nameOf(foe.member), mode: 'spend' }));
      attackPlayer(ctx, { ...foe, view: S.memberView(S.currentSceneState(ctx.doc), foe.member, g.max) }, atk);
    }
  }
}

/** Um combate até um dos lados cair (ou 30 rodadas). */
function runCombat(ctx, scene, only = null) {
  const plan = ctx.plan;
  ctx.foes = ctx.groups.filter((g) => g.kind !== 'player' && g.stats && !(plan.skip ?? []).includes(g.name)
    && (only ? only.includes(g.name) : !(plan.second ?? []).includes(g.name)));
  const waves = only ? {} : plan.waves ?? {};
  ctx.active = new Set(ctx.foes.filter((g) => !(plan.later ?? {})[g.name] && !waves[g.name]).map((g) => g.id));
  if (!ctx.foes.length || !foesAlive(ctx).length && !ctx.foes.some((g) => !ctx.active.has(g.id) && aliveOf(ctx, g).length)) return null;
  const players = Object.fromEntries(ctx.party.map((pc) => {
    const ev = play(ctx, pc, rollTestEvent({ catalog: pcCatalog(pc), test: { type: 'initiative' }, name: 'Initiative', rng: ctx.dice }));
    return [`p:${pc.key}`, ev.rolls.total];
  }));
  const st0 = S.currentSceneState(ctx.doc);
  const marks = Object.fromEntries(ctx.foes.map((g) => [g.id, S.memberView(st0, g.members[0], g.max)]));
  const all0 = ctx.groups.filter((g) => g.kind === 'player' || ctx.foes.includes(g));
  dm(ctx, S.startCombatEvent({ state: st0, groups: all0, bonus: ctx.bonus, marks, players, waiting: ctx.foes.filter((g) => !ctx.active.has(g.id)).map((g) => g.id), rng: ctx.dice }));
  ctx.note(`Combate: ${ctx.foes.filter((g) => ctx.active.has(g.id)).map((g) => `${g.name}${g.members.length > 1 ? ` x${g.members.length}` : ''}`).join(', ')}`);
  let guard = 0;
  while (guard++ < 400) {
    const st = S.currentSceneState(ctx.doc);
    const groups = ctx.groups.filter((g) => g.kind === 'player' || ctx.active.has(g.id));
    const order = S.initiativeOrder(st, groups, ctx.bonus);
    const unit = order.find((u) => u.id === st.combat.turn);
    if (unit) {
      if (unit.kind === 'player') {
        const pc = ctx.party.find((p) => `p:${p.key}` === unit.id);
        if (pc) playerTurn(ctx, pc);
        legendaryAfter(ctx);
      } else creatureTurn(ctx, unit);
    }
    for (const g of ctx.foes.filter((x) => waves[x.name] && !ctx.active.has(x.id))) {
      const round = S.currentSceneState(ctx.doc).combat.round;
      if (round < waves[g.name]) continue;
      ctx.active.add(g.id);
      const stNow = S.currentSceneState(ctx.doc);
      const value = dm(ctx, S.joinCombatEvent({ state: stNow, group: g, bonus: ctx.bonus[g.id] ?? 0, view: S.memberView(stNow, g.members[0], g.max), rng: ctx.dice })).ops[0].value;
      ctx.note(`Rodada ${round}: ${g.name}${g.members.length > 1 ? ` x${g.members.length}` : ''} entra (iniciativa ${value})`);
    }
    for (const [later, before] of Object.entries(plan.later ?? {})) {
      const lg = ctx.foes.find((g) => g.name === later);
      const bg = ctx.foes.find((g) => g.name === before);
      if (lg && bg && !ctx.active.has(lg.id) && ctx.active.has(bg.id) && !aliveOf(ctx, bg).length) {
        const stNow = S.currentSceneState(ctx.doc);
        const activeGroups = ctx.groups.filter((g) => g.kind === 'player' || ctx.active.has(g.id));
        const sameAs = S.initiativeOrder(stNow, activeGroups, ctx.bonus).find((u) => u.id === bg.id);
        ctx.active.add(lg.id);
        const value = dm(ctx, S.joinCombatEvent({ state: stNow, group: lg, sameAs, replaces: true })).ops[0].value;
        ctx.active.delete(bg.id);
        ctx.note(`${before} cai: ${later} entra com a iniciativa ${value}`);
        for (const gone of (plan.retire ?? {})[before] ?? []) {
          const rg = ctx.foes.find((g) => g.name === gone);
          if (!rg || !ctx.active.has(rg.id)) continue;
          const stNow2 = S.currentSceneState(ctx.doc);
          const activeNow = ctx.groups.filter((g) => g.kind === 'player' || ctx.active.has(g.id));
          const unitOut = S.initiativeOrder(stNow2, activeNow, ctx.bonus).find((u) => u.id === rg.id);
          ctx.active.delete(rg.id);
          if (unitOut) dm(ctx, S.leaveCombatEvent({ state: stNow2, unit: unitOut, groups: activeNow, bonus: ctx.bonus }));
          ctx.note(`${gone} sai do combate (vira o novo apêndice)`);
        }
      }
    }
    if (!foesAlive(ctx).length) {
      ctx.note(`Vitória na rodada ${S.currentSceneState(ctx.doc).combat.round}`);
      break;
    }
    if (!ctx.party.some((pc) => pcUp(pc))) {
      const anyStable = ctx.party.some((pc) => pcAlive(pc));
      if (!anyStable || ctx.party.every((pc) => !pcUp(pc))) {
        ctx.note(`Todos caídos na rodada ${S.currentSceneState(ctx.doc).combat.round} (${ctx.party.map((pc) => `${pc.name}: ${pcState(pc).death.dead ? 'morto' : `${pcState(pc).death.success} sucessos, ${pcState(pc).death.failure} falhas`}`).join('; ')})`);
        ctx.tpk = true;
        ctx.tpkScene = ctx.scene;
        ctx.standing = foesAlive(ctx).map((f) => `${ctx.nameOf(f.member)} ${f.view.current}/${f.view.max}`).join(', ');
        ctx.note(`De pé do outro lado: ${ctx.standing}`);
        break;
      }
    }
    const st2 = S.currentSceneState(ctx.doc);
    if (st2.combat.round > 30) {
      ctx.note('Parado em 30 rodadas');
      break;
    }
    dm(ctx, S.nextTurnEvent({ state: st2, groups: ctx.groups.filter((g) => g.kind === 'player' || ctx.active.has(g.id)), bonus: ctx.bonus, statsOf: (u) => ctx.byId.get(u.groupId ?? u.id)?.stats ?? null, maxOf: (u) => ctx.byId.get(u.groupId ?? u.id)?.max ?? 0, rng: ctx.dice }));
  }
  const rounds = S.currentSceneState(ctx.doc).combat.round;
  dm(ctx, S.endCombatEvent({ state: S.currentSceneState(ctx.doc) }));
  if (Object.keys(S.currentSceneState(ctx.doc).initiative).length) ctx.bug('a iniciativa ficou depois do fim do combate');
  return rounds;
}

/** Depois do combate: quem caiu é estabilizado e cura 1, e o grupo faz um descanso curto com dados de vida. */
function afterCombat(ctx) {
  for (const pc of ctx.party) {
    if (!pcAlive(pc)) continue;
    if (!pcUp(pc)) play(ctx, pc, playerHeal({ state: pcState(pc), catalog: pcCatalog(pc), amount: 1 }));
    const spends = [];
    let st = pcState(pc);
    const hp = () => hpView(st, pc.base.stats?.hpMax ?? 0);
    for (const dice of hitDiceLeft(pcCatalog(pc), st)) {
      for (let k = 0; k < dice.left && hp().current + spends.reduce((s, x) => s + (x.healed ?? 0), 0) < hp().max * 0.7; k++) {
        spends.push(rollHitDie({ catalog: pcCatalog(pc), faces: dice.faces, rng: ctx.dice, rest: true }));
      }
    }
    play(ctx, pc, shortRestEvent({ state: st, catalog: pcCatalog(pc), rng: ctx.dice, spends }));
    st = pcState(pc);
  }
}


const db = loadDb();
const bestiary = localBestiary();
const file = JSON.parse(fs.readFileSync(args.file, 'utf8'));
const adventure = migrateAdventure(file.adventure);
const scenes = (file.scenes ?? []).map(migrateScene).sort((a, b) => a.order - b.order);
const npcs = (file.npcs ?? []).map(migrateNpc);
const level = Number(args.level) || 5;
const partyIds = String(args.party || 'krusk,sefris,morthos,riswynn').split(',');
const seed = Number(args.seed) || 1;
const rng = mulberry32(hashSeed(adventure.name, seed));
const ctx = {
  db,
  rng,
  dice: (faces) => 1 + Math.floor(rng() * faces),
  plan: PLANS[adventure.name] ?? {},
  party: loadParty(partyIds, level, db),
  bugs: [],
  frictions: new Map(),
  events: new Map(),
  stats: new Map(),
  lines: [],
  carry: {},
  doc: null,
  sceneName: '',
  level: Number(args.level) || 5,
};
ctx.bug = (msg) => ctx.bugs.push(`[${ctx.scene ?? '-'}] ${msg}`);
ctx.friction = (msg) => ctx.frictions.set(msg, (ctx.frictions.get(msg) ?? 0) + 1);
ctx.note = (msg) => ctx.lines.push(`  - ${msg}`);
ctx.stat = (who, k, n) => {
  const s = ctx.stats.get(who) ?? { dealt: 0, taken: 0, hits: 0, misses: 0 };
  s[k] += n;
  ctx.stats.set(who, s);
};
const advParty = ctx.party.map((pc) => ({ id: pc.key, name: pc.name, level }));
fs.mkdirSync(OUT, { recursive: true });
const slug = adventure.name.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const docs = [];
for (const scene of scenes) {
  if (ctx.tpk) break;
  ctx.scene = scene.name;
  const groups = S.sceneGroups(scene, { ...adventure, party: advParty }, npcs).map((g) => {
    if (g.kind === 'player') return { ...g, raw: null, stats: null };
    const base = g.block ? { ...g.block, name: g.name } : g.ref ? pickCreature(bestiary, g.ref.name, g.ref.source) : null;
    if (!base) {
      ctx.bug(`${g.name}: sem bloco na fonte`);
      return { ...g, raw: null, stats: null };
    }
    const raw = applyCreaturePatch(base, patchFor(g, adventure, npcs));
    const stats = creatureStats(raw);
    return { ...g, raw, stats, max: stats.hp.value ?? 0, defenses: S.defensesOf(stats) };
  });
  ctx.groups = groups;
  ctx.byId = new Map(groups.map((g) => [g.id, g]));
  ctx.bonus = Object.fromEntries(groups.filter((g) => g.stats).map((g) => [g.id, g.stats.initiative]));
  ctx.nameOf = (member) => {
    const g = ctx.byId.get(String(member).replace(/#\d+$/, ''));
    return g ? (g.members.length > 1 ? `${g.name} ${g.members.indexOf(member) + 1}` : g.name) : member;
  };
  if (ctx.doc) {
    for (const [m, x] of Object.entries(S.currentSceneState(ctx.doc).members ?? {})) if (m.startsWith('n:') && !S.isFresh(x)) ctx.carry[m] = { scene: ctx.sceneName, state: x };
  }
  ctx.doc = S.createSceneDoc(scene.id);
  ctx.sceneName = scene.name;
  for (const g of groups.filter((x) => x.kind === 'npc' && x.stats)) {
    for (const m of g.members) {
      const c = ctx.carry[m];
      if (!c) continue;
      const ev = dm(ctx, S.carryOverEvent({ state: S.currentSceneState(ctx.doc), member: m, name: g.name, max: g.max, from: c }));
      ctx.note(`${g.name} chega como estava em ${c.scene}: ${ev.payload.lines.join(', ')}`);
    }
  }
  ctx.lines.push(`\n### ${scene.name}`);
  const calm = (ctx.plan.calm ?? []).includes(scene.name);
  let rounds = calm ? null : runCombat(ctx, scene);
  const second = (ctx.plan.second ?? []).filter((n) => groups.some((g) => g.name === n));
  if (rounds != null && second.length && !ctx.tpk) {
    afterCombat(ctx);
    ctx.lines.push(`  - Descanso curto, depois a segunda luta da cena (grupo: ${ctx.party.map((pc) => `${pc.name} ${pcHp(pc).current}/${pcHp(pc).max}`).join(', ')}):`);
    rounds += runCombat(ctx, scene, second) ?? 0;
  }
  if (rounds == null) ctx.lines.push('  - Sem combate (exploração e conversa).');
  else {
    afterCombat(ctx);
    ctx.lines.push(`  - Duração: ${rounds} rodadas; ${ctx.doc.events.length} eventos no histórico da cena.`);
    ctx.lines.push(`  - Grupo depois do descanso curto: ${ctx.party.map((pc) => `${pc.name} ${pcHp(pc).current}/${pcHp(pc).max}${pcAlive(pc) ? '' : ' (morto)'}`).join(', ')}`);
  }
  docs.push(ctx.doc);
}

const md = [
  `# Run simulada: ${adventure.name}`,
  '',
  `Grupo: ${ctx.party.map((pc) => `${pc.name} (${(pc.character.classes ?? []).map((c) => c.classId).join('/')})`).join(', ')}, nível ${level}. Semente ${seed}.`,
  ctx.tpk ? '**Resultado: o grupo caiu.**' : '**Resultado: o grupo chegou ao fim.**',
  '',
  '## Cenas',
  ...ctx.lines,
  '',
  '## Por personagem',
  ...[...ctx.stats].map(([who, s]) => `- ${who}: ${s.hits} acertos, ${s.misses} erros, ${s.dealt} de dano causado, ${s.taken} de dano recebido`),
  '',
  '## Atritos (o que a tela não faz e o mestre faz à mão)',
  ...([...ctx.frictions].map(([m, n]) => `- ${m} (${n}x)`).concat(ctx.frictions.size ? [] : ['- nenhum'])),
  '',
  '## Problemas (invariantes violados)',
  ...(ctx.bugs.length ? ctx.bugs.map((b) => `- ${b}`) : ['- nenhum']),
  '',
  `Eventos do mestre: ${[...ctx.events].map(([k, n]) => `${k} ${n}`).join(', ')}`,
].join('\n');
fs.writeFileSync(path.join(OUT, `${slug}.md`), md);
const after = adventureFile({ ...adventure, name: `${adventure.name} (run simulada)`, party: advParty }, scenes, npcs, docs.filter((d) => d.events.length));
fs.writeFileSync(path.join(OUT, `${slug}.flyby-adventure.json`), JSON.stringify(after));
console.log(`${adventure.name}: ${ctx.tpk ? `TPK em ${ctx.tpkScene} (de pé: ${ctx.standing})` : 'fim'}, ${ctx.bugs.length} problemas, ${ctx.frictions.size} atritos -> ${path.join(OUT, `${slug}.md`)}`);
process.exitCode = ctx.bugs.length ? 1 : 0;
