// =============================================================================
// zones.test: as áreas que pegam de novo
// =============================================================================
// O QUE FAZ
//   Lê as magias do SRD embutido e confere quais ficam na cena, e quando pegam.
//
// FUNÇÕES
//   of(name): a magia pelo nome.
//
// DECISÕES E ARMADILHAS
//   - A lista é a do texto do SRD 5.2: uma magia nova nela falha aqui para ser lida.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import { zoneReminders, zoneWhen } from './zones';

const all = bundle['spells-xphb'].spell;
const of = (name) => zoneWhen(all.find((s) => s.name === name));

describe('as zonas', () => {
  it('as que pegam no começo e no fim da vez, e as que não são lugar', () => {
    expect(['Web', 'Sleet Storm', 'Stinking Cloud'].map(of)).toEqual(['start', 'start', 'start']);
    expect(['Moonbeam', 'Spirit Guardians', 'Conjure Animals', 'Flaming Sphere', 'Wall of Fire'].map(of)).toEqual(['end', 'end', 'end', 'end', 'end']);
    expect(['Fear', 'Fireball', 'Command', 'Hold Person'].map(of)).toEqual([null, null, null, null]);
  });

  it('o lembrete é de quem começa ou de quem terminou, e some depois de respondido', () => {
    const effects = [{ label: 'Web', zone: { when: 'start' } }, { label: 'Moonbeam', zone: { when: 'end' } }, { label: 'Fog' }];
    const args = { effects, slot: { member: 'g|1', name: 'Ogre' }, before: { member: 'h|1', name: 'Wolf' } };
    expect(zoneReminders({ ...args, done: () => false }).map((r) => r.label)).toEqual(['Ogre · in Web?', 'Wolf · in Moonbeam?']);
    expect(zoneReminders({ ...args, done: (zone) => zone === 'Web' }).map((r) => r.member)).toEqual(['h|1']);
  });
});
