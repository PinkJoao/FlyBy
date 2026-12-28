// =============================================================================
// trials.test: o que o ambiente cobra, contra o texto do SRD 5.2
// =============================================================================
// O QUE FAZ
//   As horas de frio e de calor, os minutos na água gelada, a fome e a sede, o fogo, a falta de ar, o gelo e a queda, com os dados combinados.
//
// FUNÇÕES
//   at(...names): uma cena com esses lugares. run(state, event): a cena depois do evento. die(n): um rng que sempre dá essa face.
//   wolf(more), aria(more): uma criatura e uma jogadora ligada. dcs(state, seconds, who): as CDs que esse tempo pede.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { conditionEvent } from './playEffects';
import { applyEvent, emptyPlayState } from './playState';
import { applySceneEvent, emptySceneState, markEvent, memberOf, offTurnReminders, sceneClock, sceneConditionEvent, sceneOf } from './sceneState';
import { askEvents, askNoteEvent, newAsk, readAsk } from './sessionAsk';
import { burnEvent, chokeEvent, fallEvent, iceBreaksEvent, iceEvent, iceHoldsEvent, landEvent, passTimeEvent, putOutEvent, sceneTests } from './trials';

const run = (state, event) => applySceneEvent(state, event);
const at = (...names) => names.reduce((s, name) => run(s, sceneConditionEvent({ name, on: true })), emptySceneState());
const die = (n) => () => n;
const LOW = die(1);
const HIGH = die(20);
const HOUR = 3600;
const wolf = (more = {}) => ({ key: 'w#1', name: 'Wolf', linked: false, con: 12, save: 1, conditions: [], exhaustion: 0, resist: [], ...more });
const aria = (more = {}) => ({ key: 'p:a', name: 'Aria', linked: true, characterId: 'c1', con: 14, save: 2, conditions: [], exhaustion: 0, resist: [], ...more });
const dcs = (state, seconds, who = wolf()) => sceneTests({ places: Object.values(sceneOf(state).conditions), clock: sceneClock(state), seconds, who }).map((t) => t.dcs);

describe('o tempo num lugar', () => {
  it('o frio pede uma por hora completa, DC 10, e quem resiste passa', () => {
    expect(dcs(at('Extreme Cold'), 1800)).toEqual([]);
    expect(dcs(at('Extreme Cold'), 8 * HOUR)).toEqual([Array(8).fill(10)]);
    expect(sceneTests({ places: [{ name: 'Extreme Cold', at: 0 }], clock: 0, seconds: HOUR, who: wolf({ resist: ['cold'] }) })[0].spared).toBe('resists cold');
  });

  it('meias horas somam uma hora', () => {
    const s = run(at('Extreme Cold'), passTimeEvent({ state: at('Extreme Cold'), seconds: 600 }));
    expect(sceneClock(s)).toBe(600);
    expect(dcs(s, 3000)).toEqual([[10]]);
  });

  it('o calor sobe 1 por hora desde que entrou na cena, e a armadura pesa', () => {
    const s = at('Extreme Heat');
    expect(dcs(s, 3 * HOUR)).toEqual([[5, 6, 7]]);
    expect(dcs(run(s, { ops: [{ op: 'clock', add: 3 * HOUR }] }), HOUR)).toEqual([[8]]);
    expect(sceneTests({ places: [{ name: 'Extreme Heat', at: 0 }], clock: 0, seconds: HOUR, who: aria({ heavy: true }) })[0].dis).toBe(true);
  });

  it('a água gelada poupa os minutos do valor de Constitution', () => {
    expect(dcs(at('Frigid Water'), 600)).toEqual([]);
    expect(dcs(at('Frigid Water'), 14 * 60)).toEqual([[10, 10]]);
  });

  it('a criatura falha as oito horas e para em 6 níveis', () => {
    const state = at('Extreme Cold');
    const e = passTimeEvent({ state, seconds: 8 * HOUR, people: [wolf()], exposed: ['w#1'], rng: LOW });
    expect(memberOf(run(state, e), 'w#1').exhaustion).toBe(6);
    expect(e.payload.lines.join(' ')).toContain('Exhaustion 0 to 6, which kills');
  });

  it('quem não está exposto não rola', () => {
    const state = at('Extreme Cold');
    expect(passTimeEvent({ state, seconds: HOUR, people: [wolf()], exposed: [] }).ops).toEqual([{ op: 'clock', add: HOUR }]);
  });

  it('uma salvaguarda do jogador ligado vai à ficha dele; várias, o app rola', () => {
    const state = at('Extreme Cold');
    const one = passTimeEvent({ state, seconds: HOUR, people: [aria()], exposed: ['p:a'] }).payload.sent;
    expect(one).toMatchObject([{ to: 'c1', ask: { what: 'save', ability: 'con', dc: 10, marks: ['exhaustion'] } }]);
    const many = passTimeEvent({ state, seconds: 8 * HOUR, people: [aria()], exposed: ['p:a'], rng: LOW }).payload.sent;
    expect(many).toMatchObject([{ to: 'c1', ask: { what: 'condition', condition: 'exhaustion', more: 6 } }]);
    expect(passTimeEvent({ state, seconds: 8 * HOUR, people: [aria()], exposed: ['p:a'], rng: HIGH }).payload.sent).toBeUndefined();
  });

  it('o jogador no papel só ouve o que rolar', () => {
    const e = passTimeEvent({ state: at('Extreme Heat'), seconds: 3 * HOUR, people: [{ ...aria(), linked: false, save: null }], exposed: ['p:a'] });
    expect(e.payload.lines[0]).toContain('3 Constitution saves, DC 5 to 7');
    expect(e.ops).toHaveLength(1);
  });
});

