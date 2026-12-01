// =============================================================================
// foundryImport.test: testes do import de ator do Foundry
// =============================================================================
// O QUE FAZ
//   Um ator mínimo (Fighter 6, Elf Drow, origem custom) e as lacunas que só as
//   fichas premade OFICIAIS revelam (o nosso export nunca passa por elas): nomes de
//   raça com parênteses (TC-0008), os boosts reconstruídos, o pick de maestria pelo
//   nome (TC-0003) e o delta por breakpoint, a expertise de um Rogue sem flag, os
//   traços estruturais que não viram talento, o talento sem fonte (TC-0057), o
//   Trait único misturando perícia e ferramenta (TC-0056), o Versatile aninhado
//   (TC-0061), as escolhas de magia de talento (TC-0081), a dedup depois do
//   encalhe (TC-0089) e a resistência e o talento de subclasse. O retrato só
//   volta se abrir fora do Foundry (o `img` das premades é caminho do servidor dele).
//
// FUNÇÕES
//   makeActor(): o ator mínimo de teste.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { isFoundryActor, foundryToCharacter, featSpellBag, builderIdOf } from './foundryImport';
import { assembleFoundryActor } from './foundryActor';
import { createCharacter } from '../schema/character';
import { deriveFromDb } from './resolve';
import srd from '../data/srdBundle.json';

const db = {
  'items-base': { baseitem: [
    { name: 'Halberd', source: 'XPHB', weaponCategory: 'martial' },
    { name: 'Greatsword', source: 'XPHB', weaponCategory: 'martial' },
    { name: 'Longsword', source: 'XPHB', weaponCategory: 'martial' },
    { name: 'Maul', source: 'XPHB', weaponCategory: 'martial' },
    { name: 'Dice Set', source: 'XPHB', type: 'GS' },
  ] },
  languages: { language: [{ name: 'Common', type: 'standard' }] },
  feats: { feat: [{ name: 'Alert', source: 'XPHB', category: 'O' }] },
  races: { race: [
    {
      name: 'Elf', source: 'XPHB',
      skillProficiencies: [{ choose: { from: ['insight', 'perception', 'survival'], count: 1 } }],
      _versions: [
        { name: 'Elf; Drow Lineage', source: 'XPHB' },
        { name: 'Elf; High Elf Lineage', source: 'XPHB' },
        { name: 'Elf; Wood Elf Lineage', source: 'XPHB' },
      ],
    },
    {
      name: 'Gnome', source: 'XPHB',
      _versions: [
        { name: 'Gnome; Forest Gnome Lineage', source: 'XPHB' },
        { name: 'Gnome; Rock Gnome Lineage', source: 'XPHB' },
      ],
    },
    {
      name: 'Tiefling', source: 'XPHB',
      _versions: [
        { name: 'Tiefling; Abyssal Legacy', source: 'XPHB' },
        { name: 'Tiefling; Chthonic Legacy', source: 'XPHB' },
        { name: 'Tiefling; Infernal Legacy', source: 'XPHB' },
      ],
    },
    { name: 'Human', source: 'XPHB' },
  ] },
};

