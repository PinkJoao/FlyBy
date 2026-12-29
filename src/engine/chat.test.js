// =============================================================================
// chat.test: a lista da mesa numa ordem só, e o que cada lado vê nela
// =============================================================================
// FUNÇÕES
//   event(id, s, more), doc(events, cursor), line(id, s, who, more): um evento, o documento de jogo e uma linha da mesa, `s` segundos depois do começo.
//   at(s): essa hora. keys(items): as chaves da lista, sem os dias.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { chatItems, newsLine, readSay } from './chat';

const T = Date.parse('2026-12-29T20:00:00Z');
const at = (s) => T + s * 1000;
const event = (id, s, more = {}) => ({ id, at: new Date(at(s)).toISOString(), kind: 'check', label: id, payload: {}, ...more });
const doc = (events, cursor = events.length) => ({ events, cursor });
const line = (id, s, who, more = {}) => ({ id, at: at(s), who, ...more });
const keys = (items) => items.filter((x) => x.type !== 'day').map((x) => x.key);
const ARIA = { name: 'Aria', key: 'pc:1', id: 'abcdef123' };

describe('a lista do chat', () => {
  it('eventos e linhas numa ordem só, da mais velha para a mais nova', () => {
    const items = chatItems({ doc: doc([event('a', 1), event('b', 5)]), feed: [line('m', 6, 'Bram', { say: 'hi' }), line('r', 3, 'Bram', { label: 'Stealth', total: 12 })] });
    expect(items[0].type).toBe('day');
    expect(keys(items)).toEqual(['a', 'r', 'b', 'm']);
  });

  it('a própria rolagem, que volta pela mesa, não aparece duas vezes', () => {
    const feed = [line('a', 1, 'Aria', { mine: true, label: 'Stealth', total: 9 })];
    expect(keys(chatItems({ doc: doc([event('a', 1)]), feed, me: ARIA }))).toEqual(['a']);
  });

  it('o resultado de uma rolagem vira nota do cartão dela', () => {
    const feed = [line('a|result', 2, 'Aria', { text: 'hits Ogre 1' }), line('b|result', 4, 'Bram', { text: 'misses Ogre 1' }), line('b', 3, 'Bram', { label: 'Mace', total: 7 })];
    const items = chatItems({ doc: doc([event('a', 1)]), feed, me: ARIA });
    expect(keys(items)).toEqual(['a', 'b']);
    expect(items.map((x) => x.notes).filter((n) => n?.length)).toEqual([['You hit Ogre 1'], ['Bram misses Ogre 1']]);
  });

  it('o desfeito fica marcado, e a conversa nunca', () => {
    const items = chatItems({ doc: doc([event('a', 1), event('b', 3)], 1), feed: [line('m', 4, 'Bram', { say: 'hi' })] });
    expect(items.filter((x) => x.undone).map((x) => x.key)).toEqual(['b']);
  });

  it('a vez é um título; o que ela traz além disso, um cartão', () => {
    const turn = (id, s, p) => event(id, s, { kind: 'combat', label: "Ogre 1's turn", payload: { round: 2, turn: 'o', ...p } });
    expect(keys(chatItems({ doc: doc([turn('a', 1), turn('b', 2, { lines: ['Rock recharges'] })]) }))).toEqual(['turn-a', 'turn-b', 'b']);
  });

  it('o mestre só vê as linhas desta cena, mas a conversa toda, e não repete o que o aparelho dele escreveu', () => {
    const feed = [line('x', 1, 'Aria', { label: 'Stealth', total: 3, scene: 's2' }), line('m', 2, 'Aria', { say: 'hi', scene: 's2' }), line('n', 3, 'Ogre 1', { text: 'is prone', scene: 's1', own: true }), line('y', 4, 'Aria', { label: 'Arcana', total: 5, scene: 's1' })].reverse();
    expect(keys(chatItems({ feed, host: true, scene: 's1' }))).toEqual(['m', 'y']);
  });

  it('os filtros: só a conversa, ou só quem está em foco', () => {
    const opts = { doc: doc([event('a', 1, { payload: { who: 'o' } }), event('b', 2)]), feed: [line('p', 4, 'The DM', { pic: 'data:image/webp;base64,AA' }), line('r', 3, 'Bram', { label: 'Mace', total: 7 })] };
    expect(keys(chatItems({ ...opts, filter: 'talk' }))).toEqual(['p']);
    expect(keys(chatItems({ ...opts, filter: 'focus', focus: { event: (e) => e.payload.who === 'o', line: (l) => l.who === 'Bram' } }))).toEqual(['a', 'r']);
  });
});

describe('uma mensagem que chega', () => {
  it('é cortada e limpa, e a vazia não passa', () => {
    expect(readSay({ id: '1', who: 'Bram', say: '  a   b\n\n\n\nc ' })).toEqual({ id: '1', who: 'Bram', say: 'a b\n\nc' });
    expect(readSay({ id: '1', who: 'Bram', say: 'x'.repeat(900) }).say).toHaveLength(500);
    for (const bad of [null, {}, { id: '1', say: '   ' }, { say: 'x' }, { id: '1', say: 5 }]) expect(readSay(bad)).toBeNull();
  });

  it('o aviso diz quem e quantas', () => {
    expect(newsLine({ who: 'Bram', say: 'wait\nfor me' }, 3)).toBe('Bram: wait for me (3 new)');
    expect(newsLine({ who: 'The DM', pic: 'x' }, 1)).toBe('The DM sent a picture');
  });
});
