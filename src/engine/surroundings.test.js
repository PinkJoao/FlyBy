// =============================================================================
// surroundings.test: o que o lugar faz nas rolagens, e os lembretes da vez
// =============================================================================
// O QUE FAZ
//   Confere cada número contra o texto do SRD 5.2 (Lightly e Heavily Obscured, Darkness, Strong Wind, Heavy Precipitation) e quem os sentidos poupam.
//
// FUNÇÕES
//   ids(edges): os ids dos efeitos ligados.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import environmentEntity from '../selector/entities/environment';
import { bodyOf, dimmed, flierOf, isPlace, losesFlight, perceptionEdges, placeReminders, readBody, readPlaces, sightOf, strikeEdges } from './surroundings';
import { passiveNote } from './timely';

const ids = (edges) => edges.filter((e) => e.defaultOn).map((e) => e.id);

describe('o lugar', () => {
  it('todo perigo do SRD que fica num lugar é conhecido', () => {
    const db = { variantrules: bundle.variantrules, trapshazards: bundle.trapshazards };
    const unknown = environmentEntity.list(db).map((c) => c.name).filter((n) => !isPlace(n));
    expect(unknown.sort()).toEqual(['Bright Light', 'Burning', 'Dehydration', 'Difficult Terrain', 'Falling', 'Malnutrition', 'Suffocation']);
  });

  it('lê os sentidos do bloco e da ficha', () => {
    expect(sightOf(['darkvision 60 ft.', 'passive Perception 12'])).toEqual({ dark: true, fog: false });
    expect(sightOf({ blindsight: 10 })).toEqual({ dark: true, fog: true });
    expect(sightOf(null)).toEqual({ dark: false, fog: false });
  });

  it('Perception: a pouca luz some com Darkvision, e o escuro vira pouca luz', () => {
    expect(ids(perceptionEdges(['Dim Light'], {}))).toEqual(['place:Dim Light']);
    expect(ids(perceptionEdges(['Dim Light'], { darkvision: 60 }))).toEqual([]);
    expect(ids(perceptionEdges(['Darkness'], { darkvision: 60 }))).toEqual(['place:Darkness']);
    expect(perceptionEdges(['Darkness'], {})).toMatchObject([{ id: 'place:blind', autoFail: true, defaultOn: false }]);
    expect(ids(perceptionEdges(['Lightly Obscured'], { darkvision: 60 }))).toEqual(['place:Lightly Obscured']);
    expect(ids(perceptionEdges(['Heavy Precipitation'], { blindsight: 30 }))).toEqual(['place:Heavy Precipitation']);
  });

  it('o ataque: o vento só no tiro, quem não vê, e o alvo que não vê', () => {
    const sees = { key: 'a', senses: ['darkvision 60 ft.'] };
    const lost = { key: 'b', senses: [] };
    expect(ids(strikeEdges({ places: ['Strong Wind'], ranged: true }))).toEqual(['place:wind']);
    expect(strikeEdges({ places: ['Strong Wind'], ranged: false })).toEqual([]);
    expect(ids(strikeEdges({ places: ['Darkness'], senses: [], targets: [sees] }))).toEqual(['place:unseen']);
    expect(strikeEdges({ places: ['Darkness'], senses: { darkvision: 60 }, targets: [sees, lost] })).toMatchObject([{ adv: 1, on: ['b'] }]);
    expect(strikeEdges({ places: ['Darkness'], senses: { darkvision: 60 }, targets: [{ key: 'c' }] })).toMatchObject([{ id: 'place:lost', defaultOn: false }]);
    expect(ids(strikeEdges({ places: ['Heavily Obscured'], senses: { darkvision: 60 } }))).toEqual(['place:unseen']);
  });

  it('a passiva cai 5, e a frase diz por quê', () => {
    const at = (senses) => dimmed({ passives: { prc: 14 }, body: { con: 10, senses } }, ['Dim Light']);
    expect(at({}).passives.prc).toBe(9);
    expect(at({ darkvision: 60 }).passives.prc).toBe(14);
    expect(passiveNote([{ name: 'Aria' }], () => at({}), 'Perception', 12)).toBe('Nobody linked has it: Aria 9. Dim Light takes 5 from each.');
  });

  it('o corpo do jogador vai e volta conferido', () => {
    const body = bodyOf({ con: 14, defenses: { resist: ['cold', 'acid'] }, speeds: { walk: { feet: 30 } }, heavy: true, senses: { darkvision: 60, blindsight: 0 } });
    expect(readBody(JSON.parse(JSON.stringify(body)))).toEqual({ con: 14, resist: ['cold'], swims: false, heavy: true, flies: false, hovers: false, senses: { darkvision: 60 } });
    expect(readBody({ con: 'x' })).toBeNull();
    expect(readPlaces(['Darkness', 'Nope', 3, 'Darkness'])).toEqual(['Darkness']);
  });

  it('quem voa sem pairar cai', () => {
    expect([{ fly: 60 }, { fly: { number: 60, condition: '(hover)' }, canHover: true }, { walk: 30 }].map(flierOf)).toEqual([true, false, false]);
  });

  it('o jogador que voa: a condição o derruba, quem paira só cai com o fim do voo', () => {
    const body = (fly) => bodyOf({ con: 10, speeds: fly ? { fly } : {} });
    const at = (fly, ...conditions) => ({ body: body(fly), conditions });
    const wings = { feet: 60, base: 60 };
    const spell = { feet: 60, base: 60, hover: true };
    expect(body({ feet: 0, base: 60 })).toMatchObject({ flies: true, hovers: false });
    expect(body({ feet: 30, note: 'can hover' }).hovers).toBe(true);
    expect(losesFlight(at(wings), at({ feet: 0, base: 60 }, 'Restrained'))).toBe(true);
    expect(losesFlight(at(wings), at(wings, 'Poisoned'))).toBe(false);
    expect(losesFlight(at(wings, 'Prone'), at(wings, 'Prone', 'Blinded'))).toBe(false);
    expect(losesFlight(at(spell), at(spell, 'Prone'))).toBe(false);
    expect(losesFlight(at(spell), at(null))).toBe(true);
    expect(losesFlight(at(null), at(null, 'Prone'))).toBe(false);
    expect(losesFlight(null, at(wings, 'Prone'))).toBe(false);
  });

  it('os lembretes: quem começa, quem terminou, e o que já foi respondido', () => {
    const wolf = { member: 'w', name: 'Wolf', conditions: ['Burning'], flies: false };
    const bat = { member: 'b', name: 'Bat', conditions: ['Suffocation'], flies: true };
    const args = { places: ['Strong Wind', 'Slippery Ice'], slot: wolf, before: bat, done: () => false };
    expect(placeReminders(args).map((r) => r.key)).toEqual(['choke:b', 'wind:b', 'burn:w', 'ice:w']);
    expect(placeReminders({ ...args, done: (k) => k === 'burn:w' }).map((r) => r.key)).toEqual(['choke:b', 'wind:b', 'ice:w']);
    expect(placeReminders({ places: [], slot: null, before: null, fallen: [bat], done: () => false }).map((r) => r.kind)).toEqual(['fall']);
  });
});