/** Um ator Foundry mínimo (Fighter 6, Elf Drow, origem custom). */
function makeActor() {
  return {
    name: 'Hero',
    type: 'character',
    img: 'https://example.com/portrait.webp',
    system: {
      abilities: { str: { value: 19 }, dex: { value: 14 }, con: { value: 15 }, int: { value: 8 }, wis: { value: 10 }, cha: { value: 12 } },
      details: { originalClass: 'CLASSID000000001' },
    },
    items: [
      {
        _id: 'RACE0000000000001', name: 'Elf; Drow Lineage', type: 'race',
        system: { identifier: 'elf', source: { book: 'XPHB' }, advancement: {
          r1: { _id: 'r1', type: 'Trait', title: 'Keen Senses', value: { chosen: ['skills:prc'] } },
        } },
      },
      {
        _id: 'BG00000000000001', name: 'Custom Background', type: 'background',
        system: { advancement: {
          a1: { _id: 'a1', type: 'AbilityScoreImprovement', value: { type: 'asi', assignments: { str: 2, con: 1 } } },
          a2: { _id: 'a2', type: 'Trait', title: 'Skill Proficiencies', value: { chosen: ['skills:ath', 'skills:itm'] } },
          a2b: { _id: 'a2b', type: 'Trait', title: 'Tool Proficiencies', value: { chosen: ['tool:game:dice'] } },
          a2c: { _id: 'a2c', type: 'Trait', title: 'Languages', value: { chosen: ['languages:standard:common'] } },
          a3: { _id: 'a3', type: 'ItemGrant', value: { added: { FEAT_ALERT00001: '.FEAT_ALERT00001' } } },
        } },
      },
      { _id: 'FEAT_ALERT00001', name: 'Alert', type: 'feat', system: { type: { value: 'feat', subtype: 'origin' }, source: { book: 'XPHB' }, advancement: {} } },
      { _id: 'FEAT_GWM0000001', name: 'Great Weapon Master', type: 'feat', system: { type: { value: 'feat', subtype: 'general' }, source: { book: 'XPHB' }, advancement: {
        g: { _id: 'g', type: 'AbilityScoreImprovement', configuration: { fixed: { str: 1, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } }, value: { type: 'asi' } },
      } } },
      { _id: 'FEAT_DEF0000001', name: 'Defense', type: 'feat', system: { type: { value: 'feat', subtype: 'fightingStyle' }, source: { book: 'XPHB' }, advancement: {} } },
      {
        _id: 'CLASSID000000001', name: 'Fighter', type: 'class',
        system: {
          identifier: 'fighter', levels: 6, source: { book: 'XPHB' },
          advancement: {
            h: { _id: 'h', type: 'HitPoints', value: { 1: 'max', 2: 7, 3: 'avg', 4: 'avg', 5: 'avg', 6: 'avg' } },
            t1: { _id: 't1', type: 'Trait', title: 'Skill Proficiencies', value: { chosen: ['skills:acr', 'skills:prc'] } },
            t2: { _id: 't2', type: 'Trait', title: 'Weapon Mastery', value: { chosen: ['weapon:mar:greatsword', 'weapon:mar:halberd'] } },
            ic: { _id: 'ic', type: 'ItemChoice', title: 'Fighting Style', value: { added: { 1: { FEAT_DEF0000001: '.FEAT_DEF0000001' } } } },
            asi4: { _id: 'asi4', type: 'AbilityScoreImprovement', level: 4, value: { type: 'feat', feat: { FEAT_GWM0000001: '.FEAT_GWM0000001' } } },
            asi6: { _id: 'asi6', type: 'AbilityScoreImprovement', level: 6, value: { type: 'asi', assignments: { con: 1, wis: 1 } } },
          },
        },
      },
      { _id: 'SUB00000000001', name: 'Battle Master', type: 'subclass', system: { identifier: 'battle-master', classIdentifier: 'fighter', source: { book: 'XPHB' } } },
    ],
  };
}

describe('parseSpecies (via foundryToCharacter): nome de linhagem', () => {
  const raceActor = (name) => ({
    name: 'Hero', type: 'character', system: { abilities: {} },
    items: [{ _id: 'R1', name, type: 'race', system: { source: { book: 'XPHB' }, advancement: {} } }],
  });

  it('nosso próprio export ("Base; Variante") - match exato', () => {
    const ch = foundryToCharacter(raceActor('Elf; Drow Lineage'), db);
    expect(ch.species).toMatchObject({ id: 'elf', lineage: 'Elf; Drow Lineage' });
  });

  it('premade oficial abreviado ("Base, Palavra-chave") - casa por palavra-chave contra os _versions reais', () => {
    expect(foundryToCharacter(raceActor('Elf, High'), db).species.lineage).toBe('Elf; High Elf Lineage');
    expect(foundryToCharacter(raceActor('Elf, Wood'), db).species.lineage).toBe('Elf; Wood Elf Lineage');
    expect(foundryToCharacter(raceActor('Gnome, Rock'), db).species.lineage).toBe('Gnome; Rock Gnome Lineage');
    expect(foundryToCharacter(raceActor('Tiefling, Infernal'), db).species.lineage).toBe('Tiefling; Infernal Legacy');
  });

  it('a linhagem volta com a fonte da raça-mãe, não a do livro do item (DDL-0277)', () => {
    const actor = raceActor('Elf; Drow Lineage');
    actor.items[0].system.source.book = 'PHB';
    expect(foundryToCharacter(actor, db).species).toMatchObject({ id: 'elf', source: 'XPHB', lineage: 'Elf; Drow Lineage' });
  });

  it('forma com parênteses - casa por palavra-chave também', () => {
    expect(foundryToCharacter(raceActor('Elf (Drow)'), db).species.lineage).toBe('Elf; Drow Lineage');
  });

  it('raça base sem linhagem → lineage null', () => {
    expect(foundryToCharacter(raceActor('Human'), db).species).toMatchObject({ id: 'human', lineage: null });
  });

  it('sem db ou raça desconhecida → cai pro formato "Base; Resto"', () => {
    const ch = foundryToCharacter(raceActor('Aasimar, Protector'), {});
    expect(ch.species).toMatchObject({ id: 'aasimar', lineage: 'Aasimar; Protector' });
  });

  it('nome de raça COM parênteses/; casa EXATO antes da heurística (TC-0008)', () => {
    const db8 = { races: { race: [
      { name: 'Human (Ixalan)', source: 'PSX' },
      { name: 'Aetherborn', source: 'PSK', _versions: [{ name: 'Variant; Gifted Aetherborn', source: 'PSK' }] },
    ] } };
    expect(foundryToCharacter(raceActor('Human (Ixalan)'), db8).species)
      .toMatchObject({ id: 'human (ixalan)', lineage: null });
    expect(foundryToCharacter(raceActor('Variant; Gifted Aetherborn'), db8).species)
      .toMatchObject({ id: 'aetherborn', lineage: 'Variant; Gifted Aetherborn' });
  });

  it('flags builder5e voltam: spellAbility/size da raça e sub-bag do talento de origem (TC-0002/0009)', () => {
    const a = raceActor('Human');
    a.items[0].flags = { builder5e: { choices: {
      'spellAbility-0': { kind: 'spellAbility', picks: ['cha'] },
      'size-0': { kind: 'size', picks: ['S'] },
    } } };
    a.items.push(
      { _id: 'BG1', name: 'Custom Background', type: 'background', system: { advancement: {
        g: { _id: 'g', type: 'ItemGrant', value: { added: { OF1: '.OF1' } } },
      } } },
      { _id: 'OF1', name: 'Alert', type: 'feat', system: { source: { book: 'XPHB' }, advancement: {} },
        flags: { builder5e: { choices: { 'ability-0': { kind: 'ability', alt: 0, picks: [{ ability: 'wis', amount: 1 }] } } } } },
    );
    a.system.abilities = { wis: { value: 11 } };
    const ch = foundryToCharacter(a, db);
    expect(ch.species.choices['spellAbility-0']).toEqual({ kind: 'spellAbility', picks: ['cha'] });
    expect(ch.species.choices['size-0']).toEqual({ kind: 'size', picks: ['S'] });
    expect(ch.origin.originFeat.choices['ability-0'].picks).toEqual([{ ability: 'wis', amount: 1 }]);
    expect(ch.scores.wis).toBe(10);
  });
});

