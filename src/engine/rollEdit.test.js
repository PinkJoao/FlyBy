// =============================================================================
// rollEdit.test: o resultado mudado à mão faz o que o dado teria feito
// =============================================================================
// O QUE FAZ
//   Rola um evento com um dado, troca o dado à mão e compara com o mesmo evento rolado já com o número novo: a cura, a morte, a
//   concentração, a recarga e a iniciativa têm de sair iguais. E prova a volta ao que caiu, o número somado e a marca.
//
// FUNÇÕES
//   sheet(build, before): uma ficha com um evento só, { edit(change), as(...dados) }; scene(build, before): o mesmo na cena.
//   hurt(n): uma ficha ferida. pair(): dois eventos seguidos.
//   core(event): o que se compara (o total, o natural, as operações e o payload, sem a marca).
//
// DECISÕES E ARMADILHAS
//   - O evento de comparação sai do mesmo construtor, com o rng fixo: uma regra nova num construtor quebra aqui se o rollEdit não a seguir.
// -----------------------------------------------------------------------------
import { describe, it, expect } from 'vitest';
import { sequenceRng, rollParts } from './dice';
import { emptyPlayState, createPlayDoc, recordEvent, currentPlayState, makeEvent } from './playState';
import { concentrationCheckEvent, deathSaveEvent, healOutcome, tempHpOutcome } from './playHealth';
import { hitDiceEvent, shortRestEvent, rollHitDie } from './playRest';
import { spellRecallEvent } from './playCast';
import { hideOps } from './hiding';
import { concentrationSaveEvent, createSceneDoc, currentSceneState, emptySceneState, nextTurnEvent, rechargeEvent, repeatSaveEvent, startCombatEvent, testEvent } from './sceneState';
import { iceEvent } from './trials';
import { BY_HAND, canEditRoll, editInDoc, editableDice, editedRoll, handOf, hasOneTotal, previewTotal, shownTotal } from './rollEdit';

const catalog = { features: [], stats: { hpMax: 20 }, checks: { concentration: { bonus: 2 } }, rollData: { abilities: { con: { mod: 1 } } }, resources: [{ key: 'hd:d8', kind: 'hitDice', faces: 8, max: 3 }] };
const hurt = (over = {}) => ({ ...emptyPlayState('x'), damage: 12, ...over });
const core = (e) => {
  const payload = { ...e.payload };
  delete payload.edited;
  return { total: shownTotal(e), natural: e.rolls.natural, crit: e.rolls.isCritical, fumble: e.rolls.isFumble, ops: e.ops, payload };
};
const pair = (build, before, ctx) => ({
  edit: (dice, by = 0, from = [2, 2, 2, 2]) => editedRoll({ event: build(sequenceRng(from), before), change: { dice, by }, before, ctx }),
  as: (...dice) => build(sequenceRng(dice), before),
});
const sheet = (build, before = hurt()) => pair(build, before, { catalog });

