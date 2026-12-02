// =============================================================================
// source: a entity da fonte do turno de um jogador (o modo de combate, CM3, DDL-0390)
// =============================================================================
// O QUE FAZ
//   O que o jogador usou na vez dele, no SelectorPanel de sempre: as magias que atingem outros (salvaguarda, ataque,
//   dano ou condição no dado, ou curadas no TARGET_EFFECTS), as ações da mesa (Grapple, Shove) e as features e opções
//   curadas (Stunning Strike, as manobras), mais "Custom" fixo no topo para preencher à mão (o padrão do campo, DDL-0393). Escolhida, o
//   PlayerComposer se preenche pelo targetEffectsOf (engine/targetEffects.js).
//
// FUNÇÕES
//   targetsOthers(raw): a magia atinge outros (salvaguarda, ataque, dano ou condição no dado, ou curada).
//   prepLine(e): a linha do card ("DEX save, half · fire"), pelo preparo no círculo da magia.
//   sourceOf(e): o que o targetEffectsOf recebe ({ kind: 'spell', raw } ou { kind: 'curated', key }), null para Custom.
//
// DECISÕES E ARMADILHAS
//   - A lista sai do índice do glossário (como a effectSource): as magias com a edição 2024 na frente e a prévia de
//     cada uma. Uma entrada curada acha a prévia no glossário pelo nome (a feature, a manobra); as ações da mesa, que no
//     2024 vivem no Unarmed Strike, mostram a regra do Unarmed Strike.
//   - "Custom" (`kind: 'other'`, o id `source:other`, CUSTOM_SOURCE_ID) é sintética e `pinned` (o Custom dos backgrounds,
//     DDL-0328): fica no topo, fora dos filtros, e é o que o campo mostra sem fonte escolhida.
//   - A lista é guardada por db (LIST_CACHE), como a das condições e a dos efeitos.
// -----------------------------------------------------------------------------

import { glossaryIndexFor } from '../../components/common/glossaryIndex';
import { TARGET_EFFECTS, curatedSources, targetEffectsOf } from '../../engine/targetEffects';

const LIST_CACHE = new WeakMap();
const KIND_LABEL = { spell: 'Spell', action: 'Action', feature: 'Feature', other: 'Custom' };
export const CUSTOM_SOURCE_ID = 'source:other';

/** A magia atinge outros: salvaguarda, ataque, dano ou condição no dado, ou curada. */
export function targetsOthers(raw) {
  return !!(raw?.savingThrow?.length || raw?.spellAttack?.length || raw?.damageInflict?.length || raw?.conditionInflict?.length
    || TARGET_EFFECTS[String(raw?.name ?? '').toLowerCase()]);
}

/** O que o targetEffectsOf recebe, null para Custom. */
export function sourceOf(e) {
  if (e.kind === 'spell') return { kind: 'spell', raw: e.raw };
  if (e.kind === 'curated') return { kind: 'curated', key: e.key };
  return null;
}

/** A linha do card: o jeito, a salvaguarda e os tipos. */
export function prepLine(e) {
  const src = sourceOf(e);
  if (!src) return 'Fill it in by hand';
  const p = targetEffectsOf(src, { casterLevel: 1 });
  const how = p.mode === 'save' && p.save
    ? `${p.save.chooses ? p.save.abilities.map((a) => a.toUpperCase()).join(' or ') : p.save.ability.toUpperCase()} save${p.damage.length ? `, ${p.save.onSave === 'half' ? 'half' : 'none'} on a success` : ''}`
    : { attack: 'Attack', damage: 'Damage', effect: 'Effect' }[p.mode] ?? '';
  const types = p.damage.map((d) => d.type || 'type of choice');
  const marks = p.effects.map((x) => x.name);
  return [how, types.join(' and '), marks.join(', ')].filter(Boolean).join(' · ');
}

const sourceEntity = {
  type: 'source',
  title: 'What was it?',

  list: (db) => {
    if (!db) return [];
    if (!LIST_CACHE.has(db)) {
      const index = glossaryIndexFor(db).entries;
      const spells = index.filter((e) => e.categoryLabel === 'Spell' && e.kind === 'entity' && targetsOthers(e.raw))
        .map((e) => ({ ...e, kind: 'spell', glossary: e, level: e.raw?.level ?? null }));
      const unarmed = index.find((e) => e.name === 'Unarmed Strike' && e.source === 'XPHB') ?? null;
      const curated = curatedSources().map((c) => {
        const found = c.kind === 'feature'
          ? index.find((e) => e.name.toLowerCase() === c.key && e.source === 'XPHB') ?? index.find((e) => e.name.toLowerCase() === c.key)
          : unarmed;
        return {
          id: `source:${c.key}`, name: c.name, source: c.source, subtitle: c.source, searchText: c.key, kind: 'curated', key: c.key,
          categoryLabel: KIND_LABEL[c.kind], glossary: found, level: null,
        };
      });
      const other = { id: CUSTOM_SOURCE_ID, name: 'Custom', source: '', subtitle: '', searchText: 'custom other', kind: 'other', categoryLabel: KIND_LABEL.other, level: null };
      LIST_CACHE.set(db, [other, ...curated, ...spells]);
    }
    return LIST_CACHE.get(db);
  },

  pinned: (e) => e.kind === 'other',

  naturalSort: {
    value: 'kind',
    label: 'Actions first',
    defaultDir: 'asc',
    dirLabels: ['Actions first', 'Spells first'],
    keyOf: (e) => ['Custom', 'Action', 'Feature', 'Spell'].indexOf(e.categoryLabel),
  },

  sorts: [
    { value: 'level', label: 'Spell level', defaultDir: 'asc', keyOf: (e) => e.level },
  ],

  idOf: (e) => e.id,

  precompute: (e) => ({
    searchText: e.searchText,
    filterValues: { category: [e.categoryLabel], level: e.level != null ? [e.level === 0 ? 'Cantrip' : `Level ${e.level}`] : [], source: e.source ? [e.source] : [] },
  }),

  filters: [
    { id: 'category', header: 'Kind', derive: true },
    { id: 'level', header: 'Spell level', derive: true },
    { id: 'source', header: 'Source', derive: true },
  ],

  meta: (e, db) => {
    const g = e.glossary;
    return g?.kind === 'entity' ? (g.entity.meta?.(g.raw, db) ?? []) : [];
  },

  entries: (e, db) => {
    const g = e.glossary;
    if (!g) return [prepLine(e)];
    return g.kind === 'entity' ? (g.entity.entries?.(g.raw, db) ?? g.raw.entries) : g.ruleEntry?.entries;
  },

  fluff: (e, db) => (e.glossary?.kind === 'entity' ? (e.glossary.entity.fluff?.(e.glossary.raw, db) ?? null) : null),

  cardShape: { subtitle: true, meta: 2, tags: 1 },
  card: (e) => ({
    title: e.name,
    subtitle: e.subtitle || e.source,
    meta: prepLine(e),
    badges: [e.categoryLabel],
  }),
};

export default sourceEntity;
