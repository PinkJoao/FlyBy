// =============================================================================
// rowModel.test: a linha, as prateleiras e a busca do painel, sobre o SRD embutido
// =============================================================================
// O QUE FAZ
//   Prova o que o painel único mostra (DDL-0495): as etiquetas de uma opção, a frase de toda opção do SRD, os filtros à mão que existem de verdade,
//   as prateleiras (as fechadas por pré-requisito por último), a busca que põe o nome antes do texto, os itens com as variantes juntas e a loja. E o
//   carrossel sobre o pacote embutido, que não tem arte: toda classe, espécie e subclasse tem resumo e ícone.
//
// FUNÇÕES
//   itemsOf(entity): os itens como o usePanelItems os monta.
//
// DECISÕES E ARMADILHAS
//   - Lê o srdBundle.json commitado, o mesmo que o app carrega na fonte SRD.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import models from '../dev/playModels.json';
import { deriveFromDb } from '../engine/resolve';
import { cardTags } from './cardTags';
import backgroundEntity from './entities/background';
import classEntity from './entities/class';
import conditionEntity from './entities/condition';
import { makeFeatEntity } from './entities/feat';
import itemEntity from './entities/item';
import joinedItemEntity, { variantsOf } from './entities/joinedItem';
import languageEntity from './entities/language';
import { makeOptionalFeatureEntity } from './entities/optionalfeature';
import raceEntity from './entities/race';
import skillEntity from './entities/skill';
import spellEntity from './entities/spell';
import { makeSubclassEntity } from './entities/subclass';
import toolEntity from './entities/tool';
import weaponEntity from './entities/weapon';
import { deriveOptions } from './filterModel';
import { factsIn, isFolded, LOCKED, rowOf, shelvesOf, shownOf } from './rowModel';
import { makeShopEntity } from './shopEntity';

const itemsOf = (entity) => entity.list(bundle).map((raw) => ({ id: entity.idOf(raw), raw, ...entity.precompute(raw, bundle) }));
const wizard = Object.values(models.characters ?? models).find((c) => c.classes?.[0]?.classId === 'wizard');
const shop = makeShopEntity(bundle, { character: { ...wizard, currency: { gp: 10 } }, derived: deriveFromDb(wizard, bundle) });

const entities = [
  classEntity, raceEntity, itemEntity, joinedItemEntity, shop, spellEntity, skillEntity, toolEntity, languageEntity, weaponEntity, conditionEntity, backgroundEntity,
  makeSubclassEntity('wizard'), makeFeatEntity(['O', 'G', 'FS', 'EB']), makeOptionalFeatureEntity(['EI'], 'Eldritch Invocations'),
];

