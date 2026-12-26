// =============================================================================
// prereq.test: testes dos pré-requisitos
// =============================================================================
// O QUE FAZ
//   O Grappler XPHB (nível 4 E Str 13 OU Dex 13), os critérios incertos, as duas
//   formas de pré-requisito de magia e os checáveis que precisam do db (talento,
//   spellcasting, proficiência, grupos raciais).
//
// FUNÇÕES
//   ctxOf(opts), fighterChar(opts): contexto e personagem de teste.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { prereqContext, prereqStatus, prereqText, evalPrereq } from './prereq';
import { createCharacter } from '../schema/character';

function ctxOf({ scores = {}, level = 1, raceId = null, lineage = null, classes = null, granted = [], db = null } = {}) {
  const c = createCharacter({ name: 'T' });
  Object.assign(c.scores, scores);
  if (classes) c.classes = classes;
  else c.classes[0].level = level;
  if (raceId) c.species = { id: raceId, source: 'XPHB', lineage, choices: {} };
  return prereqContext(c, { db, grantedFeatures: granted });
}

const grappler = {
  prerequisite: [
    { level: 4, ability: [{ str: 13 }] },
    { level: 4, ability: [{ dex: 13 }] },
  ],
};

describe('prereqStatus - sub-raça e linhagem de 2024 (TC-0113)', () => {
  const woodElfMagic = { prerequisite: [{ race: [{ name: 'elf', subrace: 'wood' }] }] };
  const drowHighMagic = { prerequisite: [{ race: [{ name: 'elf', subrace: 'drow' }] }] };
  const ixalan = { prerequisite: [{ race: [{ name: 'Vampire (Ixalan)' }] }] };

  it('a linhagem certa cumpre a sub-raça; a errada e a falta dela, não', () => {
    expect(prereqStatus(woodElfMagic, ctxOf({ raceId: 'elf', lineage: 'Elf; Wood Elf Lineage' }))).toBe('ok');
    expect(prereqStatus(drowHighMagic, ctxOf({ raceId: 'elf', lineage: 'Elf; Drow Lineage' }))).toBe('ok');
    expect(prereqStatus(woodElfMagic, ctxOf({ raceId: 'elf', lineage: 'Elf; High Elf Lineage' }))).toBe('bad');
    expect(prereqStatus(drowHighMagic, ctxOf({ raceId: 'elf', lineage: 'Elf; Wood Elf Lineage' }))).toBe('bad');
    expect(prereqStatus(woodElfMagic, ctxOf({ raceId: 'elf' }))).toBe('bad');
    expect(prereqStatus(woodElfMagic, ctxOf({ raceId: 'dwarf', lineage: 'Wood Elf' }))).toBe('bad');
  });

  it('a linhagem também é grupo: "Vampire (Ixalan)" é a linhagem do Vampire', () => {
    expect(prereqStatus(ixalan, ctxOf({ raceId: 'vampire', lineage: 'Vampire (Ixalan)' }))).toBe('ok');
    expect(prereqStatus(ixalan, ctxOf({ raceId: 'vampire', lineage: 'Vampire (Zendikar)' }))).toBe('bad');
  });
});

describe('prereqStatus - checáveis (nível/atributo/raça)', () => {
  it('ok quando alguma alternativa é satisfeita', () => {
    expect(prereqStatus(grappler, ctxOf({ level: 4, scores: { str: 14 } }))).toBe('ok');
    expect(prereqStatus(grappler, ctxOf({ level: 4, scores: { dex: 13 } }))).toBe('ok');
  });

  it('bad quando nenhuma alternativa é satisfeita', () => {
    expect(prereqStatus(grappler, ctxOf({ level: 4 }))).toBe('bad');
    expect(prereqStatus(grappler, ctxOf({ level: 3, scores: { str: 14 } }))).toBe('bad');
  });

  it('raça: casa pelo id da espécie', () => {
    const feat = { prerequisite: [{ race: [{ name: 'halfling' }] }] };
    expect(prereqStatus(feat, ctxOf({ raceId: 'halfling' }))).toBe('ok');
    expect(prereqStatus(feat, ctxOf({ raceId: 'elf' }))).toBe('bad');
    expect(prereqStatus(feat, ctxOf({}))).toBe('bad');
  });

  it('nível de classe específica (formato objeto)', () => {
    const feat = { prerequisite: [{ level: { level: 2, class: { name: 'Sorcerer' } } }] };
    const withSorc = ctxOf({ classes: [{ classId: 'sorcerer', level: 3, isOriginalClass: true, hitPoints: {}, choices: {} }] });
    expect(prereqStatus(feat, withSorc)).toBe('ok');
    expect(prereqStatus(feat, ctxOf({ level: 5 }))).toBe('bad');
  });

  it('sem pré-requisitos → null', () => {
    expect(prereqStatus({}, ctxOf({}))).toBe(null);
    expect(prereqStatus({ prerequisite: [] }, ctxOf({}))).toBe(null);
  });
});

