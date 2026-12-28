// =============================================================================
// condition: a entity das condições, status e doenças (o "Add condition" do jogo)
// =============================================================================
// O QUE FAZ
//   Lista as condições (Poisoned, Prone...), os status (Concentration, Surprised,
//   Bloodied) e as doenças (Sewer Plague...) do `conditionsdiseases.json`, na
//   edição mais nova, para o painel seletor do card de condições do play mode.
//  Filtro por tipo e por fonte; a prévia é o texto da regra. A
//   ordem padrão é por tipo (status, condições, doenças); a outra é o nome.
//
// FUNÇÕES
//   (nenhuma de topo: a entity é um objeto)
//
// DECISÕES E ARMADILHAS
//   - O tipo vai num campo próprio (`__kind`) da cópia da entrada: as três listas
//     do arquivo não dizem o tipo em cada item.
//   - Burning, Suffocation, Dehydration e Malnutrition vêm do `trapshazards.json`: são perigos, mas ficam em alguém.
//   - A ordem por tipo é a `naturalSort` (o botão abre com ela) e segue a ordem
//     de KINDS: o status (Concentration, Surprised) é o que mais se procura na
//     mesa, e as doenças são raras. Dentro do tipo, o nome.
//   - A lista é calculada uma vez por db (KIND_CACHE): o seletor chama `list` a
//     cada render, e cópias novas a cada vez quebrariam o cache dos cards.
// -----------------------------------------------------------------------------

import { plainWindow } from '../plainWindow';
import { latestOnly } from '../reprints';
import { conditionIcon } from '../../components/common/conditionIcon';

const KINDS = [
  ['status', 'Status'],
  ['condition', 'Condition'],
  ['hazard', 'Hazard'],
  ['disease', 'Disease'],
];

/** Os perigos do ambiente que ficam numa criatura, e não num lugar. */
const ON_SOMEONE = ['Burning', 'Suffocation', 'Dehydration', 'Malnutrition'];

const KIND_RANK = Object.fromEntries(KINDS.map(([, label], i) => [label, i]));

const KIND_CACHE = new WeakMap();

const conditionEntity = {
  type: 'condition',
  title: 'Condition',

  list: (db) => {
    if (!db) return [];
    if (!KIND_CACHE.has(db)) {
      KIND_CACHE.set(db, KINDS.flatMap(([key, label]) =>
        latestOnly(key === 'hazard' ? (db.trapshazards?.hazard ?? []).filter((h) => ON_SOMEONE.includes(h.name)) : db.conditionsdiseases?.[key] ?? []).map((c) => ({ ...c, __kind: label }))));
    }
    return KIND_CACHE.get(db);
  },

  naturalSort: {
    value: 'type',
    label: 'Type',
    defaultDir: 'asc',
    dirLabels: ['Status first', 'Diseases first'],
    keyOf: (c) => KIND_RANK[c.__kind],
  },

  idOf: (c) => `${c.__kind}:${c.name}|${c.source}`,

  precompute: (c) => ({
    searchText: `${c.name} ${c.__kind} ${c.source}`.toLowerCase(),
    filterValues: { kind: [c.__kind], source: [c.source].filter(Boolean) },
  }),

  shelf: { of: (c) => c.__kind, order: KINDS.map(([, label]) => label), sort: 'type' },

  icon: (c) => conditionIcon(c.name.toLowerCase()),

  filters: [
    { id: 'kind', header: 'Type', derive: true },
    { id: 'source', header: 'Source', derive: true },
  ],

  meta: (c) => [{ label: 'Type', value: c.__kind }],

  window: plainWindow((c) => c.__kind, ['Type']),

  card: (c) => ({
    title: c.name,
    subtitle: c.source,
    badges: [c.__kind],
  }),
};

export default conditionEntity;