describe('isFoundryActor', () => {
  it('reconhece um ator Foundry', () => {
    expect(isFoundryActor({ type: 'character', system: {}, items: [] })).toBe(true);
  });
  it('rejeita um personagem do builder', () => {
    expect(isFoundryActor({ classes: [], scores: {} })).toBe(false);
    expect(isFoundryActor(null)).toBe(false);
  });
});

describe('foundryToCharacter', () => {
  const ch = foundryToCharacter(makeActor(), db);

  it('nome e retrato', () => {
    expect(ch.meta.name).toBe('Hero');
    expect(ch.meta.portrait).toBe('https://example.com/portrait.webp');
  });

  it('retrato: caminho do servidor Foundry é descartado, data: e http(s) ficam', () => {
    const portraitOf = (img) => foundryToCharacter({ ...makeActor(), img }, db).meta.portrait;
    expect(portraitOf('systems/dnd5e/tokens/heroes/WizardTome.webp')).toBeNull();
    expect(portraitOf('worlds/reinos-esquecidos/public/images/Lili.webp?1768256975775')).toBeNull();
    expect(portraitOf('icons/svg/mystery-man.svg')).toBeNull();
    expect(portraitOf('/systems/dnd5e/tokens/heroes/WizardTome.webp')).toBeNull();
    expect(portraitOf('')).toBeNull();
    expect(portraitOf('data:image/webp;base64,UklGRg==')).toBe('data:image/webp;base64,UklGRg==');
    expect(portraitOf('http://example.com/a.png')).toBe('http://example.com/a.png');
  });

  it('retrato faz round-trip pelo nosso export (upload e URL)', () => {
    for (const portrait of ['data:image/webp;base64,UklGRg==', 'https://example.com/portrait.webp']) {
      const original = createCharacter({ name: 'Etienne' });
      original.meta.portrait = portrait;
      const back = foundryToCharacter(assembleFoundryActor(original, db), db);
      expect(back.meta.portrait).toBe(portrait);
    }
  });

  it('formas do Wild Shape fazem round-trip pela flag (DDL-0195)', () => {
    const original = createCharacter({ name: 'Fern' });
    original.wildShapeForms = [{ name: 'Wolf', source: 'XMM' }, { name: 'Rat', source: 'XMM' }];
    const actor = assembleFoundryActor(original, db);
    expect(actor.flags.builder5e.wildShapeForms).toEqual(original.wildShapeForms);
    expect(foundryToCharacter(actor, db).wildShapeForms).toEqual(original.wildShapeForms);
    expect(foundryToCharacter(assembleFoundryActor(createCharacter({ name: 'X' }), db), db).wildShapeForms ?? []).toEqual([]);
  });

  it('espécie: base + lineage do nome', () => {
    expect(ch.species).toMatchObject({ id: 'elf', source: 'XPHB', lineage: 'Elf; Drow Lineage' });
  });

  it('espécie: sub-escolha de perícia (Keen Senses) volta pro choice-bag', () => {
    expect(ch.species.choices['skill-0']).toEqual({ kind: 'skill', picks: ['prc'] });
  });

  it('origem: boosts, perícias e talento de origem', () => {
    expect(ch.origin.abilityBoosts).toEqual([{ ability: 'str', amount: 2 }, { ability: 'con', amount: 1 }]);
    expect(ch.origin.skillProficiencies).toEqual(['ath', 'itm']);
    expect(ch.origin.toolProficiencies).toEqual(['Dice Set']);
    expect(ch.origin.languages).toEqual(['Common']);
    expect(ch.origin.originFeat).toMatchObject({ id: 'Alert', source: 'XPHB' });
  });

  it('classe: id, level, subclasse, HP rolado', () => {
    const c = ch.classes[0];
    expect(c).toMatchObject({ classId: 'fighter', source: 'XPHB', level: 6, subclassId: 'Battle Master', isOriginalClass: true });
    expect(c.hitPoints).toEqual({ 2: 7 });
  });

  it('choice-bag: perícias, weapon mastery (chave→nome), fighting style, feat de ASI, ASI cru', () => {
    const c = ch.classes[0].choices;
    expect(c.skill).toEqual({ kind: 'skill', picks: ['acr', 'prc'] });
    expect(c.weaponMastery.picks).toEqual(['Greatsword', 'Halberd']);
    expect(c['feat@1']).toEqual({ kind: 'feat', picks: ['Defense|XPHB'], sub: {} });
    expect(c['feat@4']).toMatchObject({ kind: 'feat', picks: ['Great Weapon Master|XPHB'] });
    expect(c['feat@6'].picks).toEqual(['Ability Score Improvement|XPHB']);
    const sub = c['feat@6'].sub['Ability Score Improvement|XPHB']['ability-0'];
    expect(sub.alt).toBe(1);
    expect(sub.picks).toEqual([{ ability: 'con', amount: 1 }, { ability: 'wis', amount: 1 }]);
  });

  it('weapon mastery: ACUMULA os Traits de todos os breakpoints, em ordem de nível', () => {
    const a = makeActor();
    const adv = a.items.find((i) => i.type === 'class').system.advancement;
    adv.t2 = { ...adv.t2, level: 1, configuration: { mode: 'mastery' } };
    adv.t2b = { _id: 't2b', type: 'Trait', level: 10, title: 'Weapon Mastery', configuration: { mode: 'mastery' }, value: { chosen: ['weapon:mar:maul'] } };
    adv.t2a = { _id: 't2a', type: 'Trait', level: 4, title: 'Weapon Mastery', configuration: { mode: 'mastery' }, value: { chosen: ['weapon:mar:longsword'] } };
    const picks = foundryToCharacter(a, db).classes[0].choices.weaponMastery.picks;
    expect(picks).toEqual(['Greatsword', 'Halberd', 'Longsword', 'Maul']);
  });

  it('atores SEM a nossa flag (premades) recuperam expertise/perícia pelos Traits', () => {
    const a = makeActor();
    const adv = a.items.find((i) => i.type === 'class').system.advancement;
    adv.tE = { _id: 'tE', type: 'Trait', level: 1, title: 'Expertise', configuration: { mode: 'expertise' }, value: { chosen: ['skills:acr', 'skills:prc'] } };
    const c = foundryToCharacter(a, db).classes[0].choices;
    expect(c['expertise@1']).toBeUndefined();
  });

  it('scores BASE = final − todos os boosts (origem + GWM fixo + ASI cru)', () => {
    expect(ch.scores).toMatchObject({ str: 16, con: 13, wis: 9, dex: 14, int: 8, cha: 12 });
  });

  it('nunca deixa classes vazio (ator sem classe → classe em branco)', () => {
    const empty = foundryToCharacter({ name: 'X', type: 'character', system: { abilities: {} }, items: [] }, db);
    expect(Array.isArray(empty.classes)).toBe(true);
    expect(empty.classes.length).toBe(1);
  });

  it('ajuste manual de HP: hp.bonuses.overall → hpBonus', () => {
    const a = makeActor();
    a.system.attributes = { hp: { bonuses: { overall: '5' } } };
    expect(foundryToCharacter(a, db).hpBonus).toBe(5);
    expect(foundryToCharacter(makeActor(), db).hpBonus).toBe(0);
  });

  it('espécie: forma do premade real do Human (ItemGrant estrutural + ItemChoice do talento) + boost legado', () => {
    const a = makeActor();
    a.items.push(
      { _id: 'TRAIT_RESOURCE01', name: 'Resourceful', type: 'feat', system: { source: { book: 'XPHB' }, advancement: {} } },
      { _id: 'TRAIT_SKILLFUL01', name: 'Skillful', type: 'feat', system: { source: { book: 'XPHB' }, advancement: {} } },
    );
    a.items.find((i) => i._id === 'RACE0000000000001').system.advancement = {
      r1: { _id: 'r1', type: 'AbilityScoreImprovement', value: { type: 'asi', assignments: { dex: 1 } } },
      r2: {
        _id: 'r2', type: 'ItemGrant', title: 'Human Traits',
        value: { added: { TRAIT_RESOURCE01: '.TRAIT_RESOURCE01', TRAIT_SKILLFUL01: '.TRAIT_SKILLFUL01' } },
      },
      r3: { _id: 'r3', type: 'ItemChoice', title: 'Versatile', value: { added: { FEAT_ALERT00001: '.FEAT_ALERT00001' } } },
    };
    const ch2 = foundryToCharacter(a, db);
    expect(ch2.species.choices['ability-0']).toEqual({ kind: 'ability', picks: [{ ability: 'dex', amount: 1 }] });
    expect(ch2.species.choices['feat-0']).toEqual({ kind: 'feat', picks: ['Alert|XPHB'], sub: {} });
    expect(ch2.scores.dex).toBe(13);
  });
});

