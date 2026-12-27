// =============================================================================
// playCombat.test: testes do modo combate leve
// =============================================================================
// FUNÇÕES
//   seq(...values): um rng que devolve os valores em ordem e falha se acabarem.
//   st(patch): um estado de jogo com o patch por cima do descansado.
//   run(state, event): o estado depois das operações do evento.
//
// DECISÕES E ARMADILHAS
//   - A expiração é testada nas duas bordas: a rodada em que o efeito ainda vale
//     e a primeira em que já não vale.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { sequenceRng } from './dice';
import { emptyPlayState, applyOp } from './playState';
import {
  roundsOf, costOfActivation, startCombatEvent, joinFightEvent, nextTurnEvent, endCombatEvent, economyOp, withRounds, movementLeft, moveEvent, standFeet, standUpEvent, dashEvent, readyEvent, readiedReactionEvent,
} from './playCombat';
import { effectiveSpeeds } from './playEffects';
import { castEvent } from './playCast';

const seq = (...values) => sequenceRng(values, () => {
  throw new Error('rolou um dado a mais');
});
const st = (patch = {}) => ({ ...emptyPlayState(), ...patch });
const run = (state, event) => event.ops.reduce(applyOp, state);
const catalog = { checks: { initiative: { bonus: 3 } }, rollData: {}, resources: [{ key: 'slot:1', kind: 'slot', level: 1, max: 2 }] };

describe('durações e custos', () => {
  it('lê a duração do 5etools em rodadas', () => {
    expect(roundsOf([{ type: 'timed', duration: { type: 'minute', amount: 1 }, concentration: true }])).toBe(10);
    expect(roundsOf([{ type: 'timed', duration: { type: 'hour', amount: 1 } }])).toBe(600);
    expect(roundsOf([{ type: 'timed', duration: { type: 'round', amount: 1 } }])).toBe(1);
    expect(roundsOf([{ type: 'instant' }])).toBeNull();
  });

  it('o custo do turno de uma ativação', () => {
    expect(costOfActivation('bonus')).toBe('bonus');
    expect(costOfActivation('minute')).toBeNull();
  });
});

describe('combate', () => {
  it('começar rola a iniciativa e abre a rodada 1', () => {
    const e = startCombatEvent({ catalog, rng: seq(12) });
    expect(e.rolls.total).toBe(15);
    expect(run(st(), e).combat).toEqual({ round: 1, initiative: 15, used: {} });
  });

  it('a economia é marcada em combate e nada fora dele', () => {
    const s = st({ combat: { round: 2, initiative: 10, used: {} } });
    expect(applyOp(s, economyOp(s, 'action')).combat.used).toEqual({ action: true });
    expect(economyOp(st(), 'action')).toBeNull();
    expect(economyOp(s, 'minute')).toBeNull();
  });

  it('o turno seguinte avança a rodada e devolve ação, bônus e reação', () => {
    const s = st({ combat: { round: 2, initiative: 10, used: { action: true, reaction: true } } });
    expect(run(s, nextTurnEvent({ state: s })).combat).toEqual({ round: 3, initiative: 10, used: {} });
  });

  it('um efeito de 1 minuto lançado na rodada 2 vale até a 11 e some no começo da 12', () => {
    const fx = withRounds({ id: 'f', label: 'Divine Favor', effects: [] }, st({ combat: { round: 2, used: {} } }), 10);
    expect(fx).toMatchObject({ rounds: 10, startRound: 2 });
    const at = (round) => st({ combat: { round, used: {} }, modifiers: [fx] });
    expect(run(at(10), nextTurnEvent({ state: at(10) })).modifiers).toHaveLength(1);
    expect(run(at(11), nextTurnEvent({ state: at(11) })).modifiers).toEqual([]);
    expect(withRounds(fx, st(), 10)).toBe(fx);
  });

  it('a concentração lançada em combate expira com a duração, levando os efeitos dela', () => {
    const bless = { key: 'spell:c|Bless', name: 'Bless', level: 1, concentration: true, durationRounds: 10, mechanics: {} };
    const s0 = st({ combat: { round: 1, used: {} } });
    const s1 = run(s0, castEvent({ state: s0, origin: { key: 'c' }, spell: bless, way: { id: 'slot:1', key: 'slot:1', level: 1, left: 2 }, onSelf: true }));
    expect(s1.concentration.expiresRound).toBe(11);
    const s10 = { ...s1, combat: { ...s1.combat, round: 10 } };
    const s11 = run(s10, nextTurnEvent({ state: s10 }));
    expect(s11.concentration).toBeNull();
    expect(s11.modifiers).toEqual([]);
  });

  it('terminar fecha o combate', () => {
    const s = st({ combat: { round: 4, used: {} } });
    const e = endCombatEvent({ state: s });
    expect(run(s, e).combat).toBeNull();
    expect(e.payload.rounds).toBe(4);
  });
});

