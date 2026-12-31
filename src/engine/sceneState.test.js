// =============================================================================
// sceneState.test: o jogo da cena do mestre (engine/sceneState)
// =============================================================================
// O QUE FAZ
//   Prova o redutor, os grupos do elenco, a ordem de iniciativa, as condições na rolagem, o dano com
//   defesas e temporário, o começo do turno (recarga e lendárias), o fim do combate, a concentração
//   e a salvaguarda de cada alvo no registro do jogador, os reforços, a troca de fase e o NPC entre cenas,
//  a atitude de cada grupo, a Influence, os segredos, as armadilhas e a luz e o relógio.
//
// FUNÇÕES
//   apply(state, event): aplica um evento; rngOf(values): dados fixos.
//
// DECISÕES E ARMADILHAS
//   - Os dados vêm do sequenceRng do dice.js, para o número ser o do teste.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { sequenceRng } from './dice';
import { recordEvent, undoEvent } from './playState';
import {
  applySceneEvent, applySceneOp, createSceneDoc, currentSceneState, defensesOf, emptySceneState, endCombatEvent,
  healEvent, hurtEvent, initiativeOrder, markEvent, memberView, nextTurnEvent, normalizeSceneDoc, playerNoteEvent,
  rechargeEvent, sceneGroups, startCombatEvent, testEvent, spendEvent, damageRollEvent, memberRollEffects,
  exhaustionEvent, memberEffective, splitEvent, rejoinEvent, concentrationEvent, concentrationSaveEvent, concentratingOn,
  incapacitates, sceneConditionEvent, sceneEffectEvent, sceneOf, joinCombatEvent, leaveCombatEvent, carryOverEvent, isFresh, memberOf,
  playerSaves, playerResultEvent, lastPlayerDc, offTurnReminders, repeatSaveEvent, pendingConcentrationChecks, combatSummary,
  groupAttitude, isFoe, peopleOf, attitudeEvent, influenceDc, influenceMode, influenceEvent, influenceFailures,
  secretEvent, secretFound, secretTally, snippet,
  hazardCheckEvent, hazardTriggerEvent, hazardResetEvent, hazardState,
  clockEndOps, fmtClock, lightEvent, sceneClock, sceneLight,
  playedOf, sideOf, togetherEvent,
} from './sceneState';
import { applyEffects } from './playEffects';
import { askNoteEvent } from './sessionAsk';

const apply = (state, event) => applySceneEvent(state, event);
const rngOf = (values) => sequenceRng(values);

const adventure = { party: [{ id: 'a', name: 'Aria', level: 3 }, { id: 'b', name: 'Bram', level: 3 }] };
const npcs = [{ id: 'x', name: 'Mira', creature: { name: 'Guard', source: 'XMM' } }];
const scene = {
  participants: [
    { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 },
    { kind: 'npc', ref: 'x' },
  ],
};

describe('sceneGroups', () => {
  it('makes one group per player, NPC and monster, with a member per copy', () => {
    const groups = sceneGroups(scene, adventure, npcs);
    expect(groups.map((g) => g.id)).toEqual(['p:a', 'p:b', 'm:Ogre|XMM', 'n:x']);
    expect(groups[2].members).toEqual(['m:Ogre|XMM#1', 'm:Ogre|XMM#2']);
    expect(groups[3]).toMatchObject({ kind: 'npc', name: 'Mira', members: ['n:x#1'] });
    expect(groups[0].members).toEqual([]);
  });
});

describe('attitude', () => {
  const groups = sceneGroups({ participants: [
    { kind: 'monster', ref: { name: 'Goblin', source: 'XMM' }, count: 2 },
    { kind: 'monster', ref: { name: 'Bandit', source: 'XMM' }, count: 1, attitude: 'indifferent' },
    { kind: 'npc', ref: 'x' },
  ] }, adventure, npcs);
  const [, , goblins, bandit, mira] = groups;

  it('enters with the attitude of the cast: monsters hostile, NPCs indifferent', () => {
    const s = emptySceneState();
    expect([goblins, bandit, mira].map((g) => groupAttitude(s, g))).toEqual(['hostile', 'indifferent', 'indifferent']);
    expect(groupAttitude(s, groups[0])).toBe(null);
    expect(groups.filter((g) => isFoe(s, g)).map((g) => g.name)).toEqual(['Goblin']);
    expect(peopleOf(s, groups).map((g) => g.name)).toEqual(['Bandit', 'Mira']);
  });

  it('a change is recorded, undone with the event, and keeps the soured one among the people', () => {
    let s = emptySceneState();
    const ev = attitudeEvent({ state: s, group: bandit, value: 'hostile' });
    expect(ev.label).toBe('Bandit: Indifferent to Hostile');
    s = apply(s, ev);
    expect(isFoe(s, bandit)).toBe(true);
    expect(peopleOf(s, groups).map((g) => g.name)).toEqual(['Bandit', 'Mira']);
    s = apply(s, attitudeEvent({ state: s, group: goblins, value: 'friendly' }));
    expect(peopleOf(s, groups).map((g) => g.name)).toEqual(['Goblin', 'Bandit', 'Mira']);
    const { doc } = recordEvent(createSceneDoc('s'), ev);
    expect(isFoe(currentSceneState(doc), bandit)).toBe(true);
    expect(isFoe(currentSceneState(undoEvent(doc).doc), bandit)).toBe(false);
    expect(normalizeSceneDoc({ ...doc, baseline: { ...doc.baseline, attitudes: { [bandit.id]: 'hostile' } } }, 's').baseline.attitudes).toEqual({ [bandit.id]: 'hostile' });
  });

  it('the end of combat gives XP only for the foes that fell', () => {
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups, rng: rngOf([10, 10, 10, 10, 10, 10]) }));
    s = apply(s, hurtEvent({ state: s, targets: [{ member: `${goblins.id}#1`, name: 'Goblin', max: 11 }, { member: `${bandit.id}#1`, name: 'Bandit', max: 11 }], amount: 20 }));
    const doc = { baseline: emptySceneState(), events: [], cursor: 0 };
    const sum = combatSummary({ doc, state: s, groups: groups.map((g) => ({ ...g, max: g.kind === 'monster' ? 11 : 9, xp: 50 })) });
    expect(sum.fallen.map((f) => [f.name, f.xp])).toEqual([['Goblin 1', 50], ['Bandit', 0]]);
  });
});

describe('influence', () => {
  const [mira] = sceneGroups({ participants: [{ kind: 'npc', ref: 'x', wants: 'Quiet streets' }] }, { party: [] }, npcs);

  it('carries what the creature wants into the group, and the default DC and mode of the XPHB', () => {
    expect(mira.talk).toEqual({ wants: 'Quiet streets' });
    expect(influenceDc({ int: 11 })).toBe(15);
    expect(influenceDc({ int: 18 })).toBe(18);
    expect(influenceDc(null)).toBe(15);
    expect([influenceMode('friendly'), influenceMode('indifferent'), influenceMode('hostile')]).toEqual(['advantage', null, 'disadvantage']);
  });

  it('records the attempt and reads back the ways that failed, until one of them succeeds', () => {
    const fail = influenceEvent({ group: mira, player: 'Aria', skill: 'Intimidation', dc: 15, total: 9, success: false });
    expect(fail.label).toBe('Aria: Influence Mira');
    expect(fail.payload.lines).toEqual(['Intimidation 9 vs DC 15', 'Failed: wait 24 hours before trying this way again']);
    let { doc } = recordEvent(createSceneDoc('s'), fail);
    ({ doc } = recordEvent(doc, influenceEvent({ group: mira, player: 'Bram', skill: 'Persuasion', dc: 15, success: false })));
    expect(influenceFailures(doc, mira)).toEqual(['Intimidation', 'Persuasion']);
    ({ doc } = recordEvent(doc, influenceEvent({ group: mira, player: 'Bram', skill: 'Persuasion', dc: 15, total: 18, success: true })));
    expect(influenceFailures(doc, mira)).toEqual(['Intimidation']);
    expect(influenceFailures(undoEvent(doc).doc, mira)).toEqual(['Intimidation', 'Persuasion']);
  });
});

