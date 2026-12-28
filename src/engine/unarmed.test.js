// =============================================================================
// unarmed.test: agarrar, empurrar, cair, nocautear e quebrar
// =============================================================================
// O QUE FAZ
//   Prova a CD do Grapple e do Shove, o caminho deles até o mestre, a arma improvisada, a queda, o nocaute, os objetos e a perícia da ferramenta.
//
// FUNÇÕES
//   GOBLIN: um alvo de 7 PV.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { attackByKey, grappleDc, holdDc, holdEvent, improvisedAttack } from './unarmed';
import { actOf, readAct } from './sessionAct';
import { applySceneEvent, createSceneDoc, currentSceneState, emptySceneState, hurtEvent, memberView, playerResultEvent } from './sceneState';
import { recordEvent } from './playState';
import { targetEffectsOf } from './targetEffects';
import { fallDice, rollFall } from './falling';
import { isObject, objectBlock } from './objects';
import { creatureStats } from './creature';
import { isTool, toolSkillEffects } from './toolSkills';

const GOBLIN = { member: 'g#1', name: 'Goblin', max: 7 };
const catalog = { checks: { abilities: [{ ability: 'str', mod: 1 }, { ability: 'dex', mod: 4 }], skills: [{ skill: 'slt', prof: 1 }, { skill: 'inv', prof: 0 }] }, stats: { profBonus: 3 } };
const fist = { key: 'unarmed', kind: 'unarmed', name: 'Unarmed Strike', ability: 'dex' };

describe('Grapple e Shove', () => {
  it('a CD usa o atributo do golpe, e o mestre recebe a salvaguarda de dois atributos', () => {
    expect(holdDc(fist, catalog)).toBe(15);
    expect(holdDc({ ...fist, ability: 'str' }, catalog)).toBe(12);
    const act = readAct(JSON.parse(JSON.stringify(actOf(holdEvent({ attack: fist, catalog, kind: 'shove', choice: 'prone' }), { targets: ['g#1'], economy: 'action' }))));
    expect(act).toMatchObject({ kind: 'cast', name: 'Shove (knock prone)', choice: 'prone', save: { dc: 15 } });
  });

  it('o Shove só derruba quando a escolha é derrubar', () => {
    const conditions = (choice) => targetEffectsOf({ kind: 'curated', key: 'shove' }, { choice }).effects.map((e) => e.name);
    expect([conditions('prone'), conditions('push')]).toEqual([['Prone'], []]);
  });

  it('a CD de quem agarrou volta do histórico', () => {
    let doc = createSceneDoc('s');
    const state = currentSceneState(doc);
    ({ doc } = recordEvent(doc, playerResultEvent({ state, player: 'Toma', mode: 'save', targets: [GOBLIN], save: { ability: 'str/dex', dc: 15, onSave: 'none' }, outcomes: { 'g#1': { saved: false } }, effects: [{ kind: 'condition', name: 'Grappled' }] })));
    expect([grappleDc(doc, 'g#1'), grappleDc(doc, 'g#2')]).toEqual([15, null]);
  });
});

describe('a arma improvisada', () => {
  it('1d4 sem a proficiência, e com ela para quem tem o Tavern Brawler', () => {
    const derived = { modifiers: { str: 3 }, proficiencyBonus: 2 };
    expect(improvisedAttack(derived)).toMatchObject({ toHit: { total: 3 }, damage: { dice: '1d4', bonus: 3 } });
    expect(improvisedAttack(derived, { proficient: true }).toHit.total).toBe(5);
    expect(attackByKey({ attacks: [fist], improvised: improvisedAttack(derived) }, 'improvised').name).toBe('Improvised Weapon');
  });
});

describe('cair e nocautear', () => {
  it('1d6 a cada 10 pés, até 20d6', () => {
    expect([9, 10, 35, 500].map(fallDice)).toEqual([null, '1d6', '3d6', '20d6']);
    expect(rollFall(30, () => 1)).toBe(3);
  });

  it('a queda que machuca deixa Prone', () => {
    const state = emptySceneState();
    const after = applySceneEvent(state, hurtEvent({ state, targets: [GOBLIN], amount: 4, type: 'bludgeoning', fell: 20 }));
    expect(memberView(after, 'g#1', 7)).toMatchObject({ current: 3, conditions: ['Prone'] });
    expect(hurtEvent({ state, targets: [{ ...GOBLIN, defenses: { immune: ['bludgeoning'] } }], amount: 4, type: 'bludgeoning', fell: 20 }).ops.some((o) => o.name === 'Prone')).toBe(false);
  });

  it('o nocaute deixa 1 PV e Unconscious, pelo mestre e pelo golpe do jogador', () => {
    const state = emptySceneState();
    const byHand = hurtEvent({ state, targets: [GOBLIN], amount: 30, mercy: true });
    const byHit = playerResultEvent({ state, player: 'Osric', mode: 'attack', targets: [GOBLIN], damage: [{ amount: 30, type: 'slashing' }], mercy: true });
    for (const e of [byHand, byHit]) expect(memberView(applySceneEvent(state, e), 'g#1', 7)).toMatchObject({ current: 1, conditions: ['Unconscious'] });
    expect(memberView(applySceneEvent(state, hurtEvent({ state, targets: [GOBLIN], amount: 3, mercy: true })), 'g#1', 7)).toMatchObject({ current: 4, conditions: [] });
  });
});

describe('objetos e ferramentas', () => {
  it('a CA pelo material, os PV pelo tamanho, imune a Poison e a Psychic', () => {
    const stats = creatureStats(objectBlock({ name: 'Locked door', material: 'iron', size: 'L', sturdy: false }));
    expect([stats.ac.value, stats.hp.value, stats.defenses.immune, isObject(stats)]).toEqual([19, 5, ['poison', 'psychic'], true]);
  });

  it('a vantagem de quem tem a ferramenta e a perícia que combina', () => {
    expect(toolSkillEffects(catalog, "Thieves' Tools", { slt: 'Sleight of Hand' })).toMatchObject([{ label: 'Also proficient in Sleight of Hand: Advantage', adv: true, defaultOn: false }]);
    expect([isTool("Thieves' Tools"), isTool('Lute'), isTool('Perception'), isTool('')]).toEqual([true, true, false, false]);
  });
});