describe('reconstrói escolhas de sub-feature (Divine Order / Blessed Strikes)', () => {
  const clericDb = {
    'class-cleric': {
      class: [{ name: 'Cleric', source: 'XPHB', classFeatures: ['Divine Order|Cleric|XPHB|1', 'Blessed Strikes|Cleric|XPHB|7'] }],
      classFeature: [
        {
          name: 'Divine Order', source: 'XPHB', classSource: 'XPHB', level: 1,
          entries: [{ type: 'options', count: 1, entries: [
            { type: 'refClassFeature', classFeature: 'Protector|Cleric|XPHB|1|XPHB' },
            { type: 'refClassFeature', classFeature: 'Thaumaturge|Cleric|XPHB|1|XPHB' },
          ] }],
        },
        { name: 'Protector', source: 'XPHB', classSource: 'XPHB', level: 1, entries: ['Martial + Heavy.'] },
        { name: 'Thaumaturge', source: 'XPHB', classSource: 'XPHB', level: 1, entries: ['Cantrip.'] },
        {
          name: 'Blessed Strikes', source: 'XPHB', classSource: 'XPHB', level: 7,
          entries: [{ type: 'options', count: 1, entries: [
            { type: 'refClassFeature', classFeature: 'Divine Strike|Cleric|XPHB|7|XPHB' },
            { type: 'refClassFeature', classFeature: 'Potent Spellcasting|Cleric|XPHB|7|XPHB' },
          ] }],
        },
        { name: 'Divine Strike', source: 'XPHB', classSource: 'XPHB', level: 7, entries: ['+dmg'] },
        { name: 'Potent Spellcasting', source: 'XPHB', classSource: 'XPHB', level: 7, entries: ['+wis cantrip'] },
      ],
      subclass: [],
    },
  };
  const actor = {
    name: 'Cleric', type: 'character',
    system: { abilities: {}, details: { originalClass: 'CLS1' } },
    items: [
      { _id: 'CLS1', name: 'Cleric', type: 'class', system: { identifier: 'cleric', levels: 7, source: { book: 'XPHB' }, advancement: {} } },
      { name: 'Divine Order', type: 'feat', system: { identifier: 'divine-order' } },
      { name: 'Divine Order: Protector', type: 'feat', system: { identifier: 'x' } },
      { name: 'Something Else', type: 'feat', system: { identifier: 'blessed-strikes-potent-spellcasting' } },
    ],
  };

  it('mapeia os feats concedidos de volta ao choice-bag (por nome e por identifier)', () => {
    const char = foundryToCharacter(actor, clericDb);
    const cls = char.classes[0];
    expect(cls.choices['featopt@Divine Order@1']).toEqual({ kind: 'featureoption', picks: ['Protector|XPHB'] });
    expect(cls.choices['featopt@Blessed Strikes@7']).toEqual({ kind: 'featureoption', picks: ['Potent Spellcasting|XPHB'] });
  });
});