describe('secrets', () => {
  const runes = { id: 'r', text: ['The runes on the altar', 'spell a name'].join(String.fromCharCode(10)), skill: 'Arcana', dc: 13 };
  const ledger = { id: 'l', text: 'The ledger is forged', skill: 'Investigation', dc: 15 };

  it('marks who passed, keeps every total on the card, and undoes', () => {
    const found = secretEvent({ secret: runes, outcome: 'found', by: ['Aria'], checks: [{ player: 'Aria', total: 14 }, { player: 'Bram', total: 9 }] });
    expect(found.label).toBe('Found: The runes on the altar');
    expect(found.payload.lines).toEqual(['Aria: Arcana 14 vs DC 13, found it', 'Bram: Arcana 9 vs DC 13, missed it']);
    let { doc } = recordEvent(createSceneDoc('s'), found);
    expect(secretFound(currentSceneState(doc), 'r')).toEqual({ by: ['Aria'] });
    expect(secretTally(currentSceneState(doc), [runes, ledger])).toEqual({ found: 1, total: 2 });
    ({ doc } = recordEvent(doc, secretEvent({ secret: runes, outcome: 'hidden' })));
    expect(secretFound(currentSceneState(doc), 'r')).toBeNull();
    expect(secretFound(currentSceneState(undoEvent(doc).doc), 'r')).toEqual({ by: ['Aria'] });
  });

  it('a miss records the card with no change, and a person tells the whole party', () => {
    const miss = secretEvent({ secret: ledger, outcome: 'missed', checks: [{ player: 'Bram', total: 11 }] });
    expect(miss.ops).toEqual([]);
    expect(miss.label).toBe('Missed: The ledger is forged');
    const told = secretEvent({ secret: ledger, outcome: 'found', fromName: 'Hesk' });
    expect(told.payload.lines).toEqual(['From Hesk', 'Found by the party']);
    expect(secretFound(applySceneEvent(emptySceneState(), told), 'l')).toEqual({ by: [] });
    expect(normalizeSceneDoc({ baseline: { secrets: { l: { by: [] } } } }, 's').baseline.secrets).toEqual({ l: { by: [] } });
  });

  it('cuts a long first line for the label', () => {
    expect(snippet('')).toBe('a secret');
    expect(snippet('x'.repeat(60))).toHaveLength(48);
  });
});

describe('hazards', () => {
  const darts = { id: 'd', kind: 'trap', name: 'Poisoned Darts', spot: { skill: 'Perception', dc: 15 }, disarm: null, save: { ability: 'Dexterity', dc: 13 }, damage: [{ formula: '1d6', type: 'poison' }] };

  it('spots by the totals, disarms with no check, and resets with undo', () => {
    const spot = hazardCheckEvent({ state: emptySceneState(), hazard: darts, what: 'spot', outcome: 'pass', by: ['Aria'], checks: [{ player: 'Aria', total: 16 }, { player: 'Bram', total: 4 }] });
    expect(spot.label).toBe('Spotted: Poisoned Darts');
    expect(spot.payload.lines).toEqual(['Aria: Perception 16 vs DC 15, spotted it', 'Bram: Perception 4 vs DC 15, missed it']);
    let { doc } = recordEvent(createSceneDoc('s'), spot);
    expect(hazardState(currentSceneState(doc), 'd')).toMatchObject({ spotted: ['Aria'], disarmed: false });
    ({ doc } = recordEvent(doc, hazardCheckEvent({ state: currentSceneState(doc), hazard: darts, what: 'disarm', outcome: 'pass' })));
    expect(hazardState(currentSceneState(doc), 'd')).toEqual({ spotted: ['Aria'], disarmed: true, triggered: 0 });
    expect(doc.events[1].payload.lines).toEqual(['Disarmed by the party']);
    ({ doc } = recordEvent(doc, hazardResetEvent({ hazard: darts })));
    expect(hazardState(currentSceneState(doc), 'd')).toBeNull();
    expect(hazardState(currentSceneState(undoEvent(doc).doc), 'd').disarmed).toBe(true);
  });

  it('a failure changes nothing; a trigger counts, tells the save and rides the damage card', () => {
    const miss = hazardCheckEvent({ state: emptySceneState(), hazard: { ...darts, disarm: { skill: "Thieves' Tools", dc: 15 } }, what: 'disarm', outcome: 'fail', checks: [{ player: 'Bram', total: 9 }] });
    expect(miss.ops).toEqual([]);
    expect(miss.label).toBe('Failed to disarm: Poisoned Darts');
    let s = emptySceneState();
    const roll = damageRollEvent({ label: 'Poisoned Darts', damage: darts.damage, rng: rngOf([4]) });
    const hit = hazardTriggerEvent({ state: s, hazard: darts, roll });
    expect(hit.kind).toBe('damageRoll');
    expect(hit.rolls.total).toBe(4);
    expect(hit.label).toBe('Triggered: Poisoned Darts');
    expect(hit.payload.lines).toEqual(['Each creature caught: DC 13 Dexterity save']);
    s = apply(s, hit);
    s = apply(s, hazardTriggerEvent({ state: s, hazard: darts }));
    expect(hazardState(s, 'd').triggered).toBe(2);
    const ice = hazardTriggerEvent({ state: s, hazard: { id: 'i', kind: 'hazard', name: 'Thin Ice', damage: [], save: null } });
    expect(ice.kind).toBe('hazard');
    expect(ice.label).toBe('Caught by: Thin Ice');
    expect(normalizeSceneDoc({ baseline: { hazards: { d: { disarmed: true } } } }, 's').baseline.hazards).toEqual({ d: { disarmed: true } });
  });
});

describe('light and time', () => {
  it('writes the time like a table would say it', () => {
    expect([0, 18, 150, 600, 4200, 28800].map(fmtClock)).toEqual(['0 min', '18 s', '2 min 30 s', '10 min', '1 h 10 min', '8 h']);
  });

  it('a timed scene effect out of combat runs on the clock and ends there', () => {
    const { doc } = recordEvent(createSceneDoc('s'), sceneEffectEvent({ name: 'Fog Cloud', on: true, rounds: 600, combat: null, clock: 0 }));
    expect(doc.events[0].payload.lines).toEqual(['Lasts 1 h']);
    const s = currentSceneState(doc);
    expect(clockEndOps(s, 600)).toMatchObject({ lines: [], after: 600 });
    const late = clockEndOps(s, 3600);
    expect(late.lines).toEqual(['Scene: Fog Cloud ended']);
    expect(sceneOf(late.ops.reduce(applySceneOp, s)).effects).toEqual([]);
  });

  it('the end of a combat moves the clock by its rounds and turns rounds left into time', () => {
    let s = { ...emptySceneState(), combat: { on: true, round: 3, turn: null } };
    s = apply(s, sceneEffectEvent({ name: 'Web', on: true, rounds: 10, combat: { on: true, round: 2 } }));
    s = apply(s, endCombatEvent({ state: s }));
    expect(sceneClock(s)).toBe(18);
    expect(sceneOf(s).effects[0]).toMatchObject({ label: 'Web', endsAt: 18 + 9 * 6 });
    expect(sceneOf(s).effects[0].rounds).toBeUndefined();
  });

  it('switches the light by the Dim Light and Darkness conditions', () => {
    let s = emptySceneState();
    expect(sceneLight(s)).toBe('bright');
    s = apply(s, lightEvent({ state: s, light: 'dark' }));
    expect(sceneLight(s)).toBe('dark');
    const dim = lightEvent({ state: s, light: 'dim', note: 'Lightly Obscured' });
    expect(dim.ops.map((o) => [o.name, o.on])).toEqual([['Dim Light', true], ['Darkness', false]]);
    s = apply(s, dim);
    expect(sceneLight(s)).toBe('dim');
    s = apply(s, lightEvent({ state: s, light: 'bright' }));
    expect(sceneOf(s).conditions).toEqual({});
  });
});

