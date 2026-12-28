// =============================================================================
// allies.test: o que um jogador invoca, na ordem do mestre
// =============================================================================
// O QUE FAZ
//   Confere a viagem de ida (a ficha conta o invocado, a cena o põe depois do dono) e a de volta (o dano e a condição que a cena grava viram o
//   pedido à ficha, e o pedido vira o evento do cartão dele).
//
// FUNÇÕES
//   wire(group), por dentro: o invocado como chega pela ligação.
//   scene(allies, initiative), por dentro: os grupos e o estado de uma cena com o jogador, um ogro e os invocados dele.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { allyBase, allyEvent, alliesOf, ownerOf, placeAllies, plainBlock, readAllies, routeAllies, withAllies } from './allies';
import { creatureStats } from './creature';
import { applyOp, emptyPlayState } from './playState';
import { emptySceneState, hurtEvent, initiativeOrder, markEvent, memberView, nextTurnEvent, peopleOf, startCombatEvent, turnSlots } from './sceneState';
import { askEvents, askText, readAsk } from './sessionAsk';
import { summonGroupView } from './playSummons';
import { tableFor, tableOf, yourMove, yourTurn } from './sessionTable';

const OWL = { name: 'Owl', source: 'XMM', cr: '0', ac: [11], hp: { average: 1, formula: '1d4 - 1' }, str: 3, dex: 13, con: 8, int: 2, wis: 12, cha: 7 };
const summon = { id: 'summon-x1', ref: { name: 'Owl', source: 'XMM' }, label: 'Owl', turn: { order: 'after' }, ctx: { pb: 3, mods: { wis: 4 } }, members: [{ damage: 0, conditions: [] }] };
const wire = (group = summon) => readAllies(JSON.parse(JSON.stringify(alliesOf([summonGroupView(group, OWL, [])]))));
const player = { id: 'p:1', kind: 'player', name: 'Caelis', characterId: 'c1', members: [] };
const ogre = { id: 'm:Ogre', kind: 'monster', name: 'Ogre', attitude: 'hostile', members: ['m:Ogre#1'], max: 68, stats: null };

function scene(allies, initiative = { 'p:1': 15, 'm:Ogre': 15 }) {
  const made = allies.map((a) => ({ ...allyBase(a, player), max: 1, stats: creatureStats(OWL, a.ctx) }));
  const groups = placeAllies([player, ogre], made);
  const base = { ...emptySceneState(), initiative, combat: { on: true, round: 1, turn: 'p:1', member: null } };
  return { groups, state: withAllies(base, groups), base };
}