describe('foundryToCharacter - forma dos premades oficiais', () => {
  const premadeDb = {
    languages: { language: [{ name: 'Common', type: 'standard' }, { name: 'Giant', type: 'standard' }] },
    'items-base': { baseitem: [{ name: "Mason's Tools", source: 'XPHB', type: 'AT' }] },
    feats: { feat: [{ name: 'Savage Attacker', source: 'XPHB', category: 'O' }] },
    races: { race: [{ name: 'Goliath', source: 'XPHB' }] },
  };
  const premadeActor = () => ({
    name: 'Merric', type: 'character',
    system: { abilities: {}, currency: { gp: 84, sp: 5 }, details: {} },
    items: [
      { _id: 'R1', name: 'Goliath', type: 'race', system: { advancement: {} } },
      {
        _id: 'BG1', name: 'Vigilante', type: 'background',
        system: { advancement: {
          t1: { _id: 't1', type: 'Trait', title: 'Background Proficiencies', level: 0,
            value: { chosen: ['skills:ath', 'skills:ins', 'tool:art:mason'] } },
          t2: { _id: 't2', type: 'Trait', title: 'Choose Languages', level: 0,
            value: { chosen: ['languages:standard:common', 'languages:standard:giant'] } },
          g1: { _id: 'g1', type: 'ItemGrant', level: 0, value: { added: { FT1: 'Compendium.x.y.Item.z' } } },
        } },
      },
      { _id: 'FT1', name: 'Savage Attacker', type: 'feat', system: { type: { value: 'feat' }, advancement: {} } },
    ],
  });

  it('Trait de origem é roteado pelo PREFIXO da chave, não pelo título (TC-0056)', () => {
    const char = foundryToCharacter(premadeActor(), premadeDb);
    expect(char.origin.skillProficiencies).toEqual(['ath', 'ins']);
    expect(char.origin.toolProficiencies).toEqual(["Mason's Tools"]);
    expect(char.origin.languages).toEqual(['Common', 'Giant']);
  });

  it('talento de origem sem fonte no item ganha a fonte do compêndio (TC-0057)', () => {
    const char = foundryToCharacter(premadeActor(), premadeDb);
    expect(char.origin.originFeat).toMatchObject({ id: 'Savage Attacker', source: 'XPHB' });
  });

  it('espécie sem fonte no item ganha a fonte da espécie resolvida (TC-0057)', () => {
    const char = foundryToCharacter(premadeActor(), premadeDb);
    expect(char.species).toMatchObject({ id: 'goliath', source: 'XPHB' });
  });

  it('moeda faz round-trip (o import já lia; o export zerava - TC-0055)', () => {
    const char = foundryToCharacter(premadeActor(), premadeDb);
    expect(char.currency).toMatchObject({ gp: 84, sp: 5, cp: 0 });
  });

  const humanActor = () => ({
    name: 'Randal', type: 'character',
    system: { abilities: {}, currency: {}, details: {} },
    items: [
      {
        _id: 'R1', name: 'Human', type: 'race',
        system: { advancement: {
          c1: { _id: 'c1', type: 'ItemChoice', title: 'Versatile', value: { added: { 0: { FT2: 'Compendium.x.y.Item.z' } } } },
        } },
      },
      {
        _id: 'FT2', name: 'Skilled', type: 'feat',
        system: { type: { value: 'feat' }, advancement: {
          t1: { _id: 't1', type: 'Trait', title: '', level: 0,
            value: { chosen: ['tool:art:mason', 'skills:ins', 'skills:med'] } },
        } },
      },
    ],
  });
  const humanDb = {
    ...premadeDb,
    races: { race: [{ name: 'Human', source: 'XPHB' }] },
    feats: { feat: [{
      name: 'Skilled', source: 'XPHB', category: 'O',
      skillToolLanguageProficiencies: [{ choose: [{ from: ['anySkill', 'anyTool'], count: 3 }] }],
    }] },
  };

  it('talento escolhido num ItemChoice com `added` aninhado por nível é lido (TC-0061)', () => {
    const char = foundryToCharacter(humanActor(), humanDb);
    expect(char.species.choices['feat-0']?.picks).toEqual(['Skilled|XPHB']);
  });

  it('as escolhas DENTRO do talento voltam pelos Traits dele (TC-0061)', () => {
    const char = foundryToCharacter(humanActor(), humanDb);
    const sub = char.species.choices['feat-0']?.sub?.['Skilled|XPHB'] ?? {};
    const picks = Object.values(sub).flatMap((e) => e.picks);
    expect(picks).toEqual(expect.arrayContaining([
      { kind: 'tool', value: "Mason's Tools" },
      { kind: 'skill', value: 'ins' },
      { kind: 'skill', value: 'med' },
    ]));
  });
});