describe('hit points', () => {
  it('temporary hit points take the damage first, then the hit points', () => {
    let s = emptySceneState();
    s = apply(s, healEvent({ state: s, member: 'o', name: 'Ogre', max: 59, kind: 'temp', amount: 5 }));
    s = apply(s, hurtEvent({ state: s, targets: [{ member: 'o', name: 'Ogre', max: 59 }], amount: 12 }));
    expect(memberView(s, 'o', 59)).toMatchObject({ current: 52, temp: 0 });
  });

  it('applies the defenses of each target and stops at 0', () => {
    let s = emptySceneState();
    const event = hurtEvent({
      state: s,
      targets: [
        { member: 'a', name: 'Fire elemental', max: 10, defenses: { immune: ['fire'] } },
        { member: 'b', name: 'Ogre', max: 10, defenses: {} },
      ],
      amount: 14,
      type: 'fire',
    });
    s = apply(s, event);
    expect(memberView(s, 'a', 10).current).toBe(10);
    expect(memberView(s, 'b', 10)).toMatchObject({ current: 0, down: true });
    expect(event.payload.lines[0]).toContain('immune');
  });

  it('heals up to the maximum and saves for half', () => {
    let s = emptySceneState();
    s = apply(s, hurtEvent({ state: s, targets: [{ member: 'o', name: 'Ogre', max: 20 }], amount: 9, save: 'saved' }));
    expect(memberView(s, 'o', 20).current).toBe(16);
    const heal = healEvent({ state: s, member: 'o', name: 'Ogre', max: 20, kind: 'heal', amount: 10 });
    expect(heal.payload).toMatchObject({ healed: 4, from: 16, to: 20 });
  });
});

describe('defensesOf', () => {
  it('reads plain and conditional defenses as lists of types', () => {
    const d = defensesOf({ defenses: { resist: ['cold', { resist: ['bludgeoning', 'piercing'], note: 'from nonmagical attacks' }], immune: ['Fire'], vulnerable: [] } });
    expect(d).toEqual({ resist: ['cold', 'bludgeoning', 'piercing'], immune: ['fire'], vulnerable: [] });
  });
});

describe('conditions on rolls', () => {
  it('an attack while poisoned rolls two d20 and keeps the lower', () => {
    const e = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], rng: rngOf([15, 4]) });
    expect(e.kind).toBe('attack');
    expect(e.rolls).toMatchObject({ mode: 'disadvantage', natural: 4, total: 10 });
    expect(e.payload.effects).toEqual(['Poisoned']);
  });

  it('takes the roll dialog: advantage cancels the condition, the free bonus adds, the unticked condition does not count', () => {
    const effects = memberRollEffects(['Poisoned'], { kind: 'attack' });
    expect(effects).toEqual([expect.objectContaining({ id: 'cond:poisoned:attack', dis: 1, defaultOn: true })]);
    const both = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], options: { mode: 'advantage', bonus: '2', applied: applyEffects(effects) }, rng: rngOf([15, 4]) });
    expect(both.rolls).toMatchObject({ mode: 'normal', natural: 15, total: 23 });
    const off = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], options: { mode: 'advantage', applied: applyEffects(effects, []) }, rng: rngOf([4, 15]) });
    expect(off.rolls).toMatchObject({ mode: 'advantage', natural: 15, total: 21 });
    expect(off.payload.effects).toEqual([]);
  });

  it('keeps dice rolled at the table, so the roll does not animate', () => {
    const e = testEvent({ label: 'Ogre: Strength save', bonus: 4, kind: 'save', ability: 'str', options: { manual: [17] } });
    expect(e.rolls).toMatchObject({ natural: 17, total: 21, physical: true });
  });

  it('rolls damage with the free bonus and the critical from the dialog', () => {
    const e = damageRollEvent({ label: 'Ogre: Greatclub damage', damage: [{ formula: '2d8+4', type: 'bludgeoning' }], critical: true, options: { bonus: '1' }, rng: rngOf([1, 2, 3, 4]) });
    expect(e.rolls.total).toBe(1 + 2 + 3 + 4 + 4 + 1);
    expect(e.payload.critical).toBe(true);
  });
});

describe('effects with mechanics and exhaustion', () => {
  const bless = { id: 'b1', label: 'Bless', effects: [{ targets: ['attack', 'save'], formula: '1d4' }] };
  const shield = { id: 's1', label: 'Shield of Faith', ac: 2 };
  const stoneskin = { id: 'k1', label: 'Stoneskin', resist: ['bludgeoning', 'piercing', 'slashing'] };
  const stats = { ac: { value: 11 }, speed: { walk: 40, fly: { number: 30 } }, defenses: { resist: [], immune: [], vulnerable: [], conditionImmune: [] } };
  const M = 'm:Ogre|XMM#1';

  it('keeps the modifier of an effect and drops it with the effect', () => {
    let s = apply(emptySceneState(), markEvent({ member: M, name: 'Ogre', what: 'effect', mark: 'Bless', on: true, modifier: bless }));
    expect(memberView(s, M, 59).modifiers).toEqual([expect.objectContaining({ label: 'Bless' })]);
    s = apply(s, markEvent({ member: M, name: 'Ogre', what: 'effect', mark: 'Bless', on: false }));
    expect(memberView(s, M, 59).modifiers).toEqual([]);
    expect(memberView(s, M, 59).effects).toEqual([]);
  });

  it('adds Bless and the exhaustion penalty to a roll without the dialog', () => {
    const e = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Exhaustion'], exhaustion: 2, modifiers: [bless], rng: rngOf([10, 3]) });
    expect(e.rolls.total).toBe(10 + 6 + 3 - 4);
    expect(e.payload.effects).toEqual(['Exhaustion 2', 'Bless']);
  });

  it('sets the exhaustion level, keeps the name in the conditions and clears both at 0', () => {
    let s = apply(emptySceneState(), exhaustionEvent({ state: emptySceneState(), member: M, name: 'Ogre', level: 3 }));
    expect(memberView(s, M, 59)).toMatchObject({ exhaustion: 3, conditions: ['Exhaustion'] });
    s = apply(s, exhaustionEvent({ state: s, member: M, name: 'Ogre', level: 0 }));
    expect(memberView(s, M, 59)).toMatchObject({ exhaustion: 0, conditions: [] });
  });

  it('gives the effective AC, speeds and defenses of a member', () => {
    const eff = memberEffective(stats, { conditions: ['Exhaustion'], exhaustion: 1, modifiers: [shield, stoneskin] });
    expect(eff.ac).toBe(13);
    expect(eff.speeds.walk.feet).toBe(35);
    expect(eff.speeds.fly.feet).toBe(25);
    expect(eff.defenses.resist).toEqual(expect.arrayContaining(['slashing']));
    expect(memberEffective(stats, { conditions: ['Grappled'] }).speeds.walk.feet).toBe(0);
  });

  it('halves the damage when an effect gives resistance', () => {
    const s = apply(emptySceneState(), markEvent({ member: M, name: 'Ogre', what: 'effect', mark: 'Stoneskin', on: true, modifier: stoneskin }));
    const e = hurtEvent({ state: s, targets: [{ member: M, name: 'Ogre', max: 59, defenses: {} }], amount: 10, type: 'slashing' });
    expect(e.ops[0].damage).toBe(5);
  });

  it('a forma dá os PV temporários dela e acaba com eles, sem levar os PV de verdade', () => {
    const wolf = { label: 'Polymorph: Wolf', form: { name: 'Wolf', source: 'XMM', temp: 11 } };
    const mark = (on) => markEvent({ member: M, name: 'Ogre', what: 'effect', mark: wolf.label, on, modifier: wolf });
    const on = apply(emptySceneState(), mark(true));
    expect(memberView(on, M, 59)).toMatchObject({ current: 59, temp: 11 });
    const hurt = (amount) => hurtEvent({ state: on, targets: [{ member: M, name: 'Ogre', max: 59, defenses: {} }], amount, type: 'slashing' });
    expect(memberView(apply(on, hurt(4)), M, 59)).toMatchObject({ current: 59, temp: 7, effects: ['Polymorph: Wolf'] });
    const over = apply(on, hurt(13));
    expect(memberView(over, M, 59)).toMatchObject({ current: 57, temp: 0, effects: [] });
    expect(hurt(13).payload.lines[0]).toContain('Polymorph: Wolf ends');
    expect(memberView(apply(on, mark(false)), M, 59)).toMatchObject({ temp: 0, effects: [] });
  });

  it('ends an effect measured in rounds at the start of the round it runs out', () => {
    const groups = [{ id: 'm:Ogre|XMM', kind: 'monster', name: 'Ogre', members: [M] }];
    let s = { ...emptySceneState(), initiative: { 'm:Ogre|XMM': 10 }, combat: { on: true, round: 1, turn: 'm:Ogre|XMM' } };
    s = apply(s, markEvent({ member: M, name: 'Ogre', what: 'effect', mark: 'Bless', on: true, modifier: { ...bless, rounds: 1, startRound: 1 } }));
    const e = nextTurnEvent({ state: s, groups, statsOf: () => null, maxOf: () => 59 });
    expect(e.payload.lines).toContain('Ogre: Bless ended');
    expect(memberView(apply(s, e), M, 59).effects).toEqual([]);
  });
});