describe('a fome e a sede', () => {
  const day = (state, more) => passTimeEvent({ state, seconds: 86400, people: [wolf({ conditions: memberOf(state, 'w#1').conditions, exhaustion: memberOf(state, 'w#1').exhaustion })], ...more });
  it('sem água é 1 nível certo; comer pouco pede DC 10; e beber de novo tira a marca, não o nível', () => {
    const s0 = emptySceneState();
    const s1 = run(s0, day(s0, { dry: ['w#1'], hungry: ['w#1'], rng: LOW }));
    expect(memberOf(s1, 'w#1')).toMatchObject({ exhaustion: 2 });
    expect(memberOf(s1, 'w#1').conditions).toEqual(expect.arrayContaining(['Dehydration', 'Malnutrition']));
    const s2 = run(s1, day(s1, {}));
    expect(memberOf(s2, 'w#1').conditions).not.toEqual(expect.arrayContaining(['Dehydration']));
    expect(memberOf(s2, 'w#1').exhaustion).toBe(2);
  });

  it('com 5 dias sem comer não há salvaguarda', () => {
    const s = emptySceneState();
    const e = day(s, { starved: ['w#1'], hungry: ['w#1'], rng: HIGH });
    expect(memberOf(run(s, e), 'w#1')).toMatchObject({ exhaustion: 1, conditions: expect.arrayContaining(['Malnutrition']) });
  });
});