describe('featSpellBag', () => {
  const magicInitiate = {
    name: 'Magic Initiate', source: 'XPHB', category: 'O',
    additionalSpells: [
      {
        name: 'Cleric Spells',
        ability: { choose: ['int', 'wis', 'cha'] },
        known: { _: [{ choose: 'level=0|class=Cleric', count: 2 }] },
        innate: { _: { daily: { 1: [{ choose: 'level=1|class=Cleric' }] } } },
      },
      {
        name: 'Wizard Spells',
        ability: { choose: ['int', 'wis', 'cha'] },
        known: { _: [{ choose: 'level=0|class=Wizard', count: 2 }] },
        innate: { _: { daily: { 1: [{ choose: 'level=1|class=Wizard' }] } } },
      },
    ],
  };
  const spell = (name, level, cls) => ({ name, source: 'XPHB', level, school: 'V', _cls: cls });
  const spells = [
    spell('Guidance', 0, 'Cleric'), spell('Sacred Flame', 0, 'Cleric'), spell('Bless', 1, 'Cleric'),
    spell('Command', 1, 'Cleric'), spell('Mage Hand', 0, 'Wizard'), spell('Fire Bolt', 0, 'Wizard'),
  ];
  const spellDb = {
    'spells-xphb': { spell: spells },
    'spell-sources': {
      XPHB: Object.fromEntries(spells.map((s) => [s.name, { class: [{ name: s._cls, source: 'XPHB' }] }])),
    },
  };
  const item = (name, { prepared = 2, ability = '', uses = '' } = {}) => ({
    name, type: 'spell', system: { method: 'spell', prepared, ability, uses: { max: uses } },
  });

  it('reconstrói cantrips + magia de círculo e escolhe a LISTA que explica mais magias', () => {
    const bag = featSpellBag(magicInitiate, [
      item('Guidance', { ability: 'wis' }),
      item('Sacred Flame', { ability: 'wis' }),
      item('Bless', { ability: 'wis', uses: '1' }),
    ], spellDb);
    expect(bag['spellSet-0']).toEqual({ kind: 'spellSet', picks: ['Cleric Spells'] });
    expect(bag['spell-0'].picks.sort()).toEqual(['Guidance|XPHB', 'Sacred Flame|XPHB']);
    expect(bag['spell-1'].picks).toEqual(['Bless|XPHB']);
    expect(bag['spellAbility-0']).toEqual({ kind: 'spellAbility', picks: ['wis'] });
  });

  it('prefere a magia com `uses` para a concessão de FREQUÊNCIA (Command do talento x Bless do domínio)', () => {
    const bag = featSpellBag(magicInitiate, [
      item('Guidance', { ability: 'wis' }),
      item('Sacred Flame', { ability: 'wis' }),
      item('Bless'),
      item('Command', { ability: 'wis', uses: '1' }),
    ], spellDb);
    expect(bag['spell-1'].picks).toEqual(['Command|XPHB']);
  });

  it('ignora a magia que uma concessão FIXA de outra origem já explica', () => {
    const bag = featSpellBag(magicInitiate, [
      item('Fire Bolt', { ability: 'cha' }),
      item('Mage Hand', { ability: 'cha' }),
    ], spellDb, new Set(['fire bolt']));
    expect(bag['spell-0'].picks).toEqual(['Mage Hand|XPHB']);
  });

  it('sem magia sempre-preparada não inventa escolha nenhuma', () => {
    expect(featSpellBag(magicInitiate, [item('Guidance', { prepared: 1 })], spellDb)).toEqual({});
    expect(featSpellBag({ name: 'Alert' }, [item('Guidance')], spellDb)).toEqual({});
  });
});