describe('a member apart from its group (M10)', () => {
  const G = 'm:Ogre|XMM';
  const groups = [
    { id: G, kind: 'monster', name: 'Ogre', members: [`${G}#1`, `${G}#2`] },
    { id: 'p:aria', kind: 'player', name: 'Aria', members: [] },
  ];
  const start = { ...emptySceneState(), initiative: { [G]: 12, 'p:aria': 15 }, combat: { on: true, round: 1, turn: 'p:aria' } };

  it('rolls the member its own initiative and makes it a unit of its own', () => {
    const e = splitEvent({ group: groups[0], member: `${G}#2`, bonus: -1, rng: rngOf([20]) });
    expect(e.ops).toEqual([{ op: 'initiative', group: `${G}#2`, value: 19 }]);
    const s = apply(start, e);
    const order = initiativeOrder(s, groups);
    expect(order.map((u) => [u.id, u.name, u.members])).toEqual([
      [`${G}#2`, 'Ogre 2', [`${G}#2`]],
      ['p:aria', 'Aria', []],
      [G, 'Ogre 1', [`${G}#1`]],
    ]);
  });

  it('gives the turn to the member alone, and its start of turn names it', () => {
    const s = apply(start, splitEvent({ group: groups[0], member: `${G}#2`, bonus: -1, rng: rngOf([20]) }));
    const e = nextTurnEvent({ state: { ...s, combat: { ...s.combat, turn: 'p:aria' } }, groups, statsOf: () => null, maxOf: () => 59 });
    expect(e.payload.turn).toBe(G);
    const back = nextTurnEvent({ state: apply(s, e), groups, statsOf: () => null, maxOf: () => 59 });
    expect(back.payload.turn).toBe(`${G}#2`);
    expect(back.payload.lines).toContain('Round 2');
  });

  it('rejoins the group, and the turn goes back to the group when it was the member', () => {
    let s = apply(start, splitEvent({ group: groups[0], member: `${G}#2`, bonus: -1, rng: rngOf([20]) }));
    s = { ...s, combat: { ...s.combat, turn: `${G}#2` } };
    s = apply(s, rejoinEvent({ state: s, group: groups[0], member: `${G}#2` }));
    expect(s.combat.turn).toBe(G);
    expect(initiativeOrder(s, groups).map((u) => u.id)).toEqual(['p:aria', G]);
  });
});

describe('marks and uses', () => {
  it('puts and takes conditions and effects', () => {
    let s = emptySceneState();
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: true }));
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'effect', mark: 'Bane', on: true }));
    expect(memberView(s, 'o', 10)).toMatchObject({ conditions: ['Prone'], effects: ['Bane'] });
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: false }));
    expect(memberView(s, 'o', 10).conditions).toEqual([]);
  });

  it('spends a recharge and gets it back on the number', () => {
    const action = { name: 'Fire Breath', recharge: 5, damage: [] };
    let s = emptySceneState();
    s = apply(s, spendEvent({ member: 'd', name: 'Dragon', action, section: 'actions', index: 2 }));
    expect(memberView(s, 'd', 10).spent).toEqual({ 'recharge:actions:2': 1 });
    s = apply(s, rechargeEvent({ member: 'd', name: 'Dragon', action, key: 'recharge:actions:2', rng: rngOf([4]) }));
    expect(memberView(s, 'd', 10).spent).toEqual({ 'recharge:actions:2': 1 });
    s = apply(s, rechargeEvent({ member: 'd', name: 'Dragon', action, key: 'recharge:actions:2', rng: rngOf([5]) }));
    expect(memberView(s, 'd', 10).spent).toEqual({});
  });
});

describe('combat', () => {
  const groups = sceneGroups(scene, adventure, npcs);
  const bonus = { 'm:Ogre|XMM': -1, 'n:x': 1 };

  it('rolls one initiative per group, takes the players numbers, and starts with the highest', () => {
    let s = emptySceneState();
    const e = startCombatEvent({ state: s, groups, bonus, players: { 'p:a': 17, 'p:b': null }, rng: rngOf([9, 12, 10]) });
    s = apply(s, e);
    expect(s.initiative).toEqual({ 'p:a': 17, 'p:b': 9, 'm:Ogre|XMM': 11, 'n:x': 11 });
    expect(initiativeOrder(s, groups, bonus).map((g) => g.id)).toEqual(['p:a', 'n:x', 'm:Ogre|XMM', 'p:b']);
    expect(s.combat).toEqual({ on: true, round: 1, turn: 'p:a', member: null });
  });

  it('the start of a monster turn rolls its recharges and gives back its legendary actions', () => {
    const stats = { actions: [{ name: 'Fire Breath', recharge: 5 }], legendaryActions: 3 };
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups, bonus, players: { 'p:a': 20, 'p:b': 2 }, rng: rngOf([15, 1]) }));
    s = apply(s, spendEvent({ member: 'm:Ogre|XMM#1', name: 'Ogre 1', action: stats.actions[0], section: 'actions', index: 0 }));
    s = apply(s, { ops: [{ op: 'spend', member: 'm:Ogre|XMM#1', key: 'legendary', amount: 2 }] });
    const turn = nextTurnEvent({ state: s, groups, bonus, statsOf: () => stats, maxOf: () => 59, rng: rngOf([6]) });
    expect(turn.label).toBe("Ogre 1's turn");
    s = apply(s, turn);
    expect(s.combat.turn).toBe('m:Ogre|XMM');
    expect(memberView(s, 'm:Ogre|XMM#1', 59).spent).toEqual({});
    expect(turn.payload.lines).toContain('Ogre 1: Fire Breath recharged (6)');
  });

  it('wraps to a new round and ends combat forgetting the initiative', () => {
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups: groups.slice(0, 2), players: { 'p:a': 10, 'p:b': 5 } }));
    s = apply(s, nextTurnEvent({ state: s, groups: groups.slice(0, 2), statsOf: () => null, maxOf: () => 0 }));
    s = apply(s, nextTurnEvent({ state: s, groups: groups.slice(0, 2), statsOf: () => null, maxOf: () => 0 }));
    expect(s.combat).toEqual({ on: true, round: 2, turn: 'p:a', member: null });
    s = apply(s, endCombatEvent({ state: s }));
    expect(s.initiative).toEqual({});
    expect(s.combat.on).toBe(false);
  });
});

