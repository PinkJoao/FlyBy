// =============================================================================
// gifts.test: o que um personagem dá a outro
// =============================================================================
// O QUE FAZ
//   Confere, contra o texto das regras, quem cada magia alcança, o que chega na ficha de quem recebe e quando aquilo acaba.
//
// FUNÇÕES
//   land(ask, state, catalog): o pedido lido e gravado numa ficha: { state, events }.
//   spell(name, level, more): uma magia mínima.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { endAsk, giftId, giftOfFeature, giftOfSpell, giftSent, helpAsks, itemAsk, limitText, liveGift } from './gifts';
import { auraOf, conditionWards, rollEffects } from './playEffects';
import { applyEvent, emptyPlayState } from './playState';
import { askEvents, needsOk, readAsk } from './sessionAsk';

const catalog = { stats: { hpMax: 30, ac: 15 }, features: [], rollData: { abilities: { cha: { mod: 3 } } }, defenses: {} };

function land(ask, state = {}, cat = catalog) {
  const before = { ...emptyPlayState(), ...state };
  const events = askEvents({ ask: readAsk({ id: 'a1', ...ask }), state: before, catalog: cat });
  return { events, state: events.reduce(applyEvent, before) };
}

const spell = (name, level, more = {}) => ({ name, level, mechanics: {}, ...more });

describe('quem a magia alcança', () => {
  it('o Bless pega 3, e mais 1 por círculo', () => {
    expect(giftOfSpell(spell('Bless', 1)).limit).toBe(3);
    expect(giftOfSpell(spell('Bless', 1), { level: 3 }).limit).toBe(5);
    expect(limitText(giftOfSpell(spell('Bless', 1)))).toBe('Who gets it (up to 3)');
  });
  it('o Shield of Faith é de uma criatura só, e quem lança pode ser ela', () => {
    expect(giftOfSpell(spell('Shield of Faith', 1))).toMatchObject({ limit: 1, single: true, self: true });
  });
  it('a magia que só fere não é presente', () => {
    expect(giftOfSpell(spell('Fire Bolt', 0, { mechanics: { attack: 'ranged', damage: { dice: '1d10' } } }))).toBeNull();
  });
});

describe('o que chega na ficha', () => {
  it('o Bless soma 1d4 a ataques e salvaguardas', () => {
    const [ask] = giftOfSpell(spell('Bless', 1)).asksOf({ level: 1 });
    const { state } = land(ask);
    expect(state.modifiers[0]).toMatchObject({ id: 'a1', label: 'Bless' });
    for (const roll of [{ kind: 'attack' }, { kind: 'save', ability: 'wis' }]) expect(rollEffects(state, catalog, roll).map((e) => e.part?.formula)).toContain('1d4');
    expect(rollEffects(state, catalog, { kind: 'check', skill: 'ste' })).toEqual([]);
  });
  it('o Aid no 3º círculo dá 10', () => {
    const [ask] = giftOfSpell(spell('Aid', 2), { level: 3 }).asksOf({ level: 3 });
    expect(land(ask).state.modifiers[0].hpMax).toBe(10);
  });
  it('o Bardic Inspiration é um dado, escolhido depois, uma vez', () => {
    const [ask] = giftOfFeature('Bardic Inspiration', { rollData: { 'scale.bard.inspiration': '1d8' } }).asksOf({});
    const { state } = land(ask);
    expect(rollEffects(state, catalog, { kind: 'check', skill: 'per' })[0]).toMatchObject({ part: { formula: '1d8' }, defaultOn: false, once: 'a1' });
  });
  it('o Help vale no teste da perícia escolhida, e no ataque contra aquele alvo', () => {
    const help = land(helpAsks({ skill: 'ath' })[0]).state;
    expect(rollEffects(help, catalog, { kind: 'check', skill: 'ath' })[0]).toMatchObject({ adv: 1, defaultOn: true });
    expect(rollEffects(help, catalog, { kind: 'check', skill: 'ste' })).toEqual([]);
    const foe = land(helpAsks({ mark: { key: 'm1', name: 'Wolf' } })[0]).state;
    expect(foe.modifiers[0].mark).toEqual({ key: 'm1', name: 'Wolf' });
    expect(rollEffects(foe, catalog, { kind: 'attack' })).toHaveLength(1);
  });
  it('o efeito com duração conta do combate de quem recebe', () => {
    const [ask] = giftOfSpell(spell('Shield of Faith', 1, { durationRounds: 100 })).asksOf({ level: 1 });
    expect(land(ask, { combat: { round: 3 } }).state.modifiers[0]).toMatchObject({ ac: 2, rounds: 100, startRound: 3 });
  });
  it('estabilizar só vale em quem está a 0 e vivo', () => {
    expect(land({ what: 'stable' }).events).toEqual([]);
    expect(land({ what: 'stable' }, { damage: 30, death: { success: 1, failure: 2 } }).state.death).toMatchObject({ stable: true, failure: 0 });
  });
  it('o Revivify traz o morto com 1 PV, e não faz nada num vivo', () => {
    const back = land({ what: 'revive', amount: 1 }, { damage: 30, death: { success: 0, failure: 3, dead: true } }).state;
    expect(back.damage).toBe(29);
    expect(back.death?.dead ?? false).toBe(false);
    expect(land({ what: 'revive', amount: 1 }).events).toEqual([]);
  });
  it('a Heroic Inspiration não acumula', () => {
    expect(land({ what: 'inspire' }).state.inspiration).toBe(true);
    expect(land({ what: 'inspire' }, { inspiration: true }).events).toEqual([]);
  });
  it('o item entra sem estar vestido nem sintonizado', () => {
    const ask = itemAsk({ uid: 'u', itemId: 'Rope', source: 'XPHB', quantity: 3, equipped: true, attuned: true, container: 'bag' }, 2);
    const [event] = land(ask).events;
    expect(event.ops[0].after).toEqual({ uid: 'a1', itemId: 'Rope', source: 'XPHB', quantity: 2, equipped: false, attuned: false });
  });
  it('a forma de outro só entra com o sim', () => {
    const ask = readAsk({ id: 'a1', what: 'form', rule: 'polymorph', beast: { name: 'Wolf', source: 'XMM' }, temp: 11 });
    expect(needsOk(ask)).toBe(true);
    expect(land(ask).state.form).toMatchObject({ gift: 'a1', concentration: false });
  });
});

