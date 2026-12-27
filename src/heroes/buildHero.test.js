// =============================================================================
// buildHero.test: as 48 fichas prontas, conferidas
// =============================================================================
// O QUE FAZ
//   Monta cada herói em cada nível só com o SRD embutido e exige: nada por escolher, magias no limite exato, só conteúdo que existe no SRD,
//   e cada nível contendo o anterior.
//
// FUNÇÕES
//   picksOf(bag), chosen(c): tudo o que foi escolhido, num saco e no personagem.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import licensed from '../data/portraitsLicensed.json';
import { prepareDb } from '../engine/prepareDb';
import { deriveFromDb, resolveFeat, resolveOptionalFeature } from '../engine/resolve';
import { resolveItemObj } from '../engine/items';
import { allSpells } from '../engine/spells';
import { guidancePendencies } from '../components/wizard/guidancePendencies';
import { ICONS } from '../components/common/iconsData';
import { formEligible, wildShapeOf } from '../engine/playForms';
import { buildHero, openQuestions } from './buildHero';
import { HEROES, HERO_LEVELS } from './recipes';

const db = prepareDb(structuredClone(bundle));
const beasts = bundle.bestiary.monster;
const spellNames = new Set(allSpells(db).map((s) => `${s.name}|${s.source}`));
const sheets = HEROES.flatMap((hero) => HERO_LEVELS.map((level) => [`${hero.name} ${level}`, hero, level, buildHero(hero, level, db)]));

/** Todos os picks de um saco, com os de dentro. */
const picksOf = (bag) => Object.values(bag ?? {}).flatMap((e) => [...(e.picks ?? []).map((p) => (typeof p === 'object' ? `${p.ability}+${p.amount}` : p)), ...Object.values(e.sub ?? {}).flatMap(picksOf)]);
const chosen = (c) => [...picksOf(c.species.choices), ...picksOf(c.origin.choices), ...picksOf(c.origin.originFeat?.choices), ...picksOf(c.classes[0].choices), ...c.classes[0].spells.map((s) => s.id)];

describe('as doze receitas', () => {
  it('uma por classe do SRD, com o retrato livre do app', () => {
    expect(new Set(HEROES.map((h) => h.classId)).size).toBe(12);
    const art = new Set(licensed.items.map(([id]) => id));
    for (const h of HEROES) if (h.portrait) expect(art, h.name).toContain(`${h.portrait}.webp`);
  });
  it('três linhas no turno, com desenhos que existem, e o que chega em cada nível', () => {
    for (const h of HEROES) {
      expect(h.turn, h.name).toHaveLength(3);
      for (const [icon] of h.turn) expect(ICONS[icon] ?? null, `${h.name}: ${icon}`).not.toBeNull();
      expect(Object.keys(h.gains).map(Number)).toEqual(HERO_LEVELS);
    }
  });
});

describe.each(sheets)('%s', (_, hero, level, c) => {
  const derived = deriveFromDb(c, db);
  const caster = derived.spellcasting?.origins?.find((o) => o.kind === 'class');

  it('não deixa nada por escolher', () => {
    expect(openQuestions(c, db).map((q) => q.id)).toEqual([]);
    expect(guidancePendencies(db, c, derived)).toMatchObject({ total: 0 });
  });
  it('tem as magias no limite, todas do SRD', () => {
    for (const s of c.classes[0].spells) expect(spellNames, s.id).toContain(`${s.id}|${s.source}`);
    if (!caster) return;
    expect(caster.cantrips).toHaveLength(caster.cantripLimit);
    expect(caster.prepared.filter((s) => s.raw.level > 0)).toHaveLength(caster.prepareLimit);
    expect(derived.spellcasting.overLimit ?? false).toBe(false);
  });
  it('só usa talentos, opções e itens que existem no SRD', () => {
    for (const id of picksOf(c.classes[0].choices).filter((p) => String(p).includes('|XPHB'))) {
      expect(!!resolveFeat(db, id) || !!resolveOptionalFeature(db, id) || spellNames.has(id) || Object.values(hero.answers).includes(id), id).toBe(true);
    }
    expect(c.inventory.length).toBeGreaterThan(2);
    for (const item of hero.kitPicks ?? []) expect(c.inventory.map((i) => i.itemId), item).toContain(item);
    for (const i of c.inventory) expect(resolveItemObj(db, i.itemId, i.source), i.itemId).toBeTruthy();
  });
  it('conhece as formas do Wild Shape que o nível dá, todas permitidas', () => {
    const limits = wildShapeOf(db, c.classes[0]);
    if (!limits) return;
    expect(c.wildShapeForms).toHaveLength(limits.known);
    for (const f of c.wildShapeForms) {
      const beast = beasts.find((m) => m.name === f.name && m.source === f.source);
      expect(formEligible(beast, { types: ['beast'], noSwarm: true }, limits), f.name).toBe(true);
    }
  });
  it('contém o nível anterior', () => {
    const before = HERO_LEVELS[HERO_LEVELS.indexOf(level) - 1];
    if (!before) return;
    const now = chosen(c);
    for (const p of chosen(buildHero(hero, before, db))) expect(now, `${p} no ${before}`).toContain(p);
  });
});
