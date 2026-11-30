// =============================================================================
// environment: a entity das condições de uma cena (o FlyBy do mestre, DDL-0381)
// =============================================================================
// O QUE FAZ
//   Lista o que a cena inteira pode ter: a luz e a visão (Bright Light, Dim Light, Darkness, Lightly e Heavily
//   Obscured) e o terreno (Difficult Terrain), das regras do XPHB (`variantrules.json`), e os perigos do ambiente
//   (Extreme Cold, Strong Wind, Heavy Precipitation, Slippery Ice...) do `trapshazards.json`, na edição mais nova,
//   para o "Add condition" do card de condições da cena. Filtro por tipo e por fonte; a prévia é o texto da regra.
//
// FUNÇÕES
//   noteOf(name): a linha curta do que a condição faz na mesa (só as da luz, da visão e do terreno), ou null.
//
// DECISÕES E ARMADILHAS
//   - As regras vêm por uma lista FECHADA de nomes (RULES): o `variantrules.json` tem centenas de regras, e só estas
//     descrevem um lugar. Os perigos vêm todos (o arquivo só tem perigos e armadilhas; as armadilhas ficam fora: são
//     de um ponto, não da cena).
//   - O `trapshazards.json` entrou no manifesto com este passo (DDL-0381). Com o SRD embutido, os 14 perigos que o
//     SRD 5.2 publica chegam quando o pacote for regerado numa cópia do 5etools em dia; até lá, só com a fonte do
//     5e.tools (a lista mostra as regras da luz e do terreno, que já estão no pacote).
//   - A linha curta (NOTES) resume o texto da própria regra (ex.: "You have the Blinded condition while trying to see
//     something in a Heavily Obscured space"); o texto inteiro abre no toque.
//   - A lista é calculada uma vez por db (CACHE), como a das condições.
// -----------------------------------------------------------------------------

import { latestOnly } from '../reprints';

const RULES = ['Bright Light', 'Dim Light', 'Darkness', 'Lightly Obscured', 'Heavily Obscured', 'Difficult Terrain'];
const KIND_OF = { 'Difficult Terrain': 'Terrain' };

const NOTES = {
  'Dim Light': 'Lightly Obscured: Disadvantage on Perception checks to see',
  Darkness: 'Heavily Obscured: Blinded while trying to see into it',
  'Lightly Obscured': 'Disadvantage on Wisdom (Perception) checks to see',
  'Heavily Obscured': 'Blinded while trying to see something in it',
  'Difficult Terrain': 'Every foot of movement costs 1 extra foot',
};

const KINDS = ['Light and vision', 'Terrain', 'Hazard'];
const KIND_RANK = Object.fromEntries(KINDS.map((k, i) => [k, i]));
const CACHE = new WeakMap();

/** A linha curta do que a condição faz na mesa, ou null. */
export const noteOf = (name) => NOTES[name] ?? null;

const environmentEntity = {
  type: 'environment',
  title: 'Scene condition',

  list: (db) => {
    if (!db) return [];
    if (!CACHE.has(db)) {
      const rules = latestOnly(db.variantrules?.variantrule ?? [])
        .filter((r) => RULES.includes(r.name))
        .map((r) => ({ ...r, __kind: KIND_OF[r.name] ?? 'Light and vision' }));
      const hazards = latestOnly(db.trapshazards?.hazard ?? []).map((h) => ({ ...h, __kind: 'Hazard' }));
      CACHE.set(db, [...rules, ...hazards]);
    }
    return CACHE.get(db);
  },

  naturalSort: {
    value: 'type',
    label: 'Type',
    defaultDir: 'asc',
    dirLabels: ['Light first', 'Hazards first'],
    keyOf: (c) => KIND_RANK[c.__kind] * 100 + Math.max(0, RULES.indexOf(c.name)),
  },

  idOf: (c) => `${c.__kind}:${c.name}|${c.source}`,

  precompute: (c) => ({
    searchText: `${c.name} ${c.__kind} ${c.source}`.toLowerCase(),
    filterValues: { kind: [c.__kind], source: [c.source].filter(Boolean) },
  }),

  filters: [
    { id: 'kind', header: 'Type', derive: true },
    { id: 'source', header: 'Source', derive: true },
  ],

  meta: (c) => [{ label: 'Type', value: c.__kind }],

  cardShape: { subtitle: true, tags: 1 },
  card: (c) => ({
    title: c.name,
    subtitle: c.source,
    badges: [c.__kind],
  }),
};

export default environmentEntity;