describe('player notes', () => {
  it('logs what a player did and, with apply, takes the hit points of the monster', () => {
    let s = emptySceneState();
    const e = playerNoteEvent({
      state: s, player: 'Aria', what: 'Attack', text: 'Longsword', amount: 8, type: 'slashing', apply: true,
      targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 59 }, { name: 'Bram' }],
    });
    s = apply(s, e);
    expect(memberView(s, 'm:Ogre|XMM#1', 59).current).toBe(51);
    expect(e.payload.lines).toEqual(['Longsword', 'Targets: Ogre 1, Bram', '8 slashing damage', 'Ogre 1: 8 damage, 59 to 51 HP']);
  });
});

describe('the turn of a player', () => {
  const ogre1 = { member: 'o1', name: 'Ogre 1', max: 59, defenses: { resist: ['thunder'] } };
  const ogre2 = { member: 'o2', name: 'Ogre 2', max: 59, defenses: {} };

  it('an attack hits or misses each target; each damage line meets the defenses on its own', () => {
    let s = emptySceneState();
    const e = playerResultEvent({
      state: s, player: 'Bram', what: 'Booming Blade', mode: 'attack', targets: [ogre1, ogre2],
      damage: [{ amount: 12, type: 'slashing' }, { amount: 5, type: 'thunder' }],
      outcomes: { o1: { hit: 'hit' }, o2: { hit: 'miss' } },
      effects: [{ kind: 'effect', name: 'Booming Blade', modifier: { label: 'Booming Blade', notes: ['If it moves: 2d8 thunder'] } }],
    });
    s = apply(s, e);
    expect(memberView(s, 'o1', 59).current).toBe(45);
    expect(memberView(s, 'o2', 59).current).toBe(59);
    expect(memberView(s, 'o1', 59).effects).toEqual(['Booming Blade']);
    expect(memberView(s, 'o2', 59).effects).toEqual([]);
    expect(e.label).toBe('Bram: Booming Blade');
    expect(e.payload.lines).toEqual([
      'Ogre 1: hit; 12 slashing + 2 thunder (resisted) = 14 damage, 59 to 45 HP; Booming Blade',
      'Ogre 2: miss',
    ]);
  });

  it('a save rolls for each target (cover on DEX), halves on a success and puts the effect only on a failure', () => {
    let s = emptySceneState();
    const targets = [{ ...ogre1, saveBonus: -1 }, { ...ogre2, saveBonus: -1, cover: 5 }];
    const outcomes = playerSaves({ state: s, targets, ability: 'dex', dc: 15, rng: rngOf([7, 11]) });
    expect(outcomes.o1.saved).toBe(false);
    expect(outcomes.o2).toMatchObject({ saved: true, total: 15 });
    const e = playerResultEvent({
      state: s, player: 'Aria', playerId: 'p:a', what: 'Fireball', mode: 'save', targets,
      damage: [{ amount: 28, type: 'fire' }], save: { ability: 'dex', dc: 15, onSave: 'half' }, outcomes,
      effects: [{ kind: 'condition', name: 'Prone' }],
    });
    s = apply(s, e);
    expect(memberView(s, 'o1', 59)).toMatchObject({ current: 31, conditions: ['Prone'] });
    expect(memberView(s, 'o2', 59)).toMatchObject({ current: 45, conditions: [] });
    let doc = createSceneDoc('s1');
    doc = recordEvent(doc, e).doc;
    expect(lastPlayerDc(doc, 'p:a')).toBe(15);
    expect(lastPlayerDc(doc, 'p:b')).toBe(null);
  });

  it('the label says the turn cost the DM picked', () => {
    const s = emptySceneState();
    const of = (economy, reaction = false) => playerResultEvent({ state: s, player: 'Aria', what: 'Fireball', mode: 'damage', economy, reaction }).label;
    expect(of('action')).toBe('Aria: Fireball');
    expect(of('bonus')).toBe('Aria (bonus action): Fireball');
    expect(of('free')).toBe('Aria (free action): Fireball');
    expect(of('reaction')).toBe('Aria (reaction): Fireball');
    expect(of(null, true)).toBe('Aria (reaction): Fireball');
    expect(playerResultEvent({ state: s, player: 'Aria', mode: 'damage', economy: 'bonus' }).payload.economy).toBe('bonus');
  });

  it('Legendary Resistance spends a use and counts as a success; an incapacitating condition ends concentration', () => {
    let s = emptySceneState();
    s = apply(s, { id: 'c', at: '', kind: 'note', label: '', ops: [{ op: 'concentration', member: 'o2', value: { name: 'Bless' } }], payload: {} });
    const e = playerResultEvent({
      state: s, player: 'Aria', what: 'Hold Monster', mode: 'save', targets: [ogre1, ogre2],
      save: { ability: 'wis', dc: 15, onSave: 'none' },
      outcomes: { o1: { saved: false, line: 'Ogre 1: WIS save 9 vs DC 15, failed', lrKey: 'day:traits:0' }, o2: { saved: false, line: 'Ogre 2: WIS save 4 vs DC 15, failed' } },
      effects: [{ kind: 'condition', name: 'Paralyzed' }],
    });
    s = apply(s, e);
    expect(memberView(s, 'o1', 59).conditions).toEqual([]);
    expect(memberView(s, 'o1', 59).spent['day:traits:0']).toBe(1);
    expect(memberView(s, 'o2', 59).conditions).toEqual(['Paralyzed']);
    expect(memberView(s, 'o2', 59).concentration).toBe(null);
    expect(e.payload.lines[1]).toContain('Legendary Resistance: saved');
  });
});

describe('the source of a player turn', () => {
  it('Hold Person: the player concentrates, the target gets the effect with its condition, and both end with the concentration', () => {
    let s = emptySceneState();
    const target = { member: 'o1', name: 'Ogre 1', max: 59, defenses: {} };
    const modifier = { label: 'Hold Person', conditions: ['Paralyzed'], concentrationOf: 'p:a', notes: ['WIS save DC 15 at the end of each of its turns ends it'] };
    s = apply(s, playerResultEvent({
      state: s, player: 'Aria', playerId: 'p:a', what: 'Hold Person', mode: 'save', targets: [target],
      save: { ability: 'wis', dc: 15, onSave: 'none' }, outcomes: { o1: { saved: false, line: 'Ogre 1: WIS save 4 vs DC 15, failed' } },
      effects: [{ kind: 'effect', name: 'Hold Person', modifier }], concentration: { name: 'Hold Person' },
    }));
    expect(memberOf(s, 'p:a').concentration).toEqual({ name: 'Hold Person' });
    expect(memberView(s, 'o1', 59)).toMatchObject({ conditions: ['Paralyzed'], effects: ['Hold Person'] });
    s = apply(s, concentrationEvent({ state: s, member: 'p:a', name: 'Aria' }));
    expect(memberOf(s, 'p:a').concentration).toBe(null);
    expect(memberView(s, 'o1', 59)).toMatchObject({ conditions: [], effects: [] });
  });
});