describe('os aliados na ordem', () => {
  it('viajam com o que a cena precisa, e o que chega torto não entra', () => {
    expect(wire()).toEqual([expect.objectContaining({ id: 'summon-x1', name: 'Owl', order: 'after', ac: 11, members: [{ hp: 1, max: 1, temp: 0, conditions: [] }] })]);
    expect(readAllies([{ id: 'a|b', members: [{ hp: 1, max: 1 }] }, { id: 'ok', members: [] }, null])).toEqual([]);
    expect(alliesOf([summonGroupView({ ...summon, light: { ac: null } }, null, [])])).toEqual([]);
    expect(creatureStats(plainBlock(wire()[0])).mods.dex).toBe(1);
  });

  it('entram logo depois do dono, e a vez passa por eles', () => {
    const { groups, state } = scene(wire());
    const order = initiativeOrder(state, groups, {});
    expect(order.map((u) => u.name)).toEqual(['Caelis', "Caelis's Owl", 'Ogre']);
    const next = nextTurnEvent({ state, groups, statsOf: (g) => g.stats, maxOf: (g) => g.max });
    expect(next.ops.find((o) => o.op === 'combat').turn).toBe('a:c1:summon-x1');
    expect(ownerOf('a:c1:summon-x1#1')).toBe('c1');
    expect(peopleOf(state, groups)).toEqual([]);
  });

  it('o que divide a vez do dono está na ordem, mas não pede outra vez', () => {
    const { groups, state } = scene(wire({ ...summon, turn: { order: 'shared' } }));
    const order = initiativeOrder(state, groups, {});
    expect(order).toHaveLength(3);
    expect(turnSlots(state, order).map((s) => s.unit.name)).toEqual(['Caelis', 'Ogre']);
  });

  it('só quem rola a própria iniciativa rola ao começar o combate', () => {
    const rolled = (order) => startCombatEvent({ state: emptySceneState(), groups: scene(wire({ ...summon, turn: { order } })).groups, players: { 'p:1': 12 } }).ops.filter((o) => o.op === 'initiative').map((o) => o.group);
    expect(rolled('after')).toEqual(['p:1', 'm:Ogre']);
    expect(rolled('own')).toEqual(['p:1', 'a:c1:summon-x1', 'm:Ogre']);
  });

  it('dispensado na vez dele, a vez volta ao dono', () => {
    const base = { ...emptySceneState(), combat: { on: true, round: 2, turn: 'a:c1:gone', member: 'a:c1:gone#1' } };
    expect(withAllies(base, [player, ogre]).combat).toMatchObject({ turn: 'p:1', round: 2 });
    expect(withAllies(emptySceneState(), [player, ogre])).toEqual(emptySceneState());
  });

  it('o dano da cena vira pedido, e o pedido vira o evento do cartão dele', () => {
    const { groups, state } = scene(wire());
    const owl = 'a:c1:summon-x1#1';
    const hurt = routeAllies(hurtEvent({ state, targets: [{ member: owl, name: "Caelis's Owl", max: 1, defenses: {} }, { member: 'm:Ogre#1', name: 'Ogre', max: 68, defenses: {} }], amount: 4, type: 'fire' }), groups);
    expect(hurt.ops.filter((o) => o.op === 'hp').map((o) => o.member)).toEqual(['m:Ogre#1']);
    const [{ to, ask }] = hurt.payload.sent;
    expect(to).toBe('c1');
    const read = readAsk(JSON.parse(JSON.stringify(ask)));
    expect(askText(read)).toBe('Owl: 1 damage');
    const sheet = { ...emptyPlayState(), summons: [summon] };
    const [event] = askEvents({ ask: read, state: sheet, catalog: {} });
    expect(event.payload.sid).toBe(ask.id);
    const after = event.ops.reduce(applyOp, sheet);
    expect(summonGroupView(after.summons[0], OWL, []).members[0].current).toBe(0);
    expect(allyEvent({ ask: read, state: emptyPlayState() })).toBeNull();
    const down = scene(wire(after.summons[0]));
    expect(memberView(down.state, owl, 1)).toMatchObject({ current: 0, down: true });
  });

  it('a condição vai à ficha, e a cena guarda só o prazo', () => {
    const { groups, state } = scene(wire());
    const owl = 'a:c1:summon-x1#1';
    const e = routeAllies(markEvent({ state, member: owl, name: "Caelis's Owl", what: 'condition', mark: 'Prone', on: true }), groups);
    const sheet = { ...emptyPlayState(), summons: [summon] };
    const after = allyEvent({ ask: readAsk(e.payload.sent[0].ask), state: sheet }).ops.reduce(applyOp, sheet);
    expect(after.summons[0].members[0].conditions).toEqual(['Prone']);
    expect(memberView(scene(wire(after.summons[0])).state, owl, 1).conditions).toEqual(['Prone']);
  });

  it('a mesa diz ao dono que quem age é ele', () => {
    const { groups, state } = scene(wire());
    const doc = { events: [{ id: 'f', kind: 'combat', payload: { started: true }, ops: [] }], cursor: 1 };
    const at = { ...state, combat: { ...state.combat, turn: 'a:c1:summon-x1' } };
    const table = tableOf({ doc, state: at, order: initiativeOrder(at, groups, {}), maxOf: (u) => u.max, seats: { c1: {} } });
    const mine = tableFor(table, 'c1');
    expect(mine.allies).toEqual(['a:c1:summon-x1#1']);
    expect(mine.rows.find((r) => r.key === mine.turn)).toMatchObject({ name: "Caelis's Owl", side: 'ally', hp: { current: 1, max: 1 } });
    expect(JSON.stringify(mine.rows)).not.toContain('owner');
    expect([yourTurn(mine), yourMove(mine), yourMove(tableFor(table, 'c2'))]).toEqual([false, true, false]);
  });
});
