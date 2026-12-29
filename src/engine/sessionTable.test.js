// =============================================================================
// sessionTable.test: a mesa que os jogadores veem, e a ficha que a acompanha
// =============================================================================
// O QUE FAZ
//   Uma cena com dois jogadores, dois ogros e um aliado: o que sai para os celulares, o que não pode sair, e os passos da ficha.
//
// FUNÇÕES
//   maxOf(unit): o PV máximo de um grupo.
//   fight(): a cena em combate: { rec, now, table }. sent(table, id, call): a mensagem depois de passar pela rede.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createSceneDoc, currentSceneState, endCombatEvent, hurtEvent, initiativeOrder, markEvent, nextTurnEvent, playerInitiativeEvent, startCombatEvent, untouchedFight } from './sceneState';
import { recordEvent } from './playState';
import { readMessage } from './session';
import { actingRow, canReact, fightOf, nextRow, syncStep, tableFor, tableOf, woundWord, yourTurn } from './sessionTable';

const GROUPS = [
  { id: 'p:1', kind: 'player', name: 'Aria', characterId: 'c1', members: [] },
  { id: 'p:2', kind: 'player', name: 'Bram', characterId: null, members: [] },
  { id: 'm:Ogre|XMM', kind: 'monster', name: 'Ogre', attitude: 'hostile', ac: 11, max: 60, members: ['m:Ogre|XMM#1', 'm:Ogre|XMM#2'] },
  { id: 'n:9', kind: 'npc', name: 'Old man', ref: { name: 'Night Hag' }, attitude: 'friendly', ac: 17, max: 100, members: ['n:9#1'] },
  { id: 'm:Troll|XMM', kind: 'monster', name: 'Troll', attitude: 'hostile', max: 90, members: ['m:Troll|XMM#1'] },
];
const maxOf = (u) => u.max ?? 0;
const SEATS = { c1: { vitals: { hp: 20, max: 44, temp: 3, ac: 18, conditions: ['Poisoned'], concentration: null } } };

function fight() {
  let doc = createSceneDoc('s1');
  const rec = (e) => { doc = recordEvent(doc, e).doc; };
  rec(startCombatEvent({ state: currentSceneState(doc), groups: GROUPS, players: { 'p:1': 20, 'p:2': 5 }, waiting: ['m:Troll|XMM'], rng: (faces) => Math.ceil(faces / 2) }));
  rec(hurtEvent({ state: currentSceneState(doc), targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 60 }], amount: 40 }));
  rec(markEvent({ state: currentSceneState(doc), member: 'm:Ogre|XMM#1', name: 'Ogre 1', what: 'condition', mark: 'Prone', on: true }));
  const now = () => {
    const state = currentSceneState(doc);
    return { doc, state, order: initiativeOrder(state, GROUPS), maxOf, seats: SEATS };
  };
  return { rec, now, table: () => tableOf(now()) };
}
const sent = (table, id, call) => readMessage(JSON.parse(JSON.stringify(tableFor(table, id, call))));