describe('off the turn: reactions, reminders and saves that repeat', () => {
  const ogres = { id: 'm:Ogre|XMM', kind: 'monster', name: 'Ogre', members: ['m:Ogre|XMM#1', 'm:Ogre|XMM#2'], max: 59 };
  const knight = { id: 'm:Knight|XMM', kind: 'monster', name: 'Knight', members: ['m:Knight|XMM#1'], max: 52 };
  const aria = { id: 'p:a', kind: 'player', name: 'Aria', members: [] };
  const stats = { 'm:Ogre|XMM': { legendaryActions: 0, reactions: [] }, 'm:Knight|XMM': { legendaryActions: 3, reactions: [{ name: 'Parry' }] } };
  const statsOf = (u) => stats[u.groupId ?? u.id];
  const maxOf = (u) => u.max ?? 0;
  const groups = [ogres, knight, aria];
  const combatAt = (turn) => ({ ...emptySceneState(), initiative: { 'm:Ogre|XMM': 15, 'm:Knight|XMM': 12, 'p:a': 5 }, combat: { on: true, round: 1, turn } });

  it('a reaction is spent by a reaction action and comes back at the start of the creature turn', () => {
    let s = combatAt('p:a');
    s = apply(s, spendEvent({ member: 'm:Knight|XMM#1', name: 'Knight', action: { name: 'Parry' }, section: 'reactions', index: 0, reaction: true }));
    expect(memberView(s, 'm:Knight|XMM#1', 52).spent.reaction).toBe(1);
    const order = initiativeOrder(s, groups);
    expect(offTurnReminders({ state: s, doc: null, order, statsOf, maxOf }).map((r) => r.key)).toEqual(['legendary:m:Knight|XMM']);
    for (let i = 0; i < 3; i += 1) s = apply(s, nextTurnEvent({ state: s, groups, statsOf, maxOf }));
    expect(s.combat.turn).toBe('m:Knight|XMM');
    expect(memberView(s, 'm:Knight|XMM#1', 52).spent.reaction).toBeUndefined();
  });

  it('a save that repeats is reminded when the turn of the target ends, and the success ends the effect and its conditions', () => {
    let s = combatAt('m:Ogre|XMM');
    const modifier = { label: 'Hold Person', conditions: ['Paralyzed'], repeat: { ability: 'wis', dc: 15 } };
    s = apply(s, { ops: [{ op: 'effect', member: 'm:Ogre|XMM#1', name: 'Hold Person', on: true, modifier }, { op: 'condition', member: 'm:Ogre|XMM#1', name: 'Paralyzed', on: true }] });
    let doc = createSceneDoc('s1');
    const turn = nextTurnEvent({ state: s, groups, statsOf, maxOf });
    doc = recordEvent(doc, turn).doc;
    s = apply(s, turn);
    const order = initiativeOrder(s, groups);
    const due = offTurnReminders({ state: s, doc, order, statsOf, maxOf }).find((r) => r.kind === 'repeat');
    expect(due).toMatchObject({ member: 'm:Ogre|XMM#1', effect: 'Hold Person', label: 'Ogre 1 · Hold Person save (Wisdom 15)' });
    const save = repeatSaveEvent({ state: s, member: 'm:Ogre|XMM#1', name: 'Ogre 1', label: 'Hold Person', bonus: 0, rng: rngOf([18]) });
    doc = recordEvent(doc, save).doc;
    s = apply(s, save);
    expect(memberView(s, 'm:Ogre|XMM#1', 59)).toMatchObject({ conditions: [], effects: [] });
    expect(offTurnReminders({ state: s, doc, order, statsOf, maxOf }).some((r) => r.kind === 'repeat')).toBe(false);
  });

  it('a failed save with a stage puts the next condition (Sleep: Unconscious)', () => {
    let s = combatAt('m:Knight|XMM');
    const modifier = { label: 'Sleep', conditions: ['Incapacitated'], repeat: { ability: 'wis', dc: 15 }, stage: 'Unconscious' };
    s = apply(s, { ops: [{ op: 'effect', member: 'm:Ogre|XMM#2', name: 'Sleep', on: true, modifier }, { op: 'condition', member: 'm:Ogre|XMM#2', name: 'Incapacitated', on: true }] });
    s = apply(s, repeatSaveEvent({ state: s, member: 'm:Ogre|XMM#2', name: 'Ogre 2', label: 'Sleep', bonus: 0, rng: rngOf([3]) }));
    expect(memberView(s, 'm:Ogre|XMM#2', 59).conditions).toEqual(['Incapacitated', 'Unconscious']);
  });

  it('a pending concentration save stays in the reminders until it is rolled', () => {
    let s = combatAt('p:a');
    s = apply(s, { ops: [{ op: 'concentration', member: 'm:Knight|XMM#1', value: { name: 'Bless' } }] });
    let doc = createSceneDoc('s1');
    const hit = hurtEvent({ state: s, targets: [{ member: 'm:Knight|XMM#1', name: 'Knight', max: 52 }], amount: 12 });
    doc = recordEvent(doc, { id: 'cast', at: '', kind: 'cast', label: 'Knight casts Bless', payload: { concentration: true }, ops: [] }).doc;
    doc = recordEvent(doc, hit).doc;
    s = apply(s, hit);
    const order = initiativeOrder(s, groups);
    expect(offTurnReminders({ state: s, doc, order, statsOf, maxOf }).find((r) => r.kind === 'concentration')).toMatchObject({ member: 'm:Knight|XMM#1', dc: 10 });
    expect(pendingConcentrationChecks(doc, s)).toHaveLength(1);
  });
});

describe('the document', () => {
  it('records, undoes and normalizes', () => {
    let doc = createSceneDoc('s1');
    doc = recordEvent(doc, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: true })).doc;
    expect(memberView(currentSceneState(doc), 'o', 1).conditions).toEqual(['Prone']);
    doc = undoEvent(doc).doc;
    expect(memberView(currentSceneState(doc), 'o', 1).conditions).toEqual([]);
    const back = normalizeSceneDoc({ events: doc.events, cursor: 99 }, 's1');
    expect(back.cursor).toBe(1);
    expect(normalizeSceneDoc(null, 's2')).toEqual(createSceneDoc('s2'));
  });
});

describe('the conditions and effects of the scene itself', () => {
  it('adds and removes a scene condition by its name, and an old document reads empty', () => {
    expect(sceneOf({ members: {} })).toEqual({ conditions: {}, effects: [] });
    let st = apply(emptySceneState(), sceneConditionEvent({ name: 'Darkness', source: 'XPHB', on: true }));
    st = apply(st, sceneConditionEvent({ name: 'Strong Wind', source: 'XDMG', on: true }));
    expect(sceneOf(st).conditions).toEqual({ darkness: { name: 'Darkness', source: 'XPHB', at: 0 }, 'strong wind': { name: 'Strong Wind', source: 'XDMG', at: 0 } });
    st = apply(st, sceneConditionEvent({ name: 'Darkness', on: false }));
    expect(Object.keys(sceneOf(st).conditions)).toEqual(['strong wind']);
    expect(normalizeSceneDoc({ baseline: { members: {} }, events: [] }, 's').baseline.scene).toEqual({ conditions: {}, effects: [] });
  });

  it('times a scene effect in combat and ends it at the start of its last round', () => {
    const groups = sceneGroups(scene, adventure, npcs);
    let st = apply(emptySceneState(), { ops: [{ op: 'initiative', group: 'p:a', value: 15 }, { op: 'combat', on: true, round: 1, turn: 'p:a' }] });
    st = apply(st, sceneEffectEvent({ name: 'Fog Cloud', on: true, rounds: 1, combat: st.combat }));
    st = apply(st, sceneEffectEvent({ name: 'Thick smoke', on: true }));
    expect(sceneOf(st).effects).toEqual([{ label: 'Fog Cloud', rounds: 1, startRound: 1 }, { label: 'Thick smoke' }]);
    const next = nextTurnEvent({ state: st, groups, statsOf: () => null, maxOf: () => 0 });
    expect(next.payload.lines).toContain('Scene: Fog Cloud ended');
    expect(sceneOf(apply(st, next)).effects.map((e) => e.label)).toEqual(['Thick smoke']);
  });
});