describe('na ficha, trocar o dado é como ter caído assim', () => {
  const death = sheet((rng, state) => deathSaveEvent({ state, catalog, rng }), hurt({ damage: 20, death: { success: 1, failure: 2, stable: false, dead: false } }));
  it.each([1, 9, 10, 20])('o teste contra a morte: %i', (n) => {
    expect(core(death.edit({ '0.0.0': n }, 0, [n === 10 ? 3 : 12]))).toEqual(core(death.as(n)));
  });

  const con = sheet((rng, state) => concentrationCheckEvent({ state, catalog, dc: 10, rng }), hurt({ concentration: { name: 'Bless' } }));
  it('a concentração volta e se perde', () => {
    expect(con.as(2).ops).not.toEqual([]);
    expect(core(con.edit({ '0.0.0': 15 }))).toEqual(core(con.as(15)));
    expect(core(con.edit({ '0.0.0': 3 }, 0, [15]))).toEqual(core(con.as(3)));
  });

  it('os dados de vida e o descanso curto', () => {
    const dice = sheet((rng, state) => hitDiceEvent({ state, catalog, count: 2, rng }));
    expect(core(dice.edit({ '0.0.0': 7 }))).toEqual(core(dice.as(7, 2)));
    const rest = sheet((rng, state) => shortRestEvent({ state, catalog, spends: [rollHitDie({ catalog, faces: 8, rng }), rollHitDie({ catalog, faces: 8, rng })] }));
    expect(core(rest.edit({ '1.0.0': 8 }))).toEqual(core(rest.as(2, 8)));
  });

  const heal = (temp) => (rng, state) => {
    const rolls = rollParts([{ label: 'Healing', formula: '1d8+3' }], { rng });
    const h = temp ? tempHpOutcome(state, rolls.total) : healOutcome(state, catalog, rolls.total);
    return makeEvent('use', { label: 'Second Wind', ops: [{ op: 'spend', key: 'sw', amount: 1 }, ...h.ops], payload: { [temp ? 'temp' : 'healed']: h.summary }, rolls });
  };
  it('a cura e os temporários, com o gasto no lugar', () => {
    for (const temp of [false, true]) {
      const one = sheet(heal(temp), hurt({ damage: 20 }));
      const e = one.edit({ '0.0.0': 8 });
      expect(core(e).payload).toEqual(core(one.as(8)).payload);
      expect(e.ops).toEqual(expect.arrayContaining(one.as(8).ops));
      expect(e.ops).toHaveLength(one.as(8).ops.length);
    }
  });

  it('a magia que pode devolver o espaço', () => {
    const recall = sheet((rng) => spellRecallEvent({ trigger: { level: 3, slotKey: 'slot:3' }, rng }));
    expect(core(recall.edit({ '0.0.0': 3 }))).toEqual(core(recall.as(3)));
  });

  it('esconder-se passa a valer, e deixa de valer', () => {
    const hide = sheet((rng, state) => {
      const rolls = rollParts([{ label: 'd20', formula: '1d20' }], { rng });
      return makeEvent('check', { label: 'Hide', payload: { hide: true }, ops: [{ op: 'spend', key: 'a' }, ...hideOps(state, rolls.total)], rolls });
    });
    const hidden = hide.edit({ '0.0.0': 18 });
    expect(hidden.ops.find((o) => o.add)?.add.label).toBe('Hidden');
    expect(hide.edit({ '0.0.0': 4 }, 0, [18]).ops).toEqual([{ op: 'spend', key: 'a' }]);
  });
});

describe('na cena do mestre', () => {
  const groups = [{ id: 'ogre', name: 'Ogre', kind: 'monster', members: ['ogre#1'], max: 59 }, { id: 'imp', name: 'Imp', kind: 'monster', members: ['imp#1'], max: 10 }];
  const maxOf = (g) => g.max;
  const ctx = { groups, bonus: { ogre: 0, imp: 0 }, maxOf };
  const scene = (build, state = emptySceneState()) => pair(build, state, ctx);

  it('o começo do combate refaz a ordem', () => {
    const start = scene((rng, state) => startCombatEvent({ state, groups, bonus: ctx.bonus, rng }));
    const e = start.edit({ '1.0.0': 19 }, 0, [10, 5]);
    expect(core(e)).toEqual(core(start.as(10, 19)));
    expect(e.payload.lines).toContain('First: Imp');
  });

  it('a recarga, sozinha e no começo da vez', () => {
    const lone = scene((rng) => rechargeEvent({ member: 'ogre#1', name: 'Ogre', action: { name: 'Breath', recharge: 5 }, key: 'recharge:actions:0', rng }));
    expect(core(lone.edit({ '0.0.0': 5 }))).toEqual(core(lone.as(5)));
    const state = { ...emptySceneState(), initiative: { ogre: 5, imp: 9 }, combat: { on: true, round: 1, turn: 'imp', member: 'imp#1' }, members: { 'ogre#1': { spent: { 'recharge:actions:0': 1 } } } };
    const turn = scene((rng, s) => nextTurnEvent({ state: s, groups, bonus: ctx.bonus, statsOf: () => ({ actions: [{ name: 'Breath', recharge: 5 }] }), maxOf, rng }), state);
    const e = turn.edit({ '0.0.0': 6 });
    expect(turn.as(2).payload.recharges).toHaveLength(1);
    expect(core(e)).toEqual(core(turn.as(6)));
  });

  it('a concentração e a salvaguarda que se repete', () => {
    const state = { ...emptySceneState(), members: { 'imp#1': { concentration: { name: 'Bless' }, conditions: ['Paralyzed'], modifiers: [{ label: 'Hold Person', repeat: { ability: 'wis', dc: 12 }, conditions: ['Paralyzed'] }] } } };
    const con = scene((rng, s) => concentrationSaveEvent({ state: s, member: 'imp#1', name: 'Imp', dc: 10, bonus: 0, rng }), state);
    expect(core(con.edit({ '0.0.0': 12 }))).toEqual(core(con.as(12)));
    const rep = scene((rng, s) => repeatSaveEvent({ state: s, member: 'imp#1', name: 'Imp', label: 'Hold Person', bonus: 0, rng }), state);
    expect(core(rep.edit({ '0.0.0': 14 }))).toEqual(core(rep.as(14)));
    const ice = scene((rng, s) => iceEvent({ state: s, member: 'ogre#1', name: 'Ogre', bonus: 0, trial: 't', rng }));
    expect(core(ice.edit({ '0.0.0': 14 }))).toEqual(core(ice.as(14)));
  });

  it('o ataque muda de acerto comum para crítico, e volta', () => {
    const hit = scene((rng) => testEvent({ label: 'Club', bonus: 6, kind: 'attack', payload: { attackKey: 'ogre#1|actions:0' }, options: {}, rng }));
    const e = hit.edit({ '0.0.0': 20 }, 0, [11]);
    expect(e.rolls).toMatchObject({ total: 26, isCritical: true });
    expect(e.payload.critical).toBe(hit.as(20).payload.critical);
    expect(hit.edit({ '0.0.0': 1 }, 0, [20]).rolls).toMatchObject({ isCritical: false, isFumble: true });
  });
});

