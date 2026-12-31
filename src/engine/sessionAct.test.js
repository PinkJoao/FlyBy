// =============================================================================
// sessionAct.test: o que o jogador fez, a caminho do histórico do mestre
// =============================================================================
// O QUE FAZ
//   Prova o que sai de cada rolagem da ficha, a leitura do que chega, o dano que entra no ataque dele, o desfazer dos dois lados, o turno
//   preenchido e o que vai a cada um.
//
// FUNÇÕES
//   sent(event, opts): a mensagem como chega do outro lado. item(act): um cartão da Aria.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { actionDraft, logOf } from '../components/adventures/composerDraft';
import { actOf, actText, damageLines, draftOf, dropAct, handLines, healActEvent, hitOfAct, mergeAct, readAct, readHit, resultText, sentOf, splitAct, splitLog, unact } from './sessionAct';
import { createSceneDoc, currentSceneState } from './sceneState';
import { recordEvent } from './playState';

const attack = { id: 'a1', kind: 'attack', label: 'Longsword', payload: { attackKey: 'w1' }, rolls: { total: 18 } };
const damage = { id: 'd1', kind: 'damageRoll', label: 'Longsword', payload: { attackKey: 'w1', types: ['slashing'] }, rolls: { total: 14, parts: [{ label: 'Longsword', total: 6 }, { label: 'Modifier', total: 3 }, { label: 'Divine Smite (radiant)', total: 5 }] } };
const fireball = { id: 'f1', kind: 'damageRoll', label: 'Fireball', payload: { attackKey: 'spell:wizard|Fireball', types: ['fire'], save: { ability: 'dex', dc: 15 } }, rolls: { total: 28, parts: [{ label: 'Fireball', total: 28 }] } };
const sent = (event, opts) => readAct(JSON.parse(JSON.stringify(actOf(event, opts))));
const item = (act) => ({ from: 'aria', act });
const TARGETS = [{ key: 'ogre#1', member: 'ogre#1', name: 'Ogre 1', ac: 11, max: 68 }, { key: 'ogre#2', member: 'ogre#2', name: 'Ogre 2', ac: 19, max: 68 }, { key: 'p2', name: 'Bram', linked: true, characterId: 'bram' }];