describe('escolha de magia repetida no ator externo (TC-0089)', () => {
  const actor = (classId, spells) => ({
    type: 'character',
    name: 'T',
    system: { abilities: {}, details: {}, attributes: {} },
    items: [
      { _id: 'c1', type: 'class', name: classId, system: { identifier: classId.toLowerCase(), levels: 5 } },
      ...spells.map((n, i) => ({
        _id: `s${i}`, type: 'spell', name: n,
        system: { level: 1, method: 'spell', prepared: 1 },
      })),
    ],
  });

  it('o balde de CARGA preserva as repetidas (a dedup nao chega la)', () => {
    const c = foundryToCharacter(actor('Rogue', ['Magic Missile', 'Shield', 'Magic Missile']), null);
    expect(c.unassignedSpells.map((r) => r.id)).toEqual(['Magic Missile', 'Shield', 'Magic Missile']);
  });
});

describe('magia sem origem: guardada e avisada (5.3 / B4)', () => {
  const actor = (classId, spells) => ({
    type: 'character',
    name: 'T',
    system: { abilities: {}, details: {}, attributes: {} },
    items: [
      { _id: 'c1', type: 'class', name: classId, system: { identifier: classId.toLowerCase(), levels: 5 } },
      ...spells.map((n, i) => ({
        _id: `s${i}`, type: 'spell', name: n,
        system: { level: 1, method: 'spell', prepared: 1 },
      })),
    ],
  });

  it('guarda no balde de carga e avisa, em vez de descartar', () => {
    const out = {};
    const c = foundryToCharacter(actor('Rogue', ['Magic Missile', 'Shield']), null, out);
    expect(c.unassignedSpells.map((r) => r.id)).toEqual(['Magic Missile', 'Shield']);
    expect(c.classes.every((cl) => (cl.spells ?? []).length === 0)).toBe(true);
    expect(out.warnings).toHaveLength(1);
    expect(out.warnings[0]).toContain('2 spells');
    expect(out.warnings[0]).toContain('exported back');
  });

  it('sem canal de aviso, o import segue igual (o canal é opcional)', () => {
    expect(() => foundryToCharacter(actor('Rogue', ['Shield']), null)).not.toThrow();
  });

  it('nenhuma magia listada = nenhum aviso e balde vazio', () => {
    const out = {};
    const c = foundryToCharacter(actor('Rogue', []), null, out);
    expect(out.warnings).toBeUndefined();
    expect(c.unassignedSpells).toEqual([]);
  });
});