describe('prereqStatus - não-checáveis e features concedidas', () => {
  it('campanha/background → unknown', () => {
    expect(prereqStatus({ prerequisite: [{ campaign: ['Ravenloft'] }] }, ctxOf({}))).toBe('unknown');
    expect(prereqStatus({ prerequisite: [{ background: [{ name: 'Sage' }] }] }, ctxOf({}))).toBe('unknown');
  });

  it('feature: ok quando concedida pelo contexto (pool de Fighting Style)', () => {
    const fs = { prerequisite: [{ feature: ['Fighting Style'] }] };
    expect(prereqStatus(fs, ctxOf({ granted: ['Fighting Style'] }))).toBe('ok');
    expect(prereqStatus(fs, ctxOf({}))).toBe('unknown');
  });

  it('critério checável FALHO domina o unknown na mesma alternativa', () => {
    const feat = { prerequisite: [{ level: 19, campaign: ['X'] }] };
    expect(prereqStatus(feat, ctxOf({ level: 1 }))).toBe('bad');
    expect(prereqStatus(feat, ctxOf({ level: 20 }))).toBe('unknown');
  });
});

describe('prereqText / evalPrereq - exibição', () => {
  it('gera texto curto legível', () => {
    expect(prereqText(grappler, ctxOf({}))).toBe('Level 4+, Strength 13+ or Level 4+, Dexterity 13+');
    expect(prereqText({ prerequisite: [{ race: [{ name: 'halfling' }] }] }, ctxOf({}))).toBe('Halfling');
  });

  it('pré-requisito de MAGIA nomeia a magia (TC-0041)', () => {
    expect(prereqText({ prerequisite: [{ spell: ['eldritch blast#c'] }] }, ctxOf({}))).toBe('Eldritch Blast cantrip');
    expect(prereqText({ prerequisite: [{ spell: ['hex/curse#x'] }] }, ctxOf({}))).toBe(
      'Hex spell or a warlock feature that curses',
    );
    expect(
      prereqText(
        { prerequisite: [{ spell: [{ choose: 'level=0|class=Warlock', entry: 'a Warlock Cantrip', entrySummary: 'Warlock Cantrip That Deals Damage' }] }] },
        ctxOf({}),
      ),
    ).toBe('Warlock Cantrip That Deals Damage');
  });

  it('expõe status por alternativa', () => {
    const r = evalPrereq(grappler, ctxOf({ level: 4, scores: { dex: 13 } }));
    expect(r.entries.map((e) => e.status)).toEqual(['bad', 'ok']);
    expect(r.status).toBe('ok');
  });
});

const DB = {
  'class-wizard': { class: [{ name: 'Wizard', source: 'XPHB', spellcastingAbility: 'int', casterProgression: 'full' }] },
  'class-fighter': {
    class: [
      {
        name: 'Fighter',
        source: 'XPHB',
        startingProficiencies: { armor: ['light', 'medium', 'heavy', '{@item shield|xphb|shields}'], weapons: ['simple', 'martial'] },
      },
    ],
    subclass: [],
  },
  'class-rogue': {
    class: [
      { name: 'Rogue', source: 'XPHB', startingProficiencies: { armor: ['light'], weapons: ['simple'] } },
    ],
  },
  races: {
    race: [
      { name: 'Halfling', source: 'XPHB', size: ['S'] },
      { name: 'Eladrin', source: 'MPMM', size: ['M'] },
    ],
    subrace: [
      { name: 'Eladrin', raceName: 'Elf', source: 'MTF' },
      { name: 'Shadar-kai', raceName: 'Elf', source: 'MTF' },
    ],
  },
};

function fighterChar({ raceId = null, extraFeat = null } = {}) {
  const c = createCharacter({ name: 'T' });
  c.classes = [{ classId: 'fighter', source: 'XPHB', level: 4, isOriginalClass: true, hitPoints: {}, choices: {} }];
  if (raceId) c.species = { id: raceId, source: 'XPHB', choices: {} };
  if (extraFeat) c.origin.originFeat = { id: extraFeat.split('|')[0], source: extraFeat.split('|')[1], subtype: 'origin', choices: {} };
  return c;
}

