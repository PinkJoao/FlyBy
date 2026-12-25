// =============================================================================
// roster.test: testes do roster
// =============================================================================
// FUNÇÕES
//   mk(name, opts): um personagem de teste.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { orderRoster, orderCampaigns, playedAt, primaryClass, shapeOf, stamp } from './roster';

const mk = (name, opts = {}) => ({
  id: name,
  meta: { name, createdAt: opts.createdAt ?? 0 },
  classes: opts.classes ?? [],
});

const wizard5 = mk('Gandalf', { createdAt: 100, classes: [{ classId: 'wizard', level: 5, isOriginalClass: true }] });
const fighter3 = mk('Aragorn', { createdAt: 300, classes: [{ classId: 'fighter', level: 3, isOriginalClass: true }] });
const multiclass = mk('Bilbo', {
  createdAt: 200,
  classes: [
    { classId: 'rogue', level: 2, isOriginalClass: false },
    { classId: 'ranger', level: 4, isOriginalClass: true },
  ],
});
const blank = mk('', { createdAt: 50, classes: [{ classId: '', level: 1, isOriginalClass: true }] });

const all = [wizard5, fighter3, multiclass, blank];

describe('quem jogou por último e quem está ferido (DDL-0480)', () => {
  const seen = { Bilbo: { hp: 4, max: 20, level: 6, at: 900 }, Aragorn: { hp: 0, max: 28, level: 3, at: 500 } };

  it('ordena pela última vez no jogo, e quem nunca jogou pela data dele', () => {
    const [g] = orderRoster(all, { sortBy: 'played', seen });
    expect(g.items.map((c) => c.meta.name)).toEqual(['Bilbo', 'Aragorn', 'Gandalf', '']);
    expect(playedAt(wizard5, seen)).toBe(100);
  });

  it('diz como está quem não está inteiro', () => {
    expect(shapeOf(multiclass, seen.Bilbo)).toEqual({ hp: 4, max: 20, word: 'Bloodied' });
    expect(shapeOf(fighter3, seen.Aragorn).word).toBe('Down');
    expect(shapeOf(fighter3, { hp: 15, max: 28, level: 3 }).word).toBe('Hurt');
  });

  it('cala sem foto, inteiro, ou com a foto de outro nível', () => {
    expect(shapeOf(fighter3, undefined)).toBe(null);
    expect(shapeOf(fighter3, { hp: 28, max: 28, level: 3 })).toBe(null);
    expect(shapeOf(fighter3, { hp: 5, max: 20, level: 2 })).toBe(null);
  });
});

describe('primaryClass', () => {
  it('usa a classe ORIGINAL, não a primeira do array', () => {
    expect(primaryClass(multiclass)).toBe('Ranger');
  });
  it('capitaliza a classe', () => {
    expect(primaryClass(wizard5)).toBe('Wizard');
  });
  it('sem classe → "Unclassed"', () => {
    expect(primaryClass(blank)).toBe('Unclassed');
    expect(primaryClass({ classes: [] })).toBe('Unclassed');
  });
});

describe('orderRoster - ordenação', () => {
  it('por nome (padrão), alfabético', () => {
    const [g] = orderRoster(all, { sortBy: 'name' });
    expect(g.items.map((c) => c.meta.name)).toEqual(['', 'Aragorn', 'Bilbo', 'Gandalf']);
  });

  it('por nível, do maior p/ o menor', () => {
    const [g] = orderRoster(all, { sortBy: 'level' });
    expect(g.items.map((c) => c.meta.name)).toEqual(['Bilbo', 'Gandalf', 'Aragorn', '']);
  });

  it('por criação, mais recente primeiro', () => {
    const [g] = orderRoster(all, { sortBy: 'created' });
    expect(g.items.map((c) => c.meta.createdAt)).toEqual([300, 200, 100, 50]);
  });

  it('reverse inverte a ordenação escolhida', () => {
    const [byLevel] = orderRoster(all, { sortBy: 'level' });
    const [reversed] = orderRoster(all, { sortBy: 'level', reverse: true });
    expect(reversed.items.map((c) => c.id)).toEqual([...byLevel.items].reverse().map((c) => c.id));
  });

  it('por classe, alfabético pela classe principal', () => {
    const [g] = orderRoster(all, { sortBy: 'class' });
    expect(g.items.map((c) => primaryClass(c))).toEqual(['Fighter', 'Ranger', 'Unclassed', 'Wizard']);
  });
});

describe('orderRoster - busca', () => {
  it('filtra por nome (case-insensitive, substring)', () => {
    const [g] = orderRoster(all, { query: 'ara' });
    expect(g.items.map((c) => c.meta.name)).toEqual(['Aragorn']);
  });
  it('sem correspondência → grupo vazio', () => {
    expect(orderRoster(all, { query: 'zzz' })[0].items).toEqual([]);
  });
});

describe('orderRoster - agrupamento', () => {
  it('none → um único grupo sem chave', () => {
    const groups = orderRoster(all, { groupBy: 'none' });
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBeNull();
  });

  it('class → um grupo por classe principal, ordenados', () => {
    const groups = orderRoster(all, { groupBy: 'class' });
    expect(groups.map((g) => g.key)).toEqual(['Fighter', 'Ranger', 'Unclassed', 'Wizard']);
    expect(groups.find((g) => g.key === 'Ranger').items.map((c) => c.meta.name)).toEqual(['Bilbo']);
  });

  it('a busca também vale ao agrupar', () => {
    const groups = orderRoster(all, { groupBy: 'class', query: 'gandalf' });
    expect(groups.map((g) => g.key)).toEqual(['Wizard']);
  });
});

describe('orderRoster - robustez', () => {
  it('lista vazia / indefinida não quebra', () => {
    expect(orderRoster([], {})).toEqual([{ key: null, items: [] }]);
    expect(orderRoster(undefined, {})).toEqual([{ key: null, items: [] }]);
  });
});

describe('dates and campaigns', () => {
  it('sorts by recent with the ISO dates the app saves', () => {
    const old = mk('Old', { createdAt: '2026-01-01T00:00:00.000Z' });
    const neu = mk('New', { createdAt: '2026-11-01T00:00:00.000Z' });
    const [g] = orderRoster([old, neu], { sortBy: 'created' });
    expect(g.items.map((c) => c.meta.name)).toEqual(['New', 'Old']);
  });

  it('reads a missing or broken date as zero', () => {
    expect(stamp(undefined)).toBe(0);
    expect(stamp('nope')).toBe(0);
    expect(stamp(5)).toBe(5);
  });

  it('orders campaigns by recent first and filters by name', () => {
    const a = { name: 'Alpha', updatedAt: '2026-01-01T00:00:00.000Z' };
    const b = { name: 'Beta', updatedAt: '2026-06-01T00:00:00.000Z' };
    const u = { name: '', updatedAt: '2026-03-01T00:00:00.000Z' };
    expect(orderCampaigns([a, b, u]).map((x) => x.name)).toEqual(['Beta', '', 'Alpha']);
    expect(orderCampaigns([a, b], { sortBy: 'name', reverse: true }).map((x) => x.name)).toEqual(['Beta', 'Alpha']);
    expect(orderCampaigns([a, b, u], { query: 'untitled' })).toEqual([u]);
  });
});