describe('movimento', () => {
  it('andar, o Dash e o próximo turno', () => {
    const s0 = st({ combat: { round: 1, used: {} } });
    const s1 = run(s0, moveEvent({ state: s0, feet: 20, speed: 30 }));
    expect(movementLeft(s1, 30)).toBe(10);
    const d = dashEvent({ state: s1, speed: 30 });
    expect(d.payload.left).toBe(40);
    const s2 = run(s1, d);
    expect(s2.combat.used).toEqual({ move: 20, dash: 1, action: true });
    expect(movementLeft(run(s2, moveEvent({ state: s2, feet: 45, speed: 30 })), 30)).toBe(-5);
    expect(run(s2, nextTurnEvent({ state: s2 })).combat.used).toEqual({});
  });

  it('levantar custa metade do Speed, ou os pés que a feature diz, e tira o Prone', () => {
    expect(standFeet(35)).toBe(17);
    expect(standFeet(30, [{ entries: ['When you have the {@condition Prone|XPHB} condition, you can right yourself with only 5 feet of movement.'] }])).toBe(5);
    expect(standFeet(0)).toBeNull();
    const s0 = st({ combat: { round: 1, used: { move: 10 } }, conditions: { prone: 1 } });
    const e = standUpEvent({ state: s0, feet: 15, speed: 30 });
    expect(e.payload.left).toBe(5);
    const s1 = run(s0, e);
    expect(s1.conditions.prone ?? 0).toBe(0);
    expect(movementLeft(s1, 30)).toBe(5);
  });

  it('fora de combate não grava nada; os deslocamentos sentem a exaustão e o Grappled', () => {
    expect(moveEvent({ state: st(), feet: 10, speed: 30 }).ops).toEqual([]);
    const cat = { stats: { speeds: { walk: { feet: 30 }, fly: { feet: 30, note: 'not in heavy armor' } } } };
    expect(effectiveSpeeds(cat, st({ conditions: { exhaustion: 2 } }))).toEqual({
      walk: { feet: 20, base: 30 }, fly: { feet: 20, base: 30, note: 'not in heavy armor' },
    });
    expect(effectiveSpeeds(cat, st({ conditions: { grappled: 1 } })).fly.feet).toBe(0);
  });
});

describe('Dash com deslocamento', () => {
  it('o Dash anda junto no mesmo evento', () => {
    const s = st({ combat: { round: 1, used: { move: 10 } } });
    const d = dashEvent({ state: s, speed: 30, feet: 25 });
    expect(d.payload.left).toBe(25);
    expect(run(s, d).combat.used).toEqual({ move: 35, dash: 1, action: true });
    expect(d.label).toBe('Dash, 25 ft');
  });
});