describe('na vez', () => {
  const on = (name) => run(emptySceneState(), markEvent({ state: emptySceneState(), member: 'w#1', name: 'Wolf', what: 'condition', mark: name, on: true }));
  const target = { member: 'w#1', name: 'Wolf', max: 11, defenses: {} };

  it('o fogo queima 1d4, e apagar deixa Prone', () => {
    const s = run(on('Burning'), burnEvent({ state: on('Burning'), target, trial: 'burn:w#1', rng: die(3) }));
    expect(memberOf(s, 'w#1').damage).toBe(3);
    expect(memberOf(run(s, putOutEvent({ member: 'w#1', name: 'Wolf' })), 'w#1').conditions).toEqual(['Prone']);
  });

  it('sem ar soma Exhaustion, e respirar devolve só o que a falta de ar deu', () => {
    let s = run(on('Suffocation'), { ops: [{ op: 'exhaustion', member: 'w#1', level: 1 }] });
    s = run(s, chokeEvent({ state: s, member: 'w#1', name: 'Wolf' }));
    s = run(s, chokeEvent({ state: s, member: 'w#1', name: 'Wolf' }));
    expect(memberOf(s, 'w#1').exhaustion).toBe(3);
    s = run(s, markEvent({ state: s, member: 'w#1', name: 'Wolf', what: 'condition', mark: 'Suffocation', on: false }));
    expect(memberOf(s, 'w#1')).toMatchObject({ exhaustion: 1, conditions: ['Exhaustion'] });
  });

  it('o gelo derruba na falha, e a queda dá 1d6 a cada 10 pés', () => {
    const s = emptySceneState();
    expect(iceEvent({ state: s, member: 'w#1', name: 'Wolf', bonus: 2, rng: LOW }).ops).toEqual([{ op: 'condition', member: 'w#1', name: 'Prone', on: true }]);
    expect(iceEvent({ state: s, member: 'w#1', name: 'Wolf', bonus: 2, rng: HIGH }).ops).toEqual([]);
    const fell = run(s, fallEvent({ state: s, target, feet: 35, rng: die(2) }));
    expect(memberOf(fell, 'w#1')).toMatchObject({ damage: 6, conditions: ['Prone'] });
  });

  it('o gelo fino aguenta 3d10 x 10 libras, e quebrado vira água gelada', () => {
    expect(iceHoldsEvent({ rng: die(5) }).label).toBe('Thin Ice holds 150 lb');
    expect(Object.values(sceneOf(run(at('Thin Ice'), iceBreaksEvent())).conditions).map((c) => c.name)).toEqual(['Frigid Water']);
  });

  it('os lembretes saem na vez certa da ordem', () => {
    const units = [{ id: 'w', name: 'Wolf', kind: 'monster', members: ['w#1'] }, { id: 'p:a', name: 'Aria', kind: 'player', members: [] }];
    const start = run(on('Burning'), { ops: [{ op: 'sceneCondition', name: 'Slippery Ice', on: true }, { op: 'initiative', group: 'w', value: 9 }, { op: 'initiative', group: 'p:a', value: 5 }, { op: 'combat', on: true, round: 1, turn: 'w', member: 'w#1' }] });
    const of = (state, events = []) => offTurnReminders({ state, doc: { events, cursor: events.length }, order: units, statsOf: () => ({ speed: { walk: 30 }, reactions: [] }), maxOf: () => 11 }).map((r) => r.key);
    expect(of(start)).toEqual(expect.arrayContaining(['burn:w#1', 'ice:w#1']));
    const next = run(start, { ops: [{ op: 'combat', round: 1, turn: 'p:a', member: null }] });
    expect(of(next).filter((k) => /^(burn|ice)/.test(k))).toEqual(['ice:p:a']);
  });

  it('o jogador que perdeu o voo nesta vez cai, e a resposta encerra o lembrete', () => {
    const units = [{ id: 'w', name: 'Wolf', kind: 'monster', members: ['w#1'] }, { id: 'p:a', name: 'Aria', kind: 'player', characterId: 'c1', members: [] }];
    const turn = { kind: 'combat', at: '2026-12-28T20:00:00.000Z', ops: [] };
    const state = run(emptySceneState(), { ops: [{ op: 'initiative', group: 'w', value: 9 }, { op: 'initiative', group: 'p:a', value: 5 }, { op: 'combat', on: true, round: 1, turn: 'w', member: 'w#1' }] });
    const of = (dropped, events = []) => offTurnReminders({ state, doc: { events: [turn, ...events], cursor: events.length + 1 }, order: units, statsOf: () => null, maxOf: () => 11, flightOf: () => ({ flies: true, dropped }) }).map((r) => r.key);
    const at = Date.parse(turn.at);
    expect(of(null)).toEqual([]);
    expect(of(at - 1)).toEqual([]);
    expect(of(at + 1)).toEqual(['fall:p:a']);
    expect(of(at + 1, [landEvent({ member: 'p:a', name: 'Aria', trial: 'fall:p:a' })])).toEqual([]);
    const fallen = askNoteEvent({ player: { id: 'p:a', name: 'Aria', characterId: 'c1' }, asks: [newAsk('damage', { amount: 7, type: 'bludgeoning', fell: 20 })] });
    expect(of(at + 1, [fallen])).toEqual([]);
  });
});

describe('na ficha do jogador', () => {
  const sheet = (ops) => ops.reduce((s, e) => applyEvent(s, e), emptyPlayState());
  const ask = (raw) => readAsk({ id: 'x', ...raw });
  const catalog = { stats: {}, checks: { abilities: [] }, defenses: {} };

  it('sem ar: a marca, os níveis e o fôlego de volta', () => {
    let s = sheet([conditionEvent({ state: emptyPlayState(), id: 'exhaustion', level: 1 })]);
    for (let i = 0; i < 3; i += 1) for (const e of askEvents({ ask: ask({ what: 'condition', condition: 'suffocation', level: 1, more: 1 }), state: s, catalog })) s = applyEvent(s, e);
    expect(s.conditions).toMatchObject({ suffocation: 3, exhaustion: 3 });
    s = applyEvent(s, conditionEvent({ state: s, id: 'suffocation', level: 0 }));
    expect(s.conditions.exhaustion).toBe(1);
  });

  it('a Exhaustion que o mestre manda soma', () => {
    let s = sheet([conditionEvent({ state: emptyPlayState(), id: 'exhaustion', level: 2 })]);
    for (const e of askEvents({ ask: ask({ what: 'condition', condition: 'exhaustion', level: 1, more: 2 }), state: s, catalog })) s = applyEvent(s, e);
    expect(s.conditions.exhaustion).toBe(4);
  });
});
