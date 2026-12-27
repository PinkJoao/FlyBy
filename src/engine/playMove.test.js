// =============================================================================
// playMove.test: os jeitos de se mover, o custo de cada um e os saltos
// =============================================================================
// O QUE FAZ
//   Confere, contra a regra do XPHB: engatinhar custa o dobro; escalar e nadar só sem o deslocamento próprio; Difficult Terrain soma um; o
//   salto com corrida e parado; levantar, deitar e a magia Jump; e o que o turno gasta.
//
// FUNÇÕES
//   way(id, opts): um jeito, do personagem de 30 pés com Strength 16.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { dashEvent, movementLeft, moveEvent } from './playCombat';
import { jumpReach, moveText, moveWays, wayCost, wayMax } from './playMove';
import { applyOp, emptyPlayState } from './playState';

const reach = jumpReach({ scores: { str: 16, dex: 18 }, mods: { str: 3, dex: 4 } });
const way = (id, opts = {}) => moveWays({ speeds: { walk: { feet: 30 } }, reach, ...opts }).find((w) => w.id === id);

describe('playMove', () => {
  it('o custo de cada pé', () => {
    expect(wayCost(way('walk'), 15)).toBe(15);
    expect(wayCost(way('crawl'), 15)).toBe(30);
    expect(wayCost(way('climb'), 15)).toBe(30);
    expect(wayCost(way('climb'), 10, { difficult: true })).toBe(30);
    const climber = way('climb', { speeds: { walk: { feet: 30 }, climb: { feet: 40 } } });
    expect([climber.speed, wayCost(climber, 15)]).toEqual([40, 15]);
  });

  it('voar e cavar só com o deslocamento próprio', () => {
    expect([way('fly'), way('burrow')]).toEqual([undefined, undefined]);
    expect(way('fly', { speeds: { walk: { feet: 30 }, fly: { feet: 60 } } }).speed).toBe(60);
  });

  it('os saltos: a Strength inteira com corrida e metade parado, sem custo extra do terreno', () => {
    expect([wayMax(way('longJump'), true), wayMax(way('longJump'), false)]).toEqual([16, 8]);
    expect([wayMax(way('highJump'), true), wayMax(way('highJump'), false)]).toEqual([6, 3]);
    expect(wayCost(way('longJump'), 16, { difficult: true })).toBe(16);
    expect(jumpReach({ scores: { str: 1 }, mods: { str: -5 } }).high).toBe(0);
    expect(jumpReach({ scores: { str: 10, dex: 18 }, mods: { str: 0, dex: 4 }, features: ['second-story work'] })).toEqual({ long: 18, high: 7 });
    const spell = way('jumpSpell', { jumpSpell: true });
    expect([wayMax(spell, false), wayCost(spell, 25)]).toEqual([30, 10]);
  });

  it('caído: levantar aparece com o custo, e deitar sai da lista', () => {
    expect(wayCost(way('stand', { prone: true, standFeet: 15 }), 0)).toBe(15);
    expect(way('drop', { prone: true, standFeet: 15 })).toBeUndefined();
    expect(way('stand', { prone: true, standFeet: null })).toBeUndefined();
    expect(wayCost(way('drop'), 0)).toBe(0);
  });

  it('o turno gasta o custo, e o histórico diz o que se fez', () => {
    const state = { ...emptyPlayState(), combat: { round: 1, used: {} } };
    const text = moveText(way('climb'), 10, 20);
    const event = moveEvent({ state, feet: 20, speed: 30, text, rule: 'Climbing' });
    expect(event).toMatchObject({ label: 'Climbed 10 ft (20 ft of movement)', payload: { moved: 20, left: 10, rule: 'Climbing' } });
    expect(movementLeft(event.ops.reduce(applyOp, state), 30)).toBe(10);
    expect(dashEvent({ state, speed: 30, feet: 20, text }).label).toBe('Dash, climbed 10 ft (20 ft of movement)');
    expect(moveText(way('walk'), 10, 10)).toBe('Moved 10 ft');
  });
});
