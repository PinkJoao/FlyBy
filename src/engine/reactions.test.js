// =============================================================================
// reactions.test: a que momento cada reação serve, quem pode usar qual, e a magia interrompida
// =============================================================================
// O QUE FAZ
//   Os textos de reação lidos pelo motor (engine/reactions), as reações livres de um monstro (engine/reactionsNow), e o Counterspell nos dois
//   sentidos (engine/counter).
//
// DECISÕES E ARMADILHAS
//   - Os textos são frases curtas no feitio das regras, não cópias de um livro.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { castingOf, counteredEvent, stoppedCast } from './counter';
import { applyEvent, emptyPlayState, makeEvent } from './playState';
import { NAMED, fits, namesFor, triggerOf } from './reactions';
import { creatureReactions, guardOf } from './reactionsNow';

describe('o que dispara uma reação', () => {
  it('ser acertado, tomar dano, ver alguém conjurar', () => {
    expect(triggerOf('which you take when you are hit by an attack roll')).toMatchObject({ hit: true, damage: false, cast: false });
    expect(triggerOf('which you take in response to taking damage from a creature')).toMatchObject({ hit: false, damage: true });
    expect(triggerOf('when you see a creature within 60 feet of yourself casting a spell')).toMatchObject({ cast: true, hit: false });
    expect(triggerOf('immediately after you cast a spell')).toMatchObject({ cast: false });
  });
  it('o golpe em outro não é de quem reage', () => {
    expect(triggerOf('when a creature within 5 feet of you is hit by an attack')).toMatchObject({ hit: false });
  });
  it('a que corta o dano serve já no acerto, e só para os tipos dela', () => {
    const absorb = { name: 'Absorb Elements', ...triggerOf('which you take when you take acid, cold, or fire damage', { more: 'resistance' }) };
    expect(fits(absorb, 'hit', { types: ['fire'] })).toBe(true);
    expect(fits(absorb, 'hit', { types: ['slashing'] })).toBe(false);
    expect(fits(absorb, 'damage', { types: ['cold'] })).toBe(true);
    expect(fits(absorb, 'cast')).toBe(false);
  });
  it('a de corpo a corpo não serve a uma flecha', () => {
    const parry = { name: 'Parry', ...triggerOf('The knight is hit by a melee attack roll while holding a weapon.', { me: NAMED }) };
    expect(namesFor([parry], 'hit', { reach: 'melee' })).toEqual(['Parry']);
    expect(namesFor([parry], 'hit', { reach: 'ranged' })).toEqual([]);
  });
});

describe('as reações de um monstro', () => {
  const stats = { reactions: [{ name: 'Parry', text: ['{@actTrigger} The knight is hit by a melee attack roll. {@actResponse} The knight adds 2 to its AC against that attack.'] }] };
  const group = { index: 0, name: 'Spellcasting', cost: 'reaction', rows: [{ name: 'Counterspell', condition: 'when you see a creature casting a spell', use: { key: 'spell:0:1', max: 1 } }] };
  const names = (view, able) => creatureReactions({ stats, spells: [group], view, able }).map((r) => r.name);
  it('somem com a reação gasta, sem o uso, ou sem poder agir', () => {
    expect(names({ spent: {} })).toEqual(['Parry', 'Counterspell']);
    expect(names({ spent: { 'spell:0:1': 1 } })).toEqual(['Parry']);
    expect(names({ spent: { reaction: 1 } })).toEqual([]);
    expect(names({ spent: {} }, false)).toEqual([]);
  });
  it('o Parry soma à CA', () => {
    expect(guardOf('The knight adds 2 to its AC against that attack.')).toBe(2);
    expect(guardOf('It moves away.')).toBe(0);
  });
});

describe('a magia interrompida', () => {
  const add = { id: 'm1', label: 'Bless', concentration: 'k' };
  const cast = makeEvent('cast', { label: 'Bless', payload: { level: 1, spellKey: 'k' }, ops: [{ op: 'spend', key: 'slot:1', amount: 1 }, { op: 'concentration', value: { name: 'Bless', spellKey: 'k' } }, { op: 'modifier', add }] });
  const used = { ...makeEvent('combat', { label: 'x' }), ops: [] };
  const doc = { events: [cast, used], cursor: 2 };
  const state = applyEvent(emptyPlayState(), cast);

  it('o espaço volta, a concentração e o efeito acabam, e o histórico guarda o lançamento', () => {
    const { event, gone } = counteredEvent({ doc, state, ask: { id: 'a1', counter: cast.id, from: 'Mage' } });
    const after = applyEvent(state, event);
    expect(after).toMatchObject({ spent: {}, concentration: null, modifiers: [] });
    expect(event.payload).toMatchObject({ sid: 'a1', lines: ['Stopped by Mage', 'What it cost comes back; the action does not'] });
    expect(gone).toEqual([cast]);
  });
  it('uma magia que já não está no histórico não muda nada', () => {
    expect(counteredEvent({ doc: { events: [cast], cursor: 0 }, state, ask: { id: 'a1', counter: cast.id } })).toBeNull();
  });
  it('só a magia com espaço chama o aviso, e a que responde a outra não', () => {
    expect(castingOf(cast)).toEqual({ id: cast.id, name: 'Bless', level: 1 });
    expect(castingOf(makeEvent('cast', { label: 'Light', payload: { level: 0 } }))).toBeNull();
    expect(castingOf(makeEvent('cast', { label: 'Counterspell', payload: { level: 3, counter: 'x' } }))).toBeNull();
  });
  it('o monstro perde a ação, não o uso', () => {
    const event = makeEvent('cast', { label: 'Mage casts Fireball', ops: [{ op: 'spend', member: 'g#1', key: 'spell:0:2' }, { op: 'reaction', member: 'g#1' }], payload: { member: 'g#1', economy: 'action' } });
    expect(stoppedCast(event, { key: 'spell:0:2' }, 'Aldous')).toMatchObject({ ops: [{ op: 'reaction' }], payload: { economy: 'action', lines: ['Stopped by Aldous', 'Its use comes back; the action does not'] } });
  });
});