describe('sessionTable', () => {
  it('cada um vê a ordem, os PV dos jogadores e só uma palavra dos outros', () => {
    const t = sent(fight().table(), 'c1');
    expect(t).toMatchObject({ round: 1, turn: 'p:1', you: 'p:1', init: 20, call: false });
    const of = Object.fromEntries(t.rows.map((r) => [r.name, r]));
    expect(Object.keys(of).sort()).toEqual(['Aria', 'Bram', 'Ogre 1', 'Ogre 2', 'Old man']);
    expect(of.Aria).toMatchObject({ side: 'ally', hp: { current: 20, max: 44, temp: 3 }, conditions: ['Poisoned'] });
    expect(of.Bram).toMatchObject({ side: 'ally', hp: null, word: null });
    expect(of['Ogre 1']).toMatchObject({ side: 'foe', face: 'm:Ogre|XMM', hp: null, word: 'Bloodied', conditions: ['Prone'] });
    expect(of['Ogre 2']).toMatchObject({ word: 'Unhurt' });
    expect(of['Old man']).toMatchObject({ side: 'ally', hp: null, word: 'Unhurt' });
  });

  it('a iniciativa de todos vai; os gastos, só dos aliados, e a ficha ligada vale mais que a anotação', () => {
    const f = fight();
    const spent = () => ({ action: true });
    const seats = { c1: { vitals: { ...SEATS.c1.vitals, used: { bonus: true } } } };
    const of = Object.fromEntries(sent(tableOf({ ...f.now(), seats, spent }), 'c1').rows.map((r) => [r.name, r]));
    expect(Object.values(of).every((r) => Number.isInteger(r.init))).toBe(true);
    expect(of.Aria.used).toEqual({ action: false, bonus: true, reaction: false });
    expect(of.Bram.used).toEqual({ action: true, bonus: false, reaction: false });
    expect(of['Ogre 1'].used).toBeUndefined();
    expect(readMessage({ t: 'table', fight: 'f', round: 1, rows: [{ key: 'a', icon: 'evil" onload', init: 'x', used: 3 }], mates: [] }).rows[0]).not.toHaveProperty('icon');
  });

  it('quem rolou depois do começo entra no lugar dele, e a vez refaz só enquanto ninguém agiu', () => {
    let doc = createSceneDoc('s1');
    const rec = (e) => { doc = recordEvent(doc, e).doc; };
    const roll = (group, value) => playerInitiativeEvent({ group, name: group, value, reseat: untouchedFight(doc) ? { state: currentSceneState(doc), groups: GROUPS, bonus: {}, maxOf } : null });
    rec(startCombatEvent({ state: currentSceneState(doc), groups: GROUPS, players: { 'p:1': 25, 'p:2': 24 }, rng: (faces) => Math.ceil(faces / 2) }));
    rec(roll('p:1', 3));
    expect(currentSceneState(doc).combat).toMatchObject({ round: 1, turn: 'p:2' });
    rec(roll('p:1', 30));
    expect(currentSceneState(doc).combat.turn).toBe('p:1');
    rec(hurtEvent({ state: currentSceneState(doc), targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 60 }], amount: 4 }));
    rec(roll('p:1', 1));
    expect(currentSceneState(doc).combat.turn).toBe('p:1');
  });

  it('quem já rolou e espera o começo sabe disso', () => {
    const none = { fight: null, round: 1, turn: null, rows: [], init: {} };
    const heard = readMessage(JSON.parse(JSON.stringify(tableFor(none, 'c1', null, [], false, 14))));
    expect(heard).toMatchObject({ call: false, ready: 14 });
    expect(tableFor(fight().table(), 'c1', null, [], false, 14).ready).toBeUndefined();
  });

  it('a condição de quem joga no papel aparece para todos', () => {
    const { rec, now, table } = fight();
    rec(markEvent({ state: now().state, member: 'p:2', name: 'Bram', what: 'condition', mark: 'Prone', on: true }));
    expect(sent(table(), 'c1').rows.find((r) => r.name === 'Bram')).toMatchObject({ hp: null, conditions: ['Prone'] });
  });

  it('a CA, os PV dos monstros, quem o NPC é e quem ainda não entrou não saem', () => {
    const text = JSON.stringify(tableFor(fight().table(), 'c1'));
    expect(text).not.toMatch(/Troll|Night Hag|"ac"|"max":60|"damage"|"c1"/);
  });

  it('quem não está na ordem não tem lugar, e o pedido de iniciativa vai só para quem deve', () => {
    const t = sent(fight().table(), 'c7', true);
    expect(t).toMatchObject({ you: null, init: null, call: true });
    expect(yourTurn(t)).toBe(false);
  });

  it('a vez, o seguinte pulando o caído, e o fim', () => {
    const f = fight();
    f.rec(hurtEvent({ state: f.now().state, targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 60 }], amount: 99 }));
    let t = sent(f.table(), 'c1');
    expect(yourTurn(t)).toBe(true);
    expect([actingRow(t).name, nextRow(t).name]).toEqual(['Aria', 'Ogre 2']);
    f.rec(nextTurnEvent({ ...f.now(), groups: GROUPS, statsOf: () => null }));
    t = sent(f.table(), 'c1');
    expect([yourTurn(t), actingRow(t).name]).toEqual([false, 'Ogre 2']);
    const id = fightOf(f.now().doc);
    expect(id).toBe(t.fight);
    f.rec(endCombatEvent({ state: f.now().state }));
    expect(fightOf(f.now().doc)).toBe(null);
    expect(sent(f.table(), 'c1')).toMatchObject({ fight: null, rows: [], turn: null });
  });

  it('as palavras', () => {
    expect([[60, 60], [59, 60], [30, 60], [0, 60], [0, 0]].map(([current, max]) => woundWord({ current, max }))).toEqual(['Unhurt', 'Hurt', 'Bloodied', 'Down', null]);
  });

  it('uma mesa torta não derruba nada', () => {
    expect(readMessage({ t: 'table', fight: 'f', rows: [null, {}, { key: 'a', name: 7, hp: { max: 'x' }, word: 'Hacked', conditions: 'no' }], turn: 'zz', you: 'a', round: -3 }))
      .toEqual({ t: 'table', fight: 'f', round: 1, turn: null, you: 'a', init: null, call: false, rows: [{ key: 'a', name: 'Someone', side: 'other', hp: null, word: null, face: null, conditions: [] }], mates: [] });
  });
});