describe('checkFeat - depende de outro feat', () => {
  const needsAlert = { prerequisite: [{ feat: ['alert|xphb'] }] };
  it('ok quando o personagem possui o feat', () => {
    const ctx = prereqContext(fighterChar({ extraFeat: 'Alert|XPHB' }), { db: DB });
    expect(prereqStatus(needsAlert, ctx)).toBe('ok');
  });
  it('bad quando não possui', () => {
    expect(prereqStatus(needsAlert, prereqContext(fighterChar(), { db: DB }))).toBe('bad');
  });
  it('variante específica de feat repetível → unknown se possui o feat base', () => {
    const needsVariant = { prerequisite: [{ feat: ['strike of the giants|bgg|strike of the giants (fire strike)'] }] };
    const ctx = prereqContext(fighterChar({ extraFeat: 'Strike of the Giants|BGG' }), { db: DB });
    expect(prereqStatus(needsVariant, ctx)).toBe('unknown');
    expect(prereqStatus(needsVariant, prereqContext(fighterChar(), { db: DB }))).toBe('bad');
  });
});

describe('checkSpellcasting', () => {
  const needsCasting = { prerequisite: [{ spellcasting2020: true }] };
  it('ok com classe conjuradora; bad sem; unknown sem db', () => {
    const wiz = createCharacter({ name: 'W' });
    wiz.classes = [{ classId: 'wizard', source: 'XPHB', level: 1, isOriginalClass: true, hitPoints: {}, choices: {} }];
    expect(prereqStatus(needsCasting, prereqContext(wiz, { db: DB }))).toBe('ok');
    expect(prereqStatus(needsCasting, prereqContext(fighterChar(), { db: DB }))).toBe('bad');
    expect(prereqStatus(needsCasting, prereqContext(fighterChar(), {}))).toBe('unknown');
  });
});

describe('checkProficiency - armadura e arma marcial', () => {
  const needsMedium = { prerequisite: [{ proficiency: [{ armor: 'medium' }] }] };
  const needsMartial = { prerequisite: [{ proficiency: [{ weapon: 'martial' }] }] };
  it('fighter tem tudo; rogue não', () => {
    expect(prereqStatus(needsMedium, prereqContext(fighterChar(), { db: DB }))).toBe('ok');
    expect(prereqStatus(needsMartial, prereqContext(fighterChar(), { db: DB }))).toBe('ok');
    const rogue = createCharacter({ name: 'R' });
    rogue.classes = [{ classId: 'rogue', source: 'XPHB', level: 1, isOriginalClass: true, hitPoints: {}, choices: {} }];
    expect(prereqStatus(needsMedium, prereqContext(rogue, { db: DB }))).toBe('bad');
    expect(prereqStatus(needsMartial, prereqContext(rogue, { db: DB }))).toBe('bad');
  });
  it('shield extraído de token {@item}', () => {
    const needsShield = { prerequisite: [{ proficiency: [{ armor: 'shield' }] }] };
    expect(prereqStatus(needsShield, prereqContext(fighterChar(), { db: DB }))).toBe('ok');
  });
});

describe('checkRace - grupos raciais', () => {
  const needsElf = { prerequisite: [{ race: [{ name: 'elf' }] }] };
  it('eladrin/shadar-kai contam como elf (tabela de subraces)', () => {
    expect(prereqStatus(needsElf, prereqContext(fighterChar({ raceId: 'eladrin' }), { db: DB }))).toBe('ok');
    expect(prereqStatus(needsElf, prereqContext(fighterChar({ raceId: 'shadar-kai' }), { db: DB }))).toBe('ok');
  });
  it('nome composto casa por sufixo: sea elf → elf; half-elf NÃO', () => {
    expect(prereqStatus(needsElf, prereqContext(fighterChar({ raceId: 'sea elf' }), { db: DB }))).toBe('ok');
    expect(prereqStatus(needsElf, prereqContext(fighterChar({ raceId: 'half-elf' }), { db: DB }))).toBe('bad');
  });
  it('sub-raça pedida: elf (high) exige a linhagem no id', () => {
    const needsHigh = { prerequisite: [{ race: [{ name: 'elf', subrace: 'high' }] }] };
    expect(prereqStatus(needsHigh, prereqContext(fighterChar({ raceId: 'high elf' }), { db: DB }))).toBe('ok');
    expect(prereqStatus(needsHigh, prereqContext(fighterChar({ raceId: 'eladrin' }), { db: DB }))).toBe('bad');
  });
  it('"small race" checa o TAMANHO da espécie', () => {
    const small = { prerequisite: [{ race: [{ name: 'small race', displayEntry: 'a Small race' }] }] };
    expect(prereqStatus(small, prereqContext(fighterChar({ raceId: 'halfling' }), { db: DB }))).toBe('ok');
    expect(prereqStatus(small, prereqContext(fighterChar({ raceId: 'eladrin' }), { db: DB }))).toBe('bad');
  });
});

