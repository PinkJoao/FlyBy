// =============================================================================
// strikes.test: os golpes dos monstros que esperam o mestre
// =============================================================================
// O QUE FAZ
//   Confere o ataque contra a CA, o dano juntado ao ataque certo num Multiattack, o que sai da espera ao aplicar, desfazer e fechar, as condições
//   citadas no texto, a ordem dos alvos e a mensagem ao jogador.
//
// FUNÇÕES
//   attack(id, total, more), damage(id, of, more): os eventos da cena. docOf(...events): o documento com todos valendo.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { applyEffects, effectsByAim } from './playEffects';
import { conditionalDamage, parseAction } from './creature';
import { attackOutcome, conditionsIn, damageText, hostileFirst, outcomeLine, readStruck, startsFire, strikeAct, strikesOf, sureDamage, traitEdges } from './strikes';

const KEY = 'm:Ogre|XMM#1|actions:0';
const attack = (id, total = 18, more = {}) => ({ id, kind: 'attack', label: 'Ogre 1: Greatclub', payload: { member: 'm:Ogre|XMM#1', attackKey: KEY, name: 'Greatclub', aims: ['p:1'] }, rolls: { total, ...more } });
const damage = (id, of, more = {}) => ({ id, kind: 'damageRoll', label: 'x', payload: { member: 'm:Ogre|XMM#1', attackKey: KEY, name: 'Greatclub', aims: ['p:1'], of, types: ['bludgeoning'], ...more }, rolls: { total: 13, parts: [{ label: 'Bludgeoning', total: 13 }] } });
const docOf = (...events) => ({ events, cursor: events.length });

