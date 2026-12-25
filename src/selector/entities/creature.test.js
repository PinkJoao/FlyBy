// =============================================================================
// creature.test: a entity das criaturas sobre o pacote do SRD
// =============================================================================
// O QUE FAZ
//   Prova a entity no pacote embutido (as 336 criaturas do SRD 5.2): a lista, os
//   textos de ND, CA, PV e deslocamento, e os filtros derivados.
//
// FUNÇÕES
//   (só testes)
//
// DECISÕES E ARMADILHAS
//   - Lê o srdBundle.json commitado: o mesmo que o app carrega na fonte SRD.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import bundle from '../../data/srdBundle.json';
import creatureEntity, { crValue, acText, hpText, speedText, typeOf, statBlockEntries, pickCreature, traitList, creatureArt, creatureIcon, tokenPath } from './creature';
import { bestiaryFromDb } from '../../data/bestiary';

describe('creature entity (DDL-0189)', () => {
  const list = creatureEntity.list(bundle);
  it('o pacote do SRD traz as 336 criaturas', () => {
    expect(bestiaryFromDb(bundle)).toHaveLength(336);
    expect(list.length).toBeGreaterThan(300);
  });
  it('lê ND, tipo, CA, PV e deslocamento do lobo', () => {
    const wolf = list.find((m) => m.name === 'Wolf');
    expect(crValue(wolf.cr)).toBe(0.25);
    expect(typeOf(wolf)).toBe('Beast');
    expect(acText(wolf)).toMatch(/^1[0-9]/);
    expect(hpText(wolf)).toMatch(/[(].*d.*[)]/);
    expect(speedText(wolf)).toMatch(/ft[.]/);
  });
  it('o molde em prosa dos summons vira texto, sem número inventado', () => {
    expect(acText({ ac: [{ special: "11 + the spell's level" }] })).toBe("11 + the spell's level");
    expect(hpText({ hp: { special: '5 + five times your Artificer level' } })).toBe('5 + five times your Artificer level');
  });
  it('os filtros derivam tipo, ND e tamanho', () => {
    const v = creatureEntity.precompute(list.find((m) => m.name === 'Wolf')).filterValues;
    expect(v.type).toEqual(['Beast']);
    expect(v.cr).toEqual(['1/4']);
    expect(v.size).toEqual(['Medium']);
  });
});

describe('o bloco de estatísticas na prévia (DDL-0281)', () => {
  const list = creatureEntity.list(bundle);
  it('a menção {@creature Riding Horse|XMM} acha o cavalo do Phantom Steed, e o bloco tem atributos e ações', () => {
    const horse = pickCreature(list, 'Riding Horse', 'XMM');
    expect(horse?.name).toBe('Riding Horse');
    const entries = statBlockEntries(horse);
    expect(entries[0]).toMatchObject({ type: 'table', colLabels: ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'] });
    expect(entries[0].rows[0][0]).toMatch(/^[0-9]+ [(][+-][0-9]+[)]$/);
    expect(entries).toContain('{@b Actions}');
    expect(creatureEntity.entries(horse)).toEqual(entries);
  });

  it('sem a fonte, a mais nova de mesmo nome; nome desconhecido dá null', () => {
    expect(pickCreature(list, 'riding horse')?.name).toBe('Riding Horse');
    expect(pickCreature(list, 'Vestige Companion', 'AU')).toBeNull();
  });

  it('as defesas com nota saem em uma linha (o Vestige Companion)', () => {
    const resist = [{ resist: ['fire'], note: '(Fiend only)', cond: true }, { resist: ['necrotic'], note: '(Undead only)', cond: true }];
    expect(traitList(resist, 'resist')).toBe('Fire (Fiend only); Necrotic (Undead only)');
    expect(traitList(['charmed', 'prone'], 'conditionImmune')).toBe('Charmed; Prone');
  });
});

describe('o retrato (DDL-0450)', () => {
  it('o token sai do nome e da fonte, sem acentos nem aspas', () => {
    expect(tokenPath({ name: 'Rothé', source: 'MM', hasToken: true })).toBe('bestiary/tokens/MM/Rothe.webp');
    expect(tokenPath({ name: 'Bob "the Axe"', source: 'X', hasToken: true })).toBe('bestiary/tokens/X/Bob the Axe.webp');
    expect(tokenPath({ name: 'Ogre', source: 'XMM', token: { name: 'Ogre Chief', source: 'MM' } })).toBe('bestiary/tokens/MM/Ogre Chief.webp');
    expect(tokenPath({ name: 'Ogre', source: 'XMM' })).toBeNull();
    expect(tokenPath(null)).toBeNull();
  });
  it('sem token fica o ícone do tipo; a imagem do mestre vem antes de tudo', () => {
    const ogre = { name: 'Ogre', source: 'XMM', type: 'giant', hasToken: true };
    expect(creatureArt(ogre)).toEqual({ src: 'https://5e.tools/img/bestiary/tokens/XMM/Ogre.webp', icon: 'creatureGiant' });
    expect(creatureArt(ogre, 'data:x').src).toBe('data:x');
    expect(creatureArt(null)).toEqual({ src: null, icon: 'creatureMonstrosity' });
    const types = new Set(creatureEntity.list(bundle).map(creatureIcon));
    expect(types.size).toBe(14);
  });
});