describe('categoria de talento (dragonmarks, DDL-0172)', () => {
  const mark = { name: 'Mark of Healing', source: 'EFA', category: 'D', prerequisite: [{ campaign: ['Eberron'], exclusiveFeatCategory: ['D'] }] };
  const mark2 = { name: 'Mark of Storm', source: 'EFA', category: 'D', prerequisite: [{ campaign: ['Eberron'], exclusiveFeatCategory: ['D'] }] };
  const potent = { name: 'Potent Dragonmark', source: 'EFA', category: 'G', prerequisite: [{ level: 4, featCategory: ['D'] }] };
  const db = { feats: { feat: [mark, mark2, potent, { name: 'Alert', source: 'XPHB', category: 'O' }] } };
  const withOrigin = (id) => {
    const c = createCharacter();
    c.classes = [{ classId: 'fighter', classSource: 'XPHB', level: 4, choices: {} }];
    c.origin = { ...(c.origin ?? {}), originFeat: { id, source: id === 'Alert' ? 'XPHB' : 'EFA', choices: {} } };
    return c;
  };

  it('Potent Dragonmark pede um talento de Dragonmark', () => {
    expect(prereqStatus(potent, prereqContext(withOrigin('Mark of Healing'), { db }))).toBe('ok');
    expect(prereqStatus(potent, prereqContext(withOrigin('Alert'), { db }))).toBe('bad');
    expect(prereqText(potent, prereqContext(withOrigin('Alert'), { db }))).toContain('Dragonmark feat');
  });
  it('só um Dragonmark: o próprio não conta, outro reprova', () => {
    const ctx = prereqContext(withOrigin('Mark of Healing'), { db });
    expect(evalPrereq(mark, ctx).entries[0].text).toContain('No other Dragonmark feat');
    expect(prereqStatus(mark, ctx)).toBe('unknown');
    expect(prereqStatus(mark2, ctx)).toBe('bad');
  });
  it('sem db, a categoria não se resolve', () => {
    expect(prereqStatus(potent, prereqContext(withOrigin('Mark of Healing')))).toBe('unknown');
  });
});

describe('pré-requisitos checáveis na ficha (DDL-0240)', () => {
  const eb = { classId: 'warlock', raw: { name: 'Eldritch Blast', level: 0, damageInflict: ['force'], spellAttack: ['R'] } };
  const thunder = { classId: 'warlock', raw: { name: 'Thunderclap', level: 0, damageInflict: ['thunder'] } };
  const ctx = (knownSpells, extra = {}) => ({ knownSpells, classFeatures: new Set(), grantedFeatures: [], classLevels: {}, ...extra });
  const agonizing = { prerequisite: [{ spell: [{ choose: 'level=0|class=Warlock', entry: 'a Warlock Cantrip That Deals Damage' }] }] };
  const repelling = { prerequisite: [{ spell: [{ choose: 'level=0|class=Warlock|spell attack=m;r;o', entry: 'a Warlock Cantrip That Deals Damage via an Attack Roll' }] }] };

  it('uma cantrip de bruxo com dano (e com ataque, quando pede)', () => {
    expect(prereqStatus(agonizing, ctx([thunder]))).toBe('ok');
    expect(prereqStatus(agonizing, ctx([]))).toBe('bad');
    expect(prereqStatus(repelling, ctx([thunder]))).toBe('bad');
    expect(prereqStatus(repelling, ctx([eb]))).toBe('ok');
  });

  it('"eldritch blast#c" pela magia conhecida; "hex/curse#x" sem o Hex fica para a mesa', () => {
    expect(prereqStatus({ prerequisite: [{ spell: ['eldritch blast#c'] }] }, ctx([eb]))).toBe('ok');
    expect(prereqStatus({ prerequisite: [{ spell: ['eldritch blast#c'] }] }, ctx([thunder]))).toBe('bad');
    expect(prereqStatus({ prerequisite: [{ spell: ['hex/curse#x'] }] }, ctx([thunder]))).toBe('unknown');
  });

  it('a feature de classe alcançada e o nível do "When Gaining the Level 2 ... Fighting Style"', () => {
    const style = { prerequisite: [{ feature: ['Fighting Style'] }] };
    expect(prereqStatus(style, ctx([], { classFeatures: new Set(['fighting style']) }))).toBe('ok');
    expect(prereqStatus(style, ctx([]))).toBe('bad');
    const blessed = { prerequisite: [{ otherSummary: { entry: 'When Gaining the Level 2 Paladin "Fighting Style" Feature' } }] };
    expect(prereqStatus(blessed, ctx([], { classLevels: { paladin: 2 } }))).toBe('ok');
    expect(prereqStatus(blessed, ctx([], { classLevels: { paladin: 1 } }))).toBe('bad');
  });
});