describe('a player note with an effect', () => {
  it('puts the effect on the creature targets only, and the damage asks for the concentration save', () => {
    const bane = { label: 'Bane', effects: [{ formula: '-1d4', targets: ['attack', 'save'] }] };
    let s = apply(emptySceneState(), { ops: [{ op: 'concentration', member: 'm:Ogre|XMM#1', value: { name: 'Shield of Faith' } }] });
    const e = playerNoteEvent({
      state: s,
      player: 'Aria',
      what: 'Spell',
      text: 'Bane',
      targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 68 }, { member: 'm:Ogre|XMM#2', name: 'Ogre 2', max: 68 }, { key: 'p:b', name: 'Bram' }],
      amount: 4,
      apply: true,
      effect: bane,
    });
    s = apply(s, e);
    expect(memberView(s, 'm:Ogre|XMM#1', 68).effects).toEqual(['Bane']);
    expect(memberView(s, 'm:Ogre|XMM#2', 68).modifiers[0]).toMatchObject({ label: 'Bane' });
    expect(e.payload.lines).toContain('Bane on Ogre 1, Ogre 2');
    expect(e.payload.concentration).toEqual([{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', spell: 'Shield of Faith', dc: 10 }]);
  });
});

describe('the concentration of a monster', () => {
  const caster = 'm:Ogre|XMM#1';
  const ally = 'm:Ogre|XMM#2';
  const bless = { label: 'Bless', concentrationOf: caster, effects: [] };
  const start = () => {
    let s = apply(emptySceneState(), concentrationEvent({ state: emptySceneState(), member: caster, name: 'Ogre 1', spell: 'Bless' }));
    s = apply(s, markEvent({ state: s, member: ally, name: 'Ogre 2', what: 'effect', mark: 'Bless', on: true, modifier: bless }));
    return s;
  };

  it('starts, finds who concentrates on a spell, and a new one ends the old with its effects', () => {
    const s = start();
    expect(memberView(s, caster, 68).concentration).toEqual({ name: 'Bless' });
    expect(concentratingOn(s, 'bless')).toEqual([caster]);
    const e = concentrationEvent({ state: s, member: caster, name: 'Ogre 1', spell: 'Hold Person' });
    const after = apply(s, e);
    expect(memberView(after, caster, 68).concentration).toEqual({ name: 'Hold Person' });
    expect(memberView(after, ally, 68).effects).toEqual([]);
    expect(e.payload.lines).toEqual(['Bless ends', '1 effect ended with it']);
  });

  it('damage asks for the save with the DC, and 0 hit points end it at once', () => {
    const s = start();
    const hit = hurtEvent({ state: s, targets: [{ member: caster, name: 'Ogre 1', max: 68 }], amount: 30 });
    expect(hit.payload.concentration).toEqual([{ member: caster, name: 'Ogre 1', spell: 'Bless', dc: 15 }]);
    const down = hurtEvent({ state: s, targets: [{ member: caster, name: 'Ogre 1', max: 68 }], amount: 80 });
    const after = apply(s, down);
    expect(down.payload.concentration).toBeUndefined();
    expect(memberView(after, caster, 68).concentration).toBeNull();
    expect(memberView(after, ally, 68).effects).toEqual([]);
  });

  it('the CON save keeps it on the DC, and a failure ends it with the effects', () => {
    const s = start();
    const kept = concentrationSaveEvent({ state: s, member: caster, name: 'Ogre 1', dc: 10, bonus: 3, rng: rngOf([7]) });
    expect(kept.payload).toMatchObject({ dc: 10, kept: true, name: 'Bless' });
    expect(kept.ops).toEqual([]);
    const lost = concentrationSaveEvent({ state: s, member: caster, name: 'Ogre 1', dc: 10, bonus: 3, rng: rngOf([6]) });
    expect(lost.payload.kept).toBe(false);
    const after = apply(s, lost);
    expect(memberView(after, caster, 68).concentration).toBeNull();
    expect(memberView(after, ally, 68).effects).toEqual([]);
  });

  it('a condition that incapacitates ends it, and the undo brings it back', () => {
    const s = start();
    expect(incapacitates('Stunned')).toBe(true);
    expect(incapacitates('Poisoned')).toBe(false);
    const e = markEvent({ state: s, member: caster, name: 'Ogre 1', what: 'condition', mark: 'Stunned', on: true });
    expect(e.payload.lines).toContain('Concentration on Bless ends');
    let doc = createSceneDoc('s1');
    doc = { ...doc, baseline: s };
    doc = recordEvent(doc, e).doc;
    expect(memberView(currentSceneState(doc), caster, 68).concentration).toBeNull();
    doc = undoEvent(doc).doc;
    expect(memberView(currentSceneState(doc), caster, 68).concentration).toEqual({ name: 'Bless' });
    expect(memberView(currentSceneState(doc), ally, 68).effects).toEqual(['Bless']);
    const poisoned = markEvent({ state: s, member: caster, name: 'Ogre 1', what: 'condition', mark: 'Poisoned', on: true });
    expect(poisoned.ops).toHaveLength(1);
  });
});

describe('a player note with a saving throw for each creature', () => {
  it('rolls each save with the conditions and applies half, full or nothing', () => {
    let s = apply(emptySceneState(), { ops: [{ op: 'condition', member: 'm:Ogre|XMM#2', name: 'Paralyzed', on: true }] });
    const targets = [
      { member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 68, saveBonus: 2 },
      { member: 'm:Ogre|XMM#2', name: 'Ogre 2', max: 68, saveBonus: 2 },
      { key: 'p:b', name: 'Bram' },
    ];
    const e = playerNoteEvent({
      state: s, player: 'Aria', what: 'Spell', text: 'Fireball', targets, amount: 28, type: 'fire', apply: true,
      save: { ability: 'dex', dc: 15, onSave: 'half' }, rng: rngOf([14]),
    });
    s = apply(s, e);
    expect(memberView(s, 'm:Ogre|XMM#1', 68).current).toBe(54);
    expect(memberView(s, 'm:Ogre|XMM#2', 68).current).toBe(40);
    expect(e.payload.lines).toEqual([
      'Fireball',
      'Targets: Ogre 1, Ogre 2, Bram',
      '28 fire damage, DC 15 Dexterity save for half',
      'Ogre 1: Dexterity save 16 vs DC 15, saved',
      'Ogre 1: 14 damage, 68 to 54 HP',
      'Ogre 2: Dexterity save fails automatically (Paralyzed)',
      'Ogre 2: 28 damage, 68 to 40 HP',
    ]);
    const none = playerNoteEvent({
      state: emptySceneState(), player: 'Aria', what: 'Spell', targets: targets.slice(0, 1), amount: 10, apply: true,
      save: { ability: 'con', dc: 12, onSave: 'none' }, rng: rngOf([19]),
    });
    expect(apply(emptySceneState(), none).members['m:Ogre|XMM#1']?.damage ?? 0).toBe(0);
  });
});

describe('reinforcements, a new phase and an NPC between scenes', () => {
  const groups = sceneGroups(scene, adventure, npcs);
  const ogres = groups[2];
  const mira = groups[3];
  const unitOf = (st, id) => initiativeOrder(st, groups).find((u) => u.id === id);

  it('leaves the waiting groups out of the start, and one joins later with a roll', () => {
    let s = apply(emptySceneState(), startCombatEvent({ state: emptySceneState(), groups, players: { 'p:a': 15, 'p:b': 12 }, waiting: [ogres.id], rng: rngOf([10]) }));
    expect(s.initiative[ogres.id]).toBeUndefined();
    const join = joinCombatEvent({ state: s, group: ogres, bonus: -1, rng: rngOf([18]) });
    expect(join.label).toBe('Ogre joins the combat');
    s = apply(s, join);
    expect(s.initiative[ogres.id]).toBe(17);
    expect(initiativeOrder(s, groups).map((u) => u.id)).toEqual([ogres.id, 'p:a', 'p:b', mira.id]);
  });

  it('takes the initiative and the place of another unit, the turn included, and a unit leaves', () => {
    let s = apply(emptySceneState(), startCombatEvent({ state: emptySceneState(), groups, players: { 'p:a': 15, 'p:b': 12 }, waiting: [ogres.id], rng: rngOf([10]) }));
    s = apply(s, { ops: [{ op: 'combat', turn: mira.id }] });
    s = apply(s, joinCombatEvent({ state: s, group: ogres, sameAs: unitOf(s, mira.id), replaces: true }));
    expect(s.initiative[ogres.id]).toBe(10);
    expect(s.initiative[mira.id]).toBeUndefined();
    expect(s.combat.turn).toBe(ogres.id);
    const leave = leaveCombatEvent({ state: s, unit: unitOf(s, ogres.id), groups });
    s = apply(s, leave);
    expect(s.initiative[ogres.id]).toBeUndefined();
    expect(s.combat).toMatchObject({ turn: 'p:a', round: 2 });
  });

  it('carries the hit points and conditions of an NPC from another scene into a fresh one', () => {
    const there = apply(emptySceneState(), { ops: [{ op: 'hp', member: 'n:x#1', damage: 50 }, { op: 'condition', member: 'n:x#1', name: 'Prone', on: true }] });
    const before = memberOf(there, 'n:x#1');
    expect(isFresh(before)).toBe(false);
    expect(isFresh(memberOf(emptySceneState(), 'n:x#1'))).toBe(true);
    const e = carryOverEvent({ state: emptySceneState(), member: 'n:x#1', name: 'Mira', max: 65, from: { scene: 'The mine', state: before } });
    const s = apply(emptySceneState(), e);
    expect(memberView(s, 'n:x#1', 65)).toMatchObject({ current: 15, conditions: ['Prone'] });
    expect(e.label).toBe('Mira: as in The mine');
    expect(e.payload.lines).toEqual(['15/65 HP', 'Prone']);
  });
});

describe('the end of combat', () => {
  it('sums the rounds, who fell in this fight, the XP split by the players and the NPC hit points', () => {
    const groups = [
      { id: 'p:a', kind: 'player', name: 'Aria', members: [] },
      { id: 'p:b', kind: 'player', name: 'Bram', members: [] },
      { id: 'm:Ogre|XMM', kind: 'monster', name: 'Ogre', members: ['m:Ogre|XMM#1', 'm:Ogre|XMM#2', 'm:Ogre|XMM#3'], max: 59, xp: 450 },
      { id: 'n:x', kind: 'npc', name: 'Mira', members: ['n:x#1'], max: 11, xp: 25 },
      { id: 'm:Goblin|XMM', kind: 'monster', name: 'Goblin', members: ['m:Goblin|XMM#1'], max: 7, xp: 50 },
    ];
    const hurt = (st, member, max, amount) => hurtEvent({ state: st, targets: [{ member, name: member, max }], amount });
    let doc = createSceneDoc('s1');
    const rec = (e) => { doc = recordEvent(doc, e).doc; return currentSceneState(doc); };
    let s = rec(hurt(currentSceneState(doc), 'm:Ogre|XMM#3', 59, 60));
    s = rec(startCombatEvent({ state: s, groups: groups.slice(0, 4), bonus: { 'm:Ogre|XMM': 0, 'n:x': 0 }, players: { 'p:a': 20, 'p:b': 2 }, rng: rngOf([10, 10]) }));
    s = rec(hurt(s, 'm:Ogre|XMM#1', 59, 70));
    s = rec(hurt(s, 'm:Ogre|XMM#2', 59, 70));
    s = rec(hurt(s, 'n:x#1', 11, 4));
    s = rec(hurt(s, 'm:Goblin|XMM#1', 7, 9));
    s = rec(nextTurnEvent({ state: s, groups: groups.slice(0, 4), bonus: { 'm:Ogre|XMM': 0, 'n:x': 0 }, statsOf: () => null, maxOf: () => 0 }));
    const sum = combatSummary({ doc, state: s, groups });
    expect(sum.fallen.map((f) => f.name)).toEqual(['Ogre 1', 'Ogre 2']);
    expect(sum).toMatchObject({ xp: 900, players: 2, each: 450 });
    expect(sum.npcs).toEqual([{ member: 'n:x#1', name: 'Mira', current: 7, max: 11, down: false, conditions: [] }]);
    const end = endCombatEvent({ state: s, summary: sum });
    expect(end.payload.lines).toEqual(['After 1 round', 'Fell: Ogre 1, Ogre 2', 'XP: 900 (450 each for 2 players)', 'Mira: 7/11 HP']);
    expect(apply(s, end).combat.on).toBe(false);
  });
});

describe('os retratos e a última vez que a cena foi jogada', () => {
  const ref = { name: 'Ogre', source: 'XMM' };
  it('os grupos levam a imagem do mestre e a marca de escondido', () => {
    const scene = { participants: [{ kind: 'monster', ref, count: 1 }, { kind: 'npc', ref: 'n1' }] };
    const adventure = { party: [{ id: 'a', name: 'Aria', img: 'data:a' }], monsters: [{ ...ref, img: 'data:o', hideArt: true }] };
    const [aria, npc, ogre] = ['p:a', 'n:n1', 'm:Ogre|XMM'].map((id) => sceneGroups(scene, adventure, [{ id: 'n1', name: 'Mira', img: null }]).find((g) => g.id === id));
    expect(aria.img).toBe('data:a');
    expect(npc).toMatchObject({ img: null, hideArt: false });
    expect(ogre).toMatchObject({ img: 'data:o', hideArt: true });
    expect([aria, npc, ogre].map((g) => sideOf({}, g))).toEqual(['ally', null, 'foe']);
  });
  it('conta o que foi registrado, não o desfeito', () => {
    let doc = createSceneDoc('s');
    expect(playedOf(doc)).toBeNull();
    doc = recordEvent(doc, { ...lightEvent({ state: currentSceneState(doc), light: 'dark' }), at: '2026-12-20T20:00:00.000Z' }).doc;
    expect(playedOf(doc)).toEqual({ at: '2026-12-20T20:00:00.000Z', round: null });
    expect(playedOf(undoEvent(doc).doc)).toBeNull();
  });
});

describe('a mesma coisa a vários, à mão', () => {
  const state = emptySceneState();
  const aria = askNoteEvent({ player: { id: 'p1', name: 'Aria', characterId: 'c1' }, asks: [{ id: 'k', what: 'damage', amount: 5, type: 'fire' }] });

  it('o dano a dois monstros e uma jogadora é um evento só, com uma linha por alvo', () => {
    const foes = hurtEvent({ state, targets: [{ member: 'o1', name: 'Ogre 1', max: 20 }, { member: 'o2', name: 'Ogre 2', max: 20 }], amount: 5, type: 'fire' });
    const event = togetherEvent([foes, aria], 'Damage to 3 creatures');
    expect(event.kind).toBe('damage');
    expect(event.payload.lines).toEqual(['Ogre 1: 5 damage, 20 to 15 HP', 'Ogre 2: 5 damage, 20 to 15 HP', expect.stringContaining('Aria: ')]);
    expect(event.payload.sent).toEqual([{ to: 'c1', ask: aria.payload.sent[0].ask }]);
    expect(event.payload.targets).toEqual(['o1', 'o2']);
    expect(event.payload.players).toEqual(['p1']);
    const after = applySceneEvent(state, event);
    expect(memberView(after, 'o2', 20).current).toBe(15);
  });

  it('a cura e a condição também, e um alvo só fica como era', () => {
    const hurt = applySceneEvent(state, hurtEvent({ state, targets: [{ member: 'o1', name: 'Ogre 1', max: 20 }, { member: 'o2', name: 'Ogre 2', max: 20 }], amount: 9 }));
    const heals = ['1', '2'].map((n) => healEvent({ state: hurt, member: `o${n}`, name: `Ogre ${n}`, max: 20, kind: 'heal', amount: 4 }));
    expect(togetherEvent(heals, 'Healing for 2 creatures').payload.lines).toEqual(['Ogre 1: 4 healed, 11 to 15 HP', 'Ogre 2: 4 healed, 11 to 15 HP']);
    const prone = ['1', '2'].map((n) => markEvent({ state, member: `o${n}`, name: `Ogre ${n}`, what: 'condition', mark: 'Poisoned', on: true }));
    const both = togetherEvent(prone, 'Poisoned on 2 creatures');
    expect(both.payload.lines).toEqual(['Ogre 1: Poisoned', 'Ogre 2: Poisoned']);
    expect(memberView(applySceneEvent(state, both), 'o2', 20).conditions).toEqual(['Poisoned']);
    expect(togetherEvent([heals[0]], 'x')).toBe(heals[0]);
  });
});