describe('escolhas de subclasse que viajam no item de SUBCLASSE', () => {
  const dbSub = {
    ...db,
    'class-sorcerer': {
      class: [{ name: 'Sorcerer', source: 'XPHB', hd: { faces: 6 }, proficiency: ['con', 'cha'], startingProficiencies: {}, classFeatures: [] }],
      subclass: [{ name: 'Draconic Sorcery', shortName: 'Draconic', source: 'XPHB', classSource: 'XPHB', subclassFeatures: [] }],
      subclassFeature: [
        { name: 'Elemental Affinity', source: 'XPHB', className: 'Sorcerer', classSource: 'XPHB', subclassShortName: 'Draconic', subclassSource: 'XPHB', level: 6, entries: ['x'] },
      ],
    },
    'class-fighter': {
      class: [{ name: 'Fighter', source: 'XPHB', hd: { faces: 10 }, proficiency: ['str', 'con'], startingProficiencies: {}, classFeatures: [] }],
      subclass: [{ name: 'Champion', shortName: 'Champion', source: 'XPHB', classSource: 'XPHB', subclassFeatures: [] }],
      subclassFeature: [
        { name: 'Additional Fighting Style', source: 'XPHB', className: 'Fighter', classSource: 'XPHB', subclassShortName: 'Champion', subclassSource: 'XPHB', level: 7, entries: ['x'] },
      ],
    },
    feats: { feat: [
      { name: 'Alert', source: 'XPHB', category: 'O' },
      { name: 'Great Weapon Fighting', source: 'XPHB', category: 'FS' },
    ] },
  };

  const actor = (classItem, subItem, extra = []) => ({
    name: 'X', type: 'character',
    system: { abilities: {}, attributes: {}, details: {}, traits: {}, currency: {}, skills: {}, tools: {}, spells: {} },
    items: [classItem, subItem, ...extra],
  });

  it('lê a resistência ESCOLHIDA de um Trait `dr:` no item de subclasse', () => {
    const char = foundryToCharacter(actor(
      { _id: 'c1', name: 'Sorcerer', type: 'class', system: { identifier: 'sorcerer', levels: 6, advancement: {} } },
      { _id: 's1', name: 'Draconic Sorcery', type: 'subclass', system: { identifier: 'draconic', classIdentifier: 'sorcerer', advancement: {
        a: { type: 'Trait', level: 6, title: 'Elemental Affinity', configuration: { mode: 'default', grants: [], choices: [{ count: 1, pool: ['dr:acid', 'dr:fire'] }] }, value: { chosen: ['dr:fire'] } },
      } } },
    ), dbSub);
    const bag = char.classes[0].choices;
    const key = Object.keys(bag).find((k) => k.includes('elemental affinity'));
    expect(bag[key]).toEqual({ kind: 'resist', picks: ['fire'] });
  });

  it('lê o talento de um ItemChoice de feat no item de subclasse (Champion @7)', () => {
    const char = foundryToCharacter(actor(
      { _id: 'c1', name: 'Fighter', type: 'class', system: { identifier: 'fighter', levels: 7, advancement: {} } },
      { _id: 's1', name: 'Champion', type: 'subclass', system: { identifier: 'champion', classIdentifier: 'fighter', advancement: {
        a: {
          type: 'ItemChoice', title: 'Additional Fighting Style',
          configuration: { type: 'feat', choices: { 7: { count: 1 } }, pool: [] },
          value: { added: { 7: { f1: 'Compendium.dnd5e.feats24.Item.phbfstGreatWeapo' } } },
        },
      } } },
      [{ _id: 'f1', name: 'Great Weapon Fighting', type: 'feat', system: { type: { value: 'feat', subtype: 'fightingStyle' }, source: { custom: '' } } }],
    ), dbSub);
    const bag = char.classes[0].choices;
    const key = Object.keys(bag).find((k) => k.includes('additional fighting style'));
    expect(bag[key]?.picks?.[0]).toMatch(/^Great Weapon Fighting/);
  });
});

describe('the character id in the export (DDL-0359)', () => {
  it('reads the id an exported actor carries, and a backup id', () => {
    expect(builderIdOf({ type: 'character', system: {}, items: [], flags: { builder5e: { id: 'abc' } } })).toBe('abc');
    expect(builderIdOf({ type: 'character', system: {}, items: [] })).toBeNull();
    expect(builderIdOf({ id: 'old', schemaVersion: 1 })).toBe('old');
    expect(builderIdOf(null)).toBeNull();
  });
});

describe('o atributo de conjuração de uma espécie que só concede magias fixas', () => {
  it('a linhagem do Tiefling (premade Morthos) recupera o atributo do item da magia, e a magia tem ataque e CD', () => {
    const actor = {
      name: 'Morthos',
      type: 'character',
      system: { abilities: { str: { value: 8 }, dex: { value: 14 }, con: { value: 14 }, int: { value: 10 }, wis: { value: 12 }, cha: { value: 17 } } },
      items: [
        { _id: 'RACE0000000000001', name: 'Tiefling, Infernal', type: 'race', system: { identifier: 'tiefling-infernal', source: { rules: '2024' }, advancement: {} } },
        { _id: 'SPELLFIREBOLT001', name: 'Fire Bolt', type: 'spell', system: { ability: 'cha', method: 'spell', prepared: 2, level: 0, source: { rules: '2024' } } },
      ],
    };
    const ch = foundryToCharacter(actor, srd);
    const pick = Object.values(ch.species.choices).find((c) => c.kind === 'spellAbility');
    expect(pick?.picks).toEqual(['cha']);
    const origin = deriveFromDb(ch, srd).spellcasting.origins.find((o) => o.kind === 'race');
    expect(origin.ability).toBe('cha');
    expect(origin.attackBonus).not.toBeNull();
    expect(origin.saveDc).not.toBeNull();
  });
});
