// =============================================================================
// session.test: as mensagens da sessão, a conferência do que chega e o reconhecimento do jogador
// =============================================================================
// O QUE FAZ
//   Confere a ida e a volta de cada mensagem, o corte do que vem fora dos limites e o casamento com o grupo da aventura.
//
// FUNÇÕES
//   trip(value): a mensagem depois de passar pela rede.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { PROTOCOL, describeHello, helloOf, matchPlayer, readHello, readMessage, vitalsOf, vitalsView } from './session';

const trip = (value) => readMessage(JSON.parse(JSON.stringify(value)));
const hello = { v: 1, id: 'c1', name: 'Brunhilde', level: 5, classes: 'Paladin' };

describe('session', () => {
  it('apresenta o personagem com o nível somado e as classes', () => {
    const c = { id: 'c1', meta: { name: 'Brunhilde' }, classes: [{ name: 'Paladin', level: 3 }, { name: 'Bard', level: 2 }] };
    const h = helloOf(c);
    expect(h).toMatchObject({ v: PROTOCOL, id: 'c1', name: 'Brunhilde', level: 5 });
    expect(readHello(h)).toEqual(h);
    expect(describeHello(hello)).toBe('Level 5 Paladin');
  });

  it('os sinais vão e voltam, só com as condições ativas', () => {
    const msg = trip(vitalsOf({ hp: { current: 31, max: 44, temp: 5 }, ac: 18, conditions: { poisoned: 1, prone: 0, exhaustion: 2 }, concentration: { name: 'Bless' } }));
    expect(msg).toEqual({ t: 'vitals', vitals: { hp: 31, max: 44, temp: 5, ac: 18, conditions: ['Poisoned', 'Exhaustion 2'], concentration: 'Bless', guards: [] } });
    expect(trip(vitalsOf({ hp: { current: 1, max: 2, temp: 0 }, ac: 10, used: { action: true, bonus: false, reaction: false } })).vitals.used).toEqual({ action: true, bonus: false, reaction: false });
    expect(vitalsView(msg.vitals)).toEqual({ current: 31, max: 44, temp: 5, down: false });
    expect(vitalsView({ hp: 0, max: 44, temp: 0 }).down).toBe(true);
  });

  it('o que vem fora dos limites é cortado', () => {
    const { vitals } = readMessage({ t: 'vitals', hp: 9e9, max: 40.4, temp: -3, ac: 'dezoito', conditions: ['x'.repeat(500), 7, ...Array(50).fill('a')], concentration: 'a\nb' });
    expect(vitals).toMatchObject({ hp: 40, max: 40, temp: 0, ac: null, concentration: 'a b' });
    expect(vitals.conditions).toHaveLength(19);
    expect(vitals.conditions[0]).toHaveLength(40);
  });

  it('o que não se entende é ignorado', () => {
    for (const raw of [null, 3, 'x', {}, { t: 'dance' }, { t: 'vitals' }, { t: 'hello' }, { t: 'hello', hello: { id: 'a' } }]) expect(readMessage(raw)).toBeNull();
    expect(readMessage({ t: 'welcome', adventure: 'Mine', pass: 'curto' })).toEqual({ t: 'welcome', adventure: 'Mine', campaign: null, pass: null, secret: null, chat: false });
  });

  it('o aviso aberto na tela de alguém, com prazo ou sem, e como acabou', () => {
    expect(readMessage({ t: 'watch', id: 'a', by: 'Ogre 1', ms: 8000 })).toEqual({ t: 'watch', id: 'a', by: 'Ogre 1', who: null, ms: 8000, end: null });
    expect(readMessage({ t: 'watch', id: 'a', who: 'Aria', ms: null, end: 'reacted' })).toMatchObject({ who: 'Aria', ms: null, end: 'reacted' });
    expect(readMessage({ t: 'watch', id: 'a', end: 'danced' }).end).toBeNull();
    expect(readMessage({ t: 'watch', id: 'a', choosing: true })).toMatchObject({ choosing: true, ms: null });
    expect(readMessage({ t: 'watch', id: 'a', end: 'reacted', what: 'Shield' })).toMatchObject({ end: 'reacted', what: 'Shield' });
    expect(readMessage({ t: 'watch', ms: 8000 })).toBeNull();
  });

  it('reconhece pelo id e, sem ele, pelo nome livre', () => {
    const party = [{ id: 'p1', name: 'Aria' }, { id: 'p2', name: ' brunhilde ' }, { id: 'p3', name: 'Outro', characterId: 'c9' }];
    expect(matchPlayer(party, hello)?.id).toBe('p2');
    expect(matchPlayer(party, { ...hello, id: 'c9' })?.id).toBe('p3');
    expect(matchPlayer([{ id: 'p2', name: 'Brunhilde', characterId: 'c7' }], hello)).toBeNull();
  });
});
