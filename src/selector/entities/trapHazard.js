// =============================================================================
// trapHazard: a entity das armadilhas e dos perigos de uma cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Lista as armadilhas e os perigos do `trapshazards.json` (Hidden Pit, Poisoned Darts, Falling, Thin Ice...), na
//   edição mais nova, para o "+ From the rules" da aba Hazards da cena. Filtro por tipo e por fonte; a prévia é o texto
//   da entrada, com a salvaguarda e o dano que o texto traz no topo (`hazardRules`).
//
// FUNÇÕES
//   meta(c): as linhas da prévia (o tipo, a salvaguarda e o dano lidos do texto); o resto é a entity, exportada como padrão.
//
// DECISÕES E ARMADILHAS
//   - Irmã da entity environment (as condições da cena), que lista só os perigos: aqui entram também as armadilhas, que
//     são de um ponto e por isso não são condição da cena inteira.
//   - O SRD embutido traz as 8 armadilhas e os 14 perigos do SRD 5.2; a fonte do 5e.tools traz o resto. Um
//     dado sem o arquivo (um cache antigo) deixa a lista vazia, e a aba Hazards diz isso na dica do botão desligado.
//   - A lista é calculada uma vez por db (CACHE).
// -----------------------------------------------------------------------------

import { latestOnly } from '../reprints';
import { hazardRules } from '../../engine/hazards';

const KINDS = ['Trap', 'Hazard'];
const CACHE = new WeakMap();

const meta = (c) => {
  const r = hazardRules(c);
  return [
    { label: 'Type', value: c.__kind },
    ...(r.save ? [{ label: 'Save', value: `DC ${r.save.dc} ${r.save.ability}` }] : []),
    ...(r.damage.length ? [{ label: 'Damage', value: r.damage.map((d) => `${d.formula} ${d.type}`).join(' + ') }] : []),
  ];
};

const trapHazardEntity = {
  type: 'trapHazard',
  title: 'Trap or hazard',

  list: (db) => {
    if (!db) return [];
    if (!CACHE.has(db)) {
      const traps = latestOnly(db.trapshazards?.trap ?? []).map((t) => ({ ...t, __kind: 'Trap' }));
      const hazards = latestOnly(db.trapshazards?.hazard ?? []).map((h) => ({ ...h, __kind: 'Hazard' }));
      CACHE.set(db, [...traps, ...hazards]);
    }
    return CACHE.get(db);
  },

  naturalSort: {
    value: 'type',
    label: 'Type',
    defaultDir: 'asc',
    dirLabels: ['Traps first', 'Hazards first'],
    keyOf: (c) => KINDS.indexOf(c.__kind),
  },

  idOf: (c) => `${c.__kind}:${c.name}|${c.source}`,

  precompute: (c) => ({
    searchText: `${c.name} ${c.__kind} ${c.source}`.toLowerCase(),
    filterValues: { kind: [c.__kind], source: [c.source].filter(Boolean) },
  }),

  shelf: { of: (c) => c.__kind, order: KINDS, sort: 'type' },

  filters: [
    { id: 'kind', header: 'Type', derive: true },
    { id: 'source', header: 'Source', derive: true },
  ],

  meta,

  window: (c) => {
    const r = hazardRules(c);
    const dice = r.damage.map((d) => d.formula).join(' + ');
    return {
      line: [{ text: c.__kind }],
      shown: ['Type', 'Save', 'Damage'],
      tiles: [
        ...(r.save ? [{ key: 'save', value: `DC ${r.save.dc}`, label: `${r.save.ability} save`, how: 'Each creature it reaches rolls 1d20 plus this save against the DC.' }] : []),
        ...(dice ? [{ key: 'damage', value: dice, label: [...new Set(r.damage.map((d) => d.type))].join(', '), tint: String(r.damage[0].type).toLowerCase(), how: 'The first damage of the text. The rule says who takes it, and when.' }] : []),
      ],
    };
  },

  card: (c) => ({
    title: c.name,
    subtitle: c.source,
    badges: [c.__kind],
  }),
};

export default trapHazardEntity;