describe('os golpes dos monstros', () => {
  it('o dano que o texto condiciona fica fora do acerto até o mestre o ligar', () => {
    const gore = [{ formula: '2d6 + 3', type: 'piercing' }, { formula: '2d6', type: 'piercing', condition: 'If the boar moved 20+ feet straight toward it' }];
    expect(sureDamage(gore)).toEqual([gore[0]]);
    expect(damageText(gore)).toBe('2d6 + 3 piercing (+ 2d6 piercing)');
    expect(conditionalDamage(gore)).toEqual([expect.objectContaining({ defaultOn: false, part: { label: 'Piercing', formula: '2d6' }, note: gore[1].condition })]);
  });

  it('a condição depois do dano: o extra do Goblin com Advantage, e o enxame Bloodied, que troca o dano', () => {
    const goblin = parseAction({ name: 'Scimitar', entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Slashing damage, plus 2 ({@damage 1d4}) Slashing damage if the attack roll had {@variantrule Advantage|XPHB}.'] }).damage;
    expect(damageText(goblin)).toBe('1d6 + 2 slashing (+ 1d4 slashing)');
    expect(goblin[1].condition).toBe('if the attack roll had Advantage');
    expect([false, true].map((advantage) => conditionalDamage(goblin, { advantage })[0].defaultOn)).toEqual([false, true]);
    const bats = parseAction({ name: 'Bites', entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 2d4}) Piercing damage, or 2 ({@damage 1d4}) Piercing damage if the swarm is {@status Bloodied|XPHB}.'] }).damage;
    expect(damageText(bats)).toBe('2d4 piercing (or 1d4 piercing)');
    expect(conditionalDamage(bats, { view: { current: 5, max: 22 } })[0]).toMatchObject({ dice: '1d4', defaultOn: true, label: '1d4 piercing instead' });
    expect(conditionalDamage(bats, { view: { current: 22, max: 22 } })[0].defaultOn).toBe(false);
    const snakes = parseAction({ name: 'Bites', entries: ['{@h}8 ({@damage 1d8 + 4}) Piercing damage\u2014or 6 ({@damage 1d4 + 4}) Piercing damage if the swarm is {@status Bloodied|XPHB}\u2014plus 10 ({@damage 3d6}) Poison damage.'] }).damage;
    expect(damageText(snakes)).toBe('1d8 + 4 piercing + 3d6 poison (or 1d4 + 4 piercing)');
  });

  it('a vantagem do ferido: o próprio Bloodied e o alvo que não está inteiro', () => {
    const boar = { traits: [{ name: 'Bloodied Fury', entries: ['The boar has {@variantrule Advantage|XPHB} on melee attack rolls while it is {@variantrule Bloodied|XPHB}.'] }] };
    expect(traitEdges(boar, { current: 7, max: 42 })[0]).toMatchObject({ adv: 1, defaultOn: true });
    expect(traitEdges(boar, { current: 42, max: 42 })[0].defaultOn).toBe(false);
    const shark = traitEdges({ traits: [{ name: 'Blood Frenzy', entries: ["The sahuagin has Advantage on attack rolls against any creature that doesn't have all its Hit Points."] }] }, { current: 5, max: 5 });
    const aim = { targets: [{ key: 'a', hurt: true }, { key: 'b', hurt: false }] };
    expect(['a', 'b'].map((k) => applyEffects(effectsByAim(shark, aim, [k])).advantage)).toEqual([1, 0]);
  });

  it('o d20 contra a CA, com o 20 e o 1 naturais', () => {
    expect(attackOutcome({ total: 16 }, 16)).toBe('hit');
    expect(attackOutcome({ total: 15 }, 16)).toBe('miss');
    expect(attackOutcome({ total: 9, isCritical: true }, 30)).toBe('crit');
    expect(attackOutcome({ total: 40, isFumble: true }, 10)).toBe('miss');
    expect(attackOutcome({ total: 40 }, null)).toBeNull();
    expect(outcomeLine('Bram', 16, 'hit')).toBe('Against Bram, AC 16: hits');
    expect(outcomeLine('Bram', null, null)).toBe('Against Bram');
  });

  it('num Multiattack o dano entra no ataque dele, no mesmo lugar da fila', () => {
    const doc = docOf(attack('a'), attack('b'), damage('d', 'a'));
    const [one, two] = strikesOf(doc, { ids: ['a', 'b', 'd'] });
    expect(one.act).toMatchObject({ id: 'd', kind: 'damage', lines: [{ amount: 13, type: 'bludgeoning' }], hit: { id: 'a', total: 18 } });
    expect(two.act).toMatchObject({ id: 'b', kind: 'attack' });
    expect(strikesOf({ ...doc, cursor: 2 }, { ids: ['a', 'b', 'd'] }).map((s) => s.act.id)).toEqual(['a', 'b']);
  });

  it('aplicado, fechado ou de antes de recarregar, não pede mais nada', () => {
    const applied = { id: 'n', kind: 'note', payload: { strike: 'd' } };
    const ids = ['a', 'd'];
    expect(strikesOf(docOf(attack('a'), damage('d', 'a'), applied), { ids })).toEqual([]);
    expect(strikesOf({ events: [attack('a'), damage('d', 'a'), applied], cursor: 2 }, { ids })).toHaveLength(1);
    expect(strikesOf(docOf(attack('a')), { ids, closed: ['a'] })).toEqual([]);
    expect(strikesOf(docOf(attack('a')), {})).toEqual([]);
    expect(strikesOf(docOf(attack('a', 9)), { ids, ruled: { a: 'hit' } })[0].act.ruled).toBe('hit');
  });

  it('a salvaguarda do sopro corta o dano, a que vem depois de um ataque não', () => {
    const dcSave = { ability: 'dex', dc: 17, onSave: 'half' };
    expect(strikeAct(damage('d', undefined, { dcSave })).save).toEqual(dcSave);
    expect(strikeAct(damage('d', 'a', { dcSave })).save).toBeNull();
    expect(strikeAct({ ...attack('u'), kind: 'use', payload: { ...attack('u').payload, dcSave } })).toMatchObject({ kind: 'cast', save: { dc: 17, onSave: 'none' } });
    expect(strikeAct({ ...attack('x'), payload: { ...attack('x').payload, aims: [] } })).toBeNull();
  });

  it('as condições citadas, os hostis primeiro e a mensagem conferida', () => {
    expect(conditionsIn({ text: ['{@h}5 damage. If the target is Large or smaller, it has the {@condition Grappled} condition and the Restrained condition.'] })).toEqual(['Grappled', 'Restrained']);
    expect(conditionsIn({ text: ['{@h}5 damage.'] })).toEqual([]);
    expect(startsFire({ text: ['{@h}10 Fire damage. If the target is a creature or a flammable object, it starts {@hazard burning|XPHB}.'] })).toBe(true);
    expect(startsFire({ text: ["{@h}5 Fire damage. If the target is a flammable object that isn't being worn or carried, it starts {@hazard burning|XPHB}."] })).toBe(false);
    const all = [{ key: 'o', side: 'foe' }, { key: 'n', side: null }, { key: 'p', side: 'ally' }];
    expect(hostileFirst(all, 'foe').map((t) => t.key)).toEqual(['p', 'n', 'o']);
    expect(readStruck({ id: 'a', key: 'k', name: 'Ogre 1', attack: 'Greatclub', total: 18, ac: 16, outcome: 'hit' })).toMatchObject({ total: 18, ac: 16, outcome: 'hit' });
    expect(readStruck({ id: 'a', name: 'Ogre 1', outcome: 'maybe' })).toBeNull();
  });
});