describe('quem ainda pode reagir', () => {
  const seat = (more) => canReact({ you: 'me', rows: [{ key: 'me', word: 'Hurt', conditions: [], ...more }] });

  it('não a 0 PV, nem sem agir; o resto pode', () => {
    expect([seat(), seat({ conditions: ['Prone', 'Poisoned'] })]).toEqual([true, true]);
    expect([seat({ word: 'Down' }), seat({ conditions: ['Stunned'] }), seat({ conditions: ['Unconscious'] })]).toEqual([false, false, false]);
    expect(canReact(null)).toBe(true);
  });
});

describe('a ficha acompanha a mesa', () => {
  const at = (round, turn = 'x', more = {}) => ({ fight: 'f1', round, turn, you: 'me', init: 14, call: false, rows: [], ...more });

  it('começa com a mesa, a menos que ela ainda peça a iniciativa', () => {
    expect(syncStep({ table: at(1), combat: null, seen: null })).toEqual({ kind: 'start', fight: 'f1', round: 1, init: 14, on: true });
    expect(syncStep({ table: at(1), combat: { round: 1 }, seen: null })).toMatchObject({ kind: 'start', on: false });
    expect(syncStep({ table: at(1, 'x', { call: true }), combat: null, seen: null })).toBe(null);
    expect(syncStep({ table: at(1, 'x', { you: null }), combat: null, seen: null })).toBe(null);
  });

  it('a rodada vira na vez do jogador, uma vez, e a primeira não vira', () => {
    const seen = { fight: 'f1', round: 1 };
    expect(syncStep({ table: at(1, 'me'), combat: { round: 1 }, seen })).toBe(null);
    expect(syncStep({ table: at(2, 'x'), combat: { round: 1 }, seen })).toBe(null);
    expect(syncStep({ table: at(2, 'me'), combat: { round: 1 }, seen })).toEqual({ kind: 'turn', fight: 'f1', round: 2 });
    expect(syncStep({ table: at(2, 'me'), combat: { round: 1 }, seen: { fight: 'f1', round: 2 } })).toBe(null);
  });

  it('o fim, e um combate novo que começou enquanto o celular dormia', () => {
    const seen = { fight: 'f0', round: 3 };
    expect(syncStep({ table: at(1), combat: { round: 3 }, seen })).toEqual({ kind: 'end', fight: 'f0' });
    expect(syncStep({ table: at(1, null, { fight: null }), combat: null, seen })).toMatchObject({ kind: 'end' });
    expect(syncStep({ table: null, combat: { round: 3 }, seen })).toBe(null);
  });
});