describe('a marca e a volta', () => {
  const event = makeEvent('damageRoll', { label: 'Club', payload: { types: ['bludgeoning'] }, rolls: rollParts([{ label: 'Damage', formula: '2d8+4' }], { rng: sequenceRng([3, 5]) }) });
  const change = (dice, by = 0, from = event) => editedRoll({ event: from, change: { dice, by }, before: emptyPlayState('x'), ctx: { catalog } });

  it('o dado trocado e o número somado aparecem, e a prévia diz o mesmo total', () => {
    const e = change({ '0.0.1': 8 }, -2);
    expect(shownTotal(e)).toBe(13);
    expect(previewTotal(event, { dice: { '0.0.1': 8 }, by: -2 })).toBe(13);
    expect(e.payload.edited.from).toBe(12);
    expect(handOf(e)).toBe(-2);
    expect(editableDice(e)[1]).toMatchObject({ value: 8, was: 5 });
    expect(e.rolls.parts.at(-1).label).toBe(BY_HAND);
  });

  it('mudar de novo parte do que caiu, e mudar nada devolve o original', () => {
    const twice = change({ '0.0.0': 8 }, 0, change({ '0.0.1': 8 }, 5));
    expect(shownTotal(twice)).toBe(17);
    expect(change({}, 0, twice)).toEqual(event);
    expect(change({ '0.0.0': 99 }).rolls.parts[0].groups[0].results[0].value).toBe(8);
  });

  it('o que não tem um total só não aceita o número somado', () => {
    expect(hasOneTotal({ kind: 'hitDice', rolls: { total: 4, parts: [] } })).toBe(false);
    expect(canEditRoll({ kind: 'heal', rolls: null })).toBe(false);
    expect(canEditRoll(event)).toBe(true);
  });
});

describe('no histórico', () => {
  it('muda no lugar, com os eventos seguintes, e a iniciativa nova segue com os turnos', () => {
    const ini = (n) => makeEvent('combat', { rolls: { natural: n, total: n, parts: [{ label: 'd20', total: n, groups: [{ faces: 20, total: n, results: [{ value: n, kept: true }] }] }] }, ops: [{ op: 'combat', value: { round: 1, initiative: n, used: {} } }] });
    let doc = createPlayDoc('x');
    for (const e of [ini(8), makeEvent('combat', { ops: [{ op: 'combat', value: { round: 2, initiative: 8, used: {} } }] })]) doc = recordEvent(doc, e).doc;
    const { id } = doc.events[0];
    const r = editInDoc(doc, id, currentPlayState, (event, before) => editedRoll({ event, before, change: { dice: { '0.0.0': 17 } }, ctx: { catalog } }));
    expect(r.doc.events).toHaveLength(2);
    expect(r.event.id).toBe(id);
    expect(currentPlayState(r.doc).combat).toMatchObject({ round: 2, initiative: 17 });
    expect(editInDoc(doc, 'nenhum', currentPlayState, (e) => e)).toBeNull();
    expect(editInDoc(createSceneDoc('s'), id, currentSceneState, (e) => e)).toBeNull();
  });
});
