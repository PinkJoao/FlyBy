// =============================================================================
// sessionFeed.test: as rolagens da mesa
// =============================================================================
// O QUE FAZ
//   Prova o resumo de cada tipo de rolagem, a leitura do que chega, a lista (trocar, tirar e o limite) e as notícias da luta em palavras.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { addRoll, askNews, headline, newsFor, readRoll, rollOf, strikeNews, tableNews } from './sessionFeed';

describe('as rolagens da mesa', () => {
  it('resume o que foi rolado, e só isso', () => {
    expect(rollOf({ id: 'a', kind: 'attack', label: 'Longsword', rolls: { total: 25, isCritical: true } })).toEqual({ id: 'a', label: 'Longsword', what: 'to hit', total: 25, mark: 'critical' });
    expect(rollOf({ id: 'b', kind: 'check', label: 'Stealth', rolls: { total: 3, isFumble: true } })).toMatchObject({ what: '', mark: 'natural 1' });
    expect(rollOf({ id: 'c', kind: 'use', label: 'Breath', payload: { attack: { total: 14, natural: 9 } }, rolls: { total: 14 } })).toMatchObject({ what: 'to hit', total: 14 });
    expect(rollOf({ id: 'd', kind: 'use', label: 'Rage', payload: {} })).toBeNull();
    expect(rollOf({ id: 'e', kind: 'damage', label: 'Hurt', payload: { taken: 5 }, rolls: { total: 5 } })).toBeNull();
    expect(rollOf({ id: 'f', kind: 'deathSave', label: 'Death Saving Throw', rolls: { total: 8 } })).toMatchObject({ death: true, total: 8 });
    expect(rollOf(undefined)).toBeNull();
  });

  it('confere o que chega', () => {
    expect(readRoll({ id: 'a', label: ' Long\nsword ', what: 'to hit', total: 99999, mark: 'x', who: 'Aria' })).toEqual({ id: 'a', label: 'Long sword', what: 'to hit', total: 9999, mark: null, who: 'Aria' });
    expect(readRoll({ id: 'a', label: 'x', total: 8, death: true, hush: true })).toMatchObject({ death: true, hush: true });
    expect(readRoll({ id: 'a', label: 'x', total: 8, death: 1 })).not.toHaveProperty('death');
    expect(readRoll({ id: 'a', gone: true })).toEqual({ id: 'a', gone: true });
    expect([readRoll({ id: 'a', label: 'x' }), readRoll({ label: 'x', total: 1 }), readRoll(null)]).toEqual([null, null, null]);
  });

  it('a mais nova primeiro; a mesma troca, a desfeita sai, e a lista tem fim', () => {
    let feed = addRoll(addRoll([], { id: 'a', total: 1 }), { id: 'b', total: 2 });
    expect(feed.map((r) => r.id)).toEqual(['b', 'a']);
    feed = addRoll(feed, { id: 'a', total: 9 });
    expect(feed[1].total).toBe(9);
    expect(addRoll(feed, { id: 'b', gone: true }).map((r) => r.id)).toEqual(['a']);
    for (let i = 0; i < 320; i += 1) feed = addRoll(feed, { id: `n${i}`, total: i });
    expect(feed).toHaveLength(300);
  });
});

describe('as notícias da luta', () => {
  const row = (key, name, word = 'Unhurt', conditions = []) => ({ key, name, word, conditions });
  const table = (turn, round, rows) => ({ fight: 'f', turn, round, you: 'p', rows });

  it('o golpe e o que chegou à ficha, sem CA nem total', () => {
    expect(strikeNews({ name: 'Ogre 1', attack: 'Greatclub', targets: ['Aria'], outcome: 'hit' })).toEqual({ who: 'Ogre 1', text: 'hits Aria with Greatclub' });
    expect(strikeNews({ name: 'Ogre 1', attack: 'Greatclub', targets: ['Aria'], outcome: null })).toBeNull();
    expect(askNews({ what: 'damage', amount: 13, type: 'piercing', from: 'Ogre 1' })).toBe('took 13 piercing damage from Ogre 1');
    expect(askNews({ what: 'save', ability: 'dex', dc: 15, from: 'Ogre 1' })).toBe('must roll a Dexterity save against Ogre 1');
    expect(askNews({ what: 'condition', condition: 'prone', level: 1 })).toBeNull();
  });

  it('o que mudou de uma mesa para a outra', () => {
    const one = table('p', 1, [row('p', 'Aria'), row('o', 'Ogre 1'), row('w', 'Wolf', 'Hurt', ['Prone'])]);
    const two = table('o', 1, [row('p', 'Aria'), row('o', 'Ogre 1', 'Bloodied', ['Poisoned']), row('w', 'Wolf', 'Down'), row('x', 'Bat')]);
    expect(tableNews(one, two).map((n) => `${n.who} ${n.text}`)).toEqual(['Ogre 1 is Bloodied', 'Ogre 1 is Poisoned', 'Wolf is down', 'Wolf is no longer Prone', 'Bat joins the fight', 'Ogre 1 Round 1']);
    expect(tableNews(two, two)).toEqual([]);
    expect(tableNews(table('p', 1, [row('o', 'Ogre 1')]), table('p', 1, [row('o', 'Ogre 1', 'Down', ['Unconscious', 'Prone'])])).map((n) => n.text)).toEqual(['is down']);
    expect(tableNews(null, one)).toMatchObject([{ who: 'Aria', turn: true }]);
    expect(tableNews(one, { ...one, fight: null })).toEqual([]);
  });

  it('a barra fechada diz primeiro quem caiu nesta vez', () => {
    const down = (who) => ({ id: who, who, text: 'is down' });
    const last = { id: 'z', who: 'Ogre', text: 'is Bloodied' };
    expect(headline([last, down('Goblin 2'), down('Goblin 1'), { id: 't', who: 'Aria', turn: true, text: 'Round 1' }])).toMatchObject({ who: 'Goblin 1 and Goblin 2', text: 'are down' });
    expect(headline([down('Goblin 3'), down('Goblin 2'), down('Goblin 1')]).who).toBe('Goblin 1 and 2 more');
    expect(headline([last, { id: 't', turn: true }, down('Goblin 1')])).toBe(last);
    expect(headline([{ id: 't', turn: true }])).toBeNull();
    expect(headline([{ id: 't', turn: true, start: true }, last])).toBeNull();
  });

  it('a faixa fala com o jogador, sem repetir o que ele rolou', () => {
    const feed = [{ id: 'a', who: 'You', mine: true, total: 3 }, { id: 'b', who: 'Aria', text: 'took 3 damage' }, { id: 'c', who: 'Bram', total: 5 }];
    expect(newsFor(feed, table('p', 1, [row('p', 'Aria')])).map((r) => r.who)).toEqual(['You', 'Bram']);
    expect(newsFor([{ id: 'd', who: 'Ogre 1', text: 'hits Aria with Greatclub' }, { id: 'e', who: 'Aria', text: 'is down' }], table('p', 1, [row('p', 'Aria')])).map((r) => `${r.who} ${r.text}`)).toEqual(['Ogre 1 hits you with Greatclub', 'You are down']);
    expect(readRoll({ id: 'b', who: 'Bram', text: ' is down ' })).toEqual({ id: 'b', who: 'Bram', text: 'is down' });
  });
});