describe('a linha', () => {
  it('as etiquetas: raridade, pré-requisitos, badges, com o tom de cada', () => {
    const tags = cardTags({
      rarity: { label: 'Rare', color: 'var(--rarity-rare)' },
      prereqs: [{ text: 'Level 4+', status: 'bad' }],
      badges: ['Origin', { text: 'Martial', tone: 'red' }],
    });
    expect(tags.map((t) => t.text)).toEqual(['Rare', 'Level 4+', 'Origin', 'Martial']);
    expect(tags.map((t) => t.tone)).toEqual(['neutral', 'danger', 'accent', 'danger']);
  });

  for (const entity of entities) {
    it(`${entity.type}: toda opção tem nome e desenho, e os filtros à mão existem`, () => {
      const items = itemsOf(entity);
      expect(items.length).toBeGreaterThan(0);
      let mute = 0;
      for (const item of items) {
        const row = rowOf(item, entity, bundle);
        expect(row.title).toBeTruthy();
        expect(row.thumb.icon || row.thumb.src, row.title).toBeTruthy();
        expect(`${row.line} ${row.facts.map((f) => f.text).join(' ')}`, row.title).not.toMatch(/\{@|undefined|\[object/);
        if (!row.line) mute += 1;
      }
      expect(mute / items.length).toBeLessThan(0.1);
      for (const [id, value] of entity.quick ?? []) {
        const filter = entity.filters.find((f) => f.id === id);
        const known = filter.derive ? deriveOptions(items, id) : filter.options.map((o) => o.value ?? o);
        expect(known, `${id}: ${value}`).toContain(value);
      }
    });
  }
});

describe('as prateleiras', () => {
  const spells = itemsOf(spellEntity);

  it('as magias saem por círculo, e a linha não repete o que a prateleira diz', () => {
    const shelves = shelvesOf(spells, spellEntity, { db: bundle });
    expect(shelves.slice(0, 2).map((s) => s.label)).toEqual(['Cantrips', '1st Level']);
    expect(shelves.flatMap((s) => s.items)).toHaveLength(spells.length);
    const cantrip = shelves[0].items[0];
    expect(factsIn(rowOf(cantrip, spellEntity, bundle), shelves[0]).map((f) => f.text)).not.toContain('Cantrip');
  });

  it('o que ainda não abre fica por último, fechado, e conta como mostrado só quando aberto', () => {
    const locked = (raw) => raw.level > 1;
    const shelves = shelvesOf(spells, spellEntity, { db: bundle, locked });
    const last = shelves.at(-1);
    expect(last.key).toBe(LOCKED);
    expect(last.items.every((it) => it.raw.level > 1)).toBe(true);
    expect(isFolded(last, {})).toBe(true);
    expect(isFolded(last, { [LOCKED]: false })).toBe(false);
    expect(shownOf(shelves, { limit: 9999, folds: {}, searching: false }).at(-1).shown).toEqual([]);
    expect(shownOf(shelves, { limit: 5, folds: {}, searching: false }).reduce((n, s) => n + s.shown.length, 0)).toBe(5);
  });

  it('a busca põe o nome exato antes do que só fala dele', () => {
    const items = itemsOf(itemEntity).filter((it) => it.searchText.includes('shield'));
    const shelves = shelvesOf(items, itemEntity, { db: bundle, query: 'shield' });
    expect(shelves[0].label).toBe('Best matches');
    expect(shelves[0].items[0].raw.name).toBe('Shield');
  });
});

describe('os itens juntados e a loja', () => {
  const list = joinedItemEntity.list(bundle);
  const weapon = list.find((r) => r.name === '+1 Weapon');

  it('as variantes de um item mágico viram uma linha, e nenhum item some', () => {
    const all = itemEntity.list(bundle);
    expect(list.length).toBeLessThan(all.length);
    expect(list.reduce((n, r) => n + (variantsOf(r)?.length ?? 1), 0)).toBe(all.length);
    expect(variantsOf(weapon).map((v) => v._baseName)).toContain('Longsword');
    expect(joinedItemEntity.precompute(weapon, bundle).searchText).toContain('+1 longsword');
  });

  it('a loja diz o que a bolsa paga e o que se sabe usar, sem esconder nada', () => {
    const of = (name) => list.find((r) => r.name === name);
    expect(shop.precompute(of('Club')).filterValues).toMatchObject({ pay: ['I can pay'], use: ['I know how to use'] });
    expect(shop.precompute(of('Greataxe')).filterValues).toMatchObject({ pay: [], use: [] });
    expect(cardTags(shop.card(of('Greataxe'))).map((t) => t.text)).toContain('Not trained');
    expect(cardTags(shop.card(of('Club'))).map((t) => t.text)).not.toContain('Not trained');
  });
});

describe('carrossel sobre o SRD embutido (sem arte)', () => {
  for (const [label, entity] of [['class', classEntity], ['species', raceEntity], ['subclass', makeSubclassEntity('wizard')]]) {
    it(`${label}: resumo e ícone em toda entrada`, () => {
      for (const raw of entity.list(bundle)) {
        expect(entity.teaser(raw, bundle).length, raw.name).toBeGreaterThan(0);
        expect(entity.icon(raw), raw.name).toMatch(/^(class|origin)/);
      }
    });
  }

  it('a classe do SRD mostra as features dos níveis 1 a 3 (não há descrição)', () => {
    const fighter = classEntity.list(bundle).find((c) => c.name === 'Fighter');
    const lines = classEntity.teaser(fighter, bundle);
    expect(lines[0]).toMatch(/^\{@b Level 1:\} .*Second Wind/);
    expect(lines.some((l) => l.startsWith('{@b Level 3:}'))).toBe(true);
    expect(classEntity.fluff(fighter, bundle)).toBeNull();
  });
});