describe('Dash com outro custo e Ready', () => {
  const inCombat = (used = {}) => ({ ...emptyPlayState('x'), combat: { round: 2, initiative: 14, used } });
  const combatOf = (state, e) => e.ops.find((o) => o.op === 'combat').value;
  it('o Dash gasta o custo dado: a ação, a Bonus Action, ou nada', () => {
    expect(combatOf(null, dashEvent({ state: inCombat(), speed: 30 })).used).toMatchObject({ action: true, dash: 1 });
    const bonus = combatOf(null, dashEvent({ state: inCombat(), speed: 30, cost: 'bonus' })).used;
    expect(bonus).toMatchObject({ bonus: true, dash: 1 });
    expect(bonus.action).toBeUndefined();
    const free = combatOf(null, dashEvent({ state: inCombat({ bonus: true }), speed: 30, cost: null })).used;
    expect(free).toMatchObject({ bonus: true, dash: 1 });
    expect(free.action).toBeUndefined();
  });
  it('o Ready gasta a ação e guarda o gatilho; o gatilho gasta a reação; o Next turn o esquece', () => {
    const s = inCombat();
    const r = readyEvent({ state: s, trigger: 'the goblin opens the door' });
    expect(r.label).toBe('Ready: the goblin opens the door');
    const after = { ...s, combat: combatOf(s, r) };
    expect(after.combat.used).toMatchObject({ action: true, readied: 'the goblin opens the door' });
    const fired = combatOf(after, readiedReactionEvent({ state: after }));
    expect(fired.used).toMatchObject({ action: true, reaction: true });
    expect(fired.used.readied).toBeUndefined();
    expect(combatOf(after, nextTurnEvent({ state: after })).used).toEqual({});
  });
});


describe('começo do turno: Heroism', () => {
  it('dá os temporários do modificador no começo do turno, ficando com o maior', () => {
    const combat = { round: 1, used: {} };
    const s = st({ combat, modifiers: [{ id: 'h', label: 'Heroism', turnTemp: 4 }] });
    const e = nextTurnEvent({ state: s });
    expect(run(s, e).tempHp).toBe(4);
    expect(e.payload.tempHp).toBe(4);
    const more = st({ combat, tempHp: 6, modifiers: [{ id: 'h', label: 'Heroism', turnTemp: 4 }] });
    expect(run(more, nextTurnEvent({ state: more })).tempHp).toBe(6);
    const partial = st({ combat, tempHp: 1, modifiers: [{ id: 'h', label: 'Heroism', turnTemp: 4 }] });
    expect(run(partial, nextTurnEvent({ state: partial })).tempHp).toBe(4);
  });
});

describe('Nose for Trouble', () => {
  const nose = { ...catalog, rollData: { details: { level: 6 } }, featureList: [{ name: 'Nose for Trouble', entries: ['The first time you take damage after you roll Initiative, you reduce the damage you take by your level (to a minimum of 0 damage).'] }] };
  it('rolar a iniciativa põe a redução pelo nível; o fim do combate a tira se não foi usada', () => {
    const e = startCombatEvent({ catalog: nose, rng: seq(10) });
    const s = run(st(), e);
    expect(s.modifiers[0].reduceNext).toBe(6);
    expect(run(s, endCombatEvent({ state: s })).modifiers).toEqual([]);
    expect(run(st(), startCombatEvent({ catalog, rng: seq(10) })).modifiers).toEqual([]);
  });
});

describe('no passo do mestre', () => {
  it('entra na rodada em que ele está, e a vez seguinte pula as que o celular perdeu', () => {
    const s = run(st(), joinFightEvent({ catalog, round: 3, initiative: 14 }));
    expect(s.combat).toEqual({ round: 3, initiative: 14, used: {} });
    const busy = { ...s, combat: { ...s.combat, used: { action: true } }, modifiers: [{ id: 'b', label: 'Bless', rounds: 3, startRound: 3 }] };
    const near = run(busy, nextTurnEvent({ state: busy, round: 5 }));
    expect([near.combat.round, near.combat.used, near.modifiers.length]).toEqual([5, {}, 1]);
    expect(run(busy, nextTurnEvent({ state: busy, round: 7 })).modifiers).toEqual([]);
  });
});