describe('o que o jogador fez', () => {
  it('cada parte do dano leva o tipo dela, e o modificador o da arma', () => {
    expect(damageLines(damage)).toEqual([{ amount: 9, type: 'slashing' }, { amount: 5, type: 'radiant' }]);
    expect(actText(sent(damage))).toBe('9 slashing + 5 radiant damage');
    expect(actText(sent(fireball))).toBe('28 fire damage, DC 15 Dexterity save');
  });

  it('só manda o que o mestre aplica', () => {
    const heal = { id: 'h', kind: 'healRoll', label: 'Cure Wounds', payload: {}, rolls: { total: 9 } };
    expect(actOf({ id: 'x', kind: 'check', label: 'Stealth', payload: {}, rolls: { total: 9 } })).toBeNull();
    expect(actOf(heal)).toBeNull();
    expect(actOf({ ...heal, payload: { healed: 9 } }, { targets: ['p2'] })).toBeNull();
    expect(actText(sent(heal, { targets: ['p2'] }))).toBe('9 HP healed');
    expect(actOf({ id: 'c', kind: 'cast', label: 'Hold Person', payload: { spellKey: 's', save: { ability: 'wis', dc: 15 } } }).save.dc).toBe(15);
    expect(actOf({ id: 'c', kind: 'cast', label: 'Fireball', payload: { spellKey: 's', damage: true, save: { ability: 'dex', dc: 15 } } })).toBeNull();
  });

  it('uma marca vai com o alvo e a escolha, e o extra leva o tipo dela', () => {
    const hex = { id: 'c', kind: 'cast', label: 'Hex', payload: { spellKey: 'spell:w|Hex', level: 1, marked: { name: 'Hex', choice: 'str' } } };
    expect(actOf(hex)).toBeNull();
    const act = sent(hex, { targets: ['ogre#1'], economy: 'bonus' });
    expect(act).toMatchObject({ kind: 'cast', name: 'Hex', choice: 'str', save: null, targets: ['ogre#1'], economy: 'bonus' });
    expect(draftOf({ source: null }, act, TARGETS)).toMatchObject({ mode: 'effect', chosen: ['ogre#1'] });
    const lines = damageLines({ payload: { types: ['piercing'] }, rolls: { parts: [{ label: 'Longbow', total: 6 }, { label: 'Hex (necrotic, cursed target)', total: 4 }, { label: 'Sneak Attack', total: 3 }] } });
    expect(lines).toEqual([{ amount: 9, type: 'piercing' }, { amount: 4, type: 'necrotic' }]);
  });

  it('uma feature: o sopro com salvaguarda, a cura com alvo e o que não rola nada', () => {
    const use = (payload, parts = []) => ({ id: 'u', kind: 'use', label: 'Breath Weapon', payload: { actionKey: 'k', activityId: 'a', types: [], ...payload }, rolls: { total: 9, parts } });
    expect(actText(sent(use({ types: ['fire'], save: { abilities: ['dex'], dc: 11 } }, [{ label: 'fire', total: 7 }, { label: 'Bonus', total: 2 }])))).toBe('9 fire damage, DC 11 Dexterity save');
    expect(sent(use({ save: { abilities: ['wis'], dc: 12 } }))).toMatchObject({ kind: 'cast', save: { ability: 'wis', dc: 12, onSave: 'none' } });
    expect(sent(use({ heals: 5 }, [{ label: 'Healing', total: 5 }]), { targets: ['p2'] })).toMatchObject({ kind: 'heal', total: 5 });
    expect(sent(use({ attack: { total: 17, natural: 1 } }))).toMatchObject({ kind: 'attack', total: 17, fumble: true });
    expect(actOf(use({ heals: 5 }))).toBeNull();
    expect(actOf(use({}))).toBeNull();
  });

  it('o resultado do ataque vai com o que a ficha precisa para rolar o dano, e nada do alvo', () => {
    const hit = readHit(JSON.parse(JSON.stringify(hitOfAct({ id: 'a1', key: 'item:sword', name: 'Longsword', total: 18 }, 'crit', [TARGETS[0]]))));
    expect(hit).toEqual({ id: 'a1', key: 'item:sword', name: 'Longsword', total: 18, outcome: 'crit', targets: [{ key: 'ogre#1', name: 'Ogre 1' }] });
    for (const bad of [null, {}, { ...hit, outcome: 'maybe' }, { ...hit, id: '' }]) expect(readHit(bad)).toBeNull();
  });

  it('recusa o que não conhece e corta o que passa do limite', () => {
    for (const bad of [null, {}, { id: 'a', name: 'x' }, { id: 'a', name: 'x', kind: 'rm' }, { name: 'x', kind: 'attack' }]) expect(readAct(bad)).toBeNull();
    const act = readAct({ id: 'a', name: 'x', kind: 'damage', hit: { total: 99 }, ruled: 'hit', lines: [{ amount: 1e9, type: 'fire' }, { amount: -4 }, { amount: 3, type: '<b>' }], save: { ability: 'luck', dc: 10 }, targets: ['k', 4], economy: 'all' });
    expect(act).toMatchObject({ lines: [{ amount: 9999, type: 'fire' }, { amount: 3, type: '' }], save: null, targets: ['k'], economy: null });
    expect(act).not.toHaveProperty('hit');
    expect(act).not.toHaveProperty('ruled');
  });

  it('o dano entra no ataque dele, e desfazer devolve o ataque', () => {
    const hit = item(sent(attack, { targets: ['ogre#1'], economy: 'action' }));
    const both = mergeAct([hit], item(sent(damage)));
    expect(both).toHaveLength(1);
    expect(both[0].act).toMatchObject({ kind: 'damage', targets: ['ogre#1'], economy: 'action', hit: { total: 18 } });
    expect(actText(both[0].act)).toBe('18 to hit, 9 slashing + 5 radiant damage');
    expect(unact(both, 'aria', 'd1')).toEqual([hit]);
    expect(unact([hit], 'aria', 'a1')).toEqual([]);
    expect(unact(both, 'bram', 'd1')).toBeNull();
    const two = mergeAct([hit, item({ ...sent(attack), id: 'beam-2' })], item({ ...sent(damage), after: hit.act.id }));
    expect(two.map((a) => [a.act.kind, a.act.hit?.id ?? null, a.act.id === 'beam-2'])).toEqual([['damage', hit.act.id, false], ['attack', null, true]]);
    expect(mergeAct([hit], { from: 'bram', act: sent(damage) })).toHaveLength(2);
    expect(mergeAct([hit], item(sent(fireball)))).toHaveLength(2);
  });

  it('uma rolagem refeita troca a antiga', () => {
    const again = item(sent({ ...attack, id: 'a2', label: 'Longsword (reroll)', payload: { attackKey: 'w1', reroll: { of: 'a1' } }, rolls: { total: 25 } }));
    expect(again.act.name).toBe('Longsword');
    expect(mergeAct([item(sent(attack))], again).map((a) => a.act.total)).toEqual([25]);
    expect(mergeAct(mergeAct([item(sent(attack))], item(sent(damage))), again)[0].act).toMatchObject({ id: 'd1', hit: { total: 25 } });
  });

  it('o turno chega preenchido: acerto pela CA, crítico, 1 natural e o que o mestre disse', () => {
    const outcomes = (over, ruled) => {
      const [one] = mergeAct([item({ ...sent({ ...attack, ...over }, { targets: ['ogre#1', 'ogre#2', 'sumiu'] }), ...(ruled ? { ruled } : {}) })], item(sent(damage)));
      const draft = draftOf(actionDraft('action'), one.act, TARGETS);
      expect(draft.step).toBe('details');
      return Object.values(logOf(draft, TARGETS).outcomes).map((o) => o.hit);
    };
    expect(outcomes({})).toEqual(['hit', 'miss']);
    expect(outcomes({ payload: { attackKey: 'w1', critical: true } })).toEqual(['crit', 'crit']);
    expect(outcomes({ rolls: { total: 30, isFumble: true } })).toEqual(['miss', 'miss']);
    expect(outcomes({ rolls: { total: 2 } }, 'hit')).toEqual(['hit', 'hit']);
    const area = draftOf(actionDraft('action'), sent(fireball, { targets: ['ogre#1'] }), TARGETS);
    expect(area).toMatchObject({ mode: 'save', step: 'saves', ability: 'dex', dc: '15', onSave: 'half' });
    expect(draftOf(actionDraft('action'), sent(attack), TARGETS)).toMatchObject({ step: 'targets', trail: [] });
    const at = TARGETS.find((t) => t.ac != null);
    const close = (total) => draftOf(actionDraft('action'), { ...sent(attack), targets: [at.key], total, critical: false, fumble: false, near: true }, TARGETS).hits;
    expect(close(at.ac)).toEqual({ [at.key]: 'crit' });
    expect(close(at.ac - 1)).toEqual({});
  });

  it('o jogador ouve só o resultado, e os outros ligados recebem o pedido', () => {
    const log = logOf({ ...draftOf(actionDraft('action'), sent(fireball, { targets: ['ogre#1', 'p2'] }), TARGETS), outcomes: { 'ogre#1': { saved: true, total: 17 } } }, TARGETS);
    expect(resultText('Fireball', log)).toBe('Fireball: Ogre 1 saved');
    const [one, ...rest] = sentOf({ name: 'Aria' }, log);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ to: 'bram', ask: { what: 'save', ability: 'dex', dc: 15, amount: 28, type: 'fire', from: 'Aria' } });
    expect(sentOf({ name: 'Aria' }, { ...log, save: null, effects: [{ kind: 'condition', name: 'Prone' }] }).map((s) => s.ask.what)).toEqual(['damage', 'condition']);
  });

  it('a cura anotada pelo mestre e o golpe que errou', () => {
    const base = { mode: 'heal', targets: [TARGETS[0], TARGETS[2]], damage: [{ amount: 9, type: '' }], save: null, effects: [], outcomes: {} };
    expect(sentOf({ name: 'Aria' }, base).map((s) => s.ask)).toMatchObject([{ what: 'heal', amount: 9, from: 'Aria' }]);
    expect(sentOf({ name: 'Ogre' }, { ...base, mode: 'attack', outcomes: { p2: { hit: 'miss' } } })).toEqual([]);
  });

  it('a cura vai à criatura e à ficha, e o turno desfeito sai do meio da cena', () => {
    const doc = createSceneDoc('s');
    const act = sent({ id: 'h', kind: 'healRoll', label: 'Cure Wounds', payload: {}, rolls: { total: 9 } }, { targets: ['ogre#1', 'p2'] });
    const event = healActEvent({ player: { id: 'p1', name: 'Aria' }, act, state: currentSceneState(doc), targets: [TARGETS[0], TARGETS[2]] });
    expect(event.payload.sent).toMatchObject([{ to: 'bram', ask: { what: 'heal', amount: 9, from: 'Aria' } }]);
    expect(event.payload.lines).toEqual(['Ogre 1 heals 0, to 68 HP', 'Bram heals 9, on their sheet']);
    const applied = recordEvent(doc, { ...event, payload: { ...event.payload, item: item(act) } }).doc;
    const after = recordEvent(applied, { ...event, id: 'other' }).doc;
    const r = dropAct(after, 'aria', 'h');
    expect(r.doc.events.map((e) => e.id)).toEqual(['other']);
    expect(r.doc.cursor).toBe(1);
    expect(dropAct(after, 'bram', 'h')).toBeNull();
  });

  it('uma rolagem mudada à mão troca a de antes, com o total que saiu, e a velha que chega depois não vale', () => {
    const first = item(sent(attack, { targets: ['ogre#1'] }));
    const changed = item({ ...sent({ ...attack, payload: { ...attack.payload, edited: { from: 18, was: {} } }, rolls: { total: 25 } }), edit: 5 });
    expect(handLines(first.act)).toEqual([]);
    const [one] = mergeAct([first], changed);
    expect(one.act).toMatchObject({ total: 25, was: 18, targets: ['ogre#1'] });
    expect(handLines(one.act)).toEqual(['Changed by hand, rolled 18']);
    expect(mergeAct([one], first)).toEqual([one]);
    const [hurt] = mergeAct([one], item(sent(damage)));
    expect(handLines(hurt.act)).toEqual(['To hit changed by hand, rolled 18']);
  });

  it('os dardos numa rolagem só: cada alvo com o seu, e o que não é de nenhum no primeiro', () => {
    const volley = { id: 'm1', kind: 'damageRoll', label: 'Magic Missile', payload: { attackKey: 'mm', types: ['force'], shares: [{ key: 'ogre#1', count: 2 }, { key: 'p2', count: 1 }] }, rolls: { total: 14, parts: [{ label: '2 darts on Ogre 1 (force)', total: 7 }, { label: '1 dart on Bram (force)', total: 4 }, { label: 'Empowered', total: 3 }] } };
    const act = sent(volley, { targets: ['ogre#1', 'p2'] });
    expect(act.shares).toEqual([{ key: 'ogre#1', amount: 10 }, { key: 'p2', amount: 4 }]);
    const log = logOf(draftOf(actionDraft('action'), act, TARGETS), TARGETS);
    expect(splitLog(log).map((l) => [l.targets[0].name, l.damage])).toEqual([['Ogre 1', [{ amount: 10, type: 'force' }]], ['Bram', [{ amount: 4, type: 'force' }]]]);
    expect(sentOf({ name: 'Aria' }, log).map((x) => [x.to, x.ask.amount])).toEqual([['bram', 4]]);
    const pieces = splitAct(act);
    expect(pieces.map((p) => [p.id, p.targets, p.lines[0].amount])).toEqual([['m1|0', ['ogre#1'], 10], ['m1|1', ['p2'], 4]]);
    const acts = pieces.map(item);
    expect(unact(acts, 'aria', 'm1')).toEqual([]);
    expect(mergeAct(acts, item({ ...act, edit: 1 }))).toHaveLength(1);
  });

  it('a forma do Polymorph vem com a magia e vira efeito do monstro', () => {
    const act = readAct({ id: 'f', kind: 'cast', name: 'Polymorph', targets: ['ogre#1'], save: { ability: 'wis', dc: 15, onSave: 'none' }, form: { name: 'Wolf', source: 'XMM', temp: 11 } });
    expect(act.form).toEqual({ name: 'Wolf', source: 'XMM', temp: 11 });
    expect(readAct({ ...act, form: { temp: 3 } }).form).toBeUndefined();
  });
});