describe('quando acaba', () => {
  it('o fim tira o efeito de quem recebeu, e só ele', () => {
    const id = giftId('ev', 0);
    const [sent] = giftSent({ to: ['char-1234'], asks: [{ ...giftOfSpell(spell('Bless', 1)).asksOf({ level: 1 })[0], id }], from: 'Mira' });
    const got = land(sent.ask, { modifiers: [{ id: 'mine', label: 'Shield', effects: [] }] }).state;
    expect(got.modifiers).toHaveLength(2);
    const [end] = giftSent({ to: ['char-1234'], asks: [endAsk({ id: 'ev', asks: 1, label: 'Bless' }, 1)], from: 'Mira' });
    expect(land(end.ask, got).state.modifiers.map((m) => m.id)).toEqual(['mine']);
  });
  it('com a concentração de quem lançou, ou com a vez de quem ajudou', () => {
    expect(liveGift({ id: 'ev', conc: true }, { concentration: { castId: 'ev' } })).toBe(true);
    expect(liveGift({ id: 'ev', conc: true }, { concentration: { castId: 'other' } })).toBe(false);
    expect(liveGift({ id: 'ev', round: 2 }, { combat: { round: 2 } })).toBe(true);
    expect(liveGift({ id: 'ev', round: 2 }, { combat: { round: 3 } })).toBe(false);
  });
});

describe('a aura do paladino', () => {
  const paladin = { ...catalog, features: ['aura of protection', 'aura of courage'] };
  it('dá o Carisma às salvaguardas do aliado, e o livra do medo', () => {
    const aura = auraOf({}, paladin);
    expect(aura).toEqual({ save: 3, feet: 10, wards: ['frightened'] });
    const ally = { ...catalog, allyAuras: [{ key: 'p', name: 'Bren', ...aura }] };
    expect(rollEffects({}, ally, { kind: 'save', ability: 'wis' })[0].part.formula).toBe('3');
    expect(conditionWards({}, ally)[0].ids).toEqual(['frightened']);
    const { events, state } = land({ what: 'condition', condition: 'frightened', level: 1 }, {}, ally);
    expect(events[0].label).toBe('Immune to Frightened');
    expect(state.conditions?.frightened ?? 0).toBe(0);
  });
  it('some com o paladino sem agir', () => {
    expect(auraOf({ conditions: { incapacitated: 1 } }, paladin)).toBeNull();
  });
});
