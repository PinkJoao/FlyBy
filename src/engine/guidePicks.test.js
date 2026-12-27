// =============================================================================
// guidePicks.test: as sugestões do guia existem no SRD e vêm na ordem certa
// =============================================================================
// O QUE FAZ
//   Cada nome das listas existe no pacote embutido, tem uma frase quando a tela a mostra cedo, e a ordenação põe as sugeridas antes, as
//   armas carregadas primeiro e o background que serve à classe no alto.
//
// FUNÇÕES
//   names(list): os nomes de uma lista.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import { prepareDb } from './prepareDb';
import { readyBackgrounds, backgroundAbilities } from './backgrounds';
import { allSpells, classSpellList } from './spells';
import { CLASS_PICKS, articleOf, backgroundFit, lineOfPick, rankBackgrounds, rankPicks, suggestedNames, whySpecies } from './guidePicks';
import { SKILL_LABEL } from '../components/builder/labels';
import { lineageLabel, raceLineages } from './speciesData';

const db = prepareDb(structuredClone(bundle));
const srdClasses = Object.keys(CLASS_PICKS).filter((c) => c !== 'artificer');
const names = (list) => new Set(list.map((x) => x.name));

describe('guidePicks: as listas', () => {
  const spells = allSpells(db);
  const feats = names(db.feats.feat);
  const options = names(db.optionalfeatures.optionalfeature);
  const items = names([...db['items-base'].baseitem, ...db.items.item]);
  it.each(Object.keys(CLASS_PICKS))('%s: tudo existe no SRD', (id) => {
    const p = CLASS_PICKS[id];
    const missing = [
      ...(p.skill ?? []).filter((s) => !SKILL_LABEL[s]),
      ...[...(p.feat ?? []), ...(p.style ?? [])].filter((n) => !feats.has(n)),
      ...[...(p.invocation ?? []), ...(p.metamagic ?? [])].filter((n) => !options.has(n)),
      ...[...(p.weapon ?? []), ...(p.tool ?? [])].filter((n) => !items.has(n)),
      ...(p.spell ?? []).filter((n) => !spells.some((s) => s.name === n)),
      ...(p.species ?? []).filter((n) => !whySpecies(n)),
      ...(p.background ?? []).filter((n) => !db.backgrounds.background.some((b) => b.name === n)),
    ];
    expect(missing).toEqual([]);
  });
  it.each(srdClasses.filter((c) => CLASS_PICKS[c].spell))('%s: as magias são da lista da classe', (id) => {
    const list = classSpellList(db, articleOf(id).replace(/^an? /, ''));
    expect(CLASS_PICKS[id].spell.filter((n) => !list.has(n.toLowerCase()))).toEqual([]);
  });
  it('o que a criação mostra primeiro tem frase', () => {
    const early = srdClasses.flatMap((id) => {
      const p = CLASS_PICKS[id];
      const first = (level, n) => (p.spell ?? []).filter((s) => spells.find((x) => x.name === s)?.level === level).slice(0, n);
      return [...p.skill, ...p.feat, ...(p.style ?? []), ...(p.option ?? []).slice(0, 2), ...first(0, 4), ...first(1, 4), ...(p.tool ?? [])];
    });
    expect([...new Set(early)].filter((n) => !lineOfPick(n))).toEqual([]);
  });
});

describe('guidePicks: a ordem', () => {
  it('sugeridas antes, depois o SRD', () => {
    const raws = [{ name: 'Zeta', source: 'XYZ' }, { name: 'Crafter', source: 'XPHB' }, { name: 'Skilled', srd52: true }, { name: 'Alert', srd52: true }];
    expect(rankPicks('feat', raws, { classId: 'fighter' }).map((r) => r.name)).toEqual(['Alert', 'Skilled', 'Crafter', 'Zeta']);
  });
  it('as armas que a pessoa carrega vêm primeiro', () => {
    const raws = ['Greatsword', 'Longbow', 'Flail'].map((name) => ({ name }));
    expect(rankPicks('weapon', raws, { classId: 'fighter', owned: new Set(['longbow']) }).map((r) => r.name)).toEqual(['Longbow', 'Greatsword', 'Flail']);
  });
  it('nas magias, o círculo mais alto antes', () => {
    const raws = [{ name: 'Shield', level: 1 }, { name: 'Misty Step', level: 2 }, { name: 'Alarm', level: 2 }];
    expect(rankPicks('spell', raws, { classId: 'wizard' }).map((r) => r.name)).toEqual(['Misty Step', 'Shield', 'Alarm']);
  });
  it('sem classe conhecida, nada quebra', () => {
    expect(suggestedNames('skill', 'homebrew')).toEqual([]);
    expect(backgroundFit(['str'], null)).toBe(0);
  });
  it('o background que serve à classe', () => {
    const list = readyBackgrounds(db);
    const first = (id) => rankBackgrounds(list, id, backgroundAbilities)[0]?.name;
    expect([first('fighter'), first('wizard'), first('rogue'), first('cleric')]).toEqual(['Soldier', 'Sage', 'Criminal', 'Acolyte']);
    for (const id of srdClasses) expect(first(id), id).toBeTruthy();
  });
});

describe('guidePicks: as frases das linhagens e subclasses', () => {
  it('toda linhagem e subclasse do SRD tem a sua', () => {
    const lineages = db.races.race.filter((r) => ['Elf', 'Gnome', 'Goliath', 'Tiefling'].includes(r.name)).flatMap((r) => raceLineages(db, r));
    expect(lineages.length).toBeGreaterThan(10);
    expect(lineages.map((v) => lineageLabel(v.name)).filter((n) => !lineOfPick(n))).toEqual([]);
    expect(srdClasses.map((id) => CLASS_PICKS[id].subclass).filter((n) => !lineOfPick(n))).toEqual([]);
  });
});
