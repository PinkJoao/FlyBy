// =============================================================================
// language: a entity de idioma
// =============================================================================
// O QUE FAZ
//   O dado traz muitas duplicatas (o mesmo idioma em várias fontes): dedup por
//   nome, preferindo XPHB. Filtro por tipo (standard, exotic, rare).
//
// FUNÇÕES
//   cap(s): a primeira letra maiúscula.
// -----------------------------------------------------------------------------

import { plainWindow } from '../plainWindow';
import { latestOnly, dedupeByName } from '../reprints';
import { languageBlurb, plainTags } from '../blurb';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const languageEntity = {
  type: 'language',
  title: 'Language',

  list: (db) => dedupeByName(latestOnly(db?.languages?.language ?? [])),

  idOf: (l) => l.name,

  precompute: (l) => ({
    searchText: `${l.name} ${l.source}`.toLowerCase(),
    filterValues: { type: [l.type ?? 'standard'] },
  }),

  shelf: { of: (l) => cap(l.type ?? 'standard'), order: ['Standard', 'Rare', 'Exotic'] },

  icon: () => 'featTalk',

  filters: [{ id: 'type', header: 'Type', derive: true }],

  meta: (l) => [
    { label: 'Type', value: cap(l.type ?? 'standard') },
    ...(l.script ? [{ label: 'Script', value: l.script }] : []),
    ...(l.typicalSpeakers?.length ? [{ label: 'Spoken by', value: l.typicalSpeakers.map(plainTags).join(', ') }] : []),
    ...(l.origin ? [{ label: 'Origin', value: plainTags(l.origin) }] : []),
  ],

  window: plainWindow((l) => `${cap(l.type ?? 'standard')} language`, ['Type']),

  card: (l) => ({
    title: l.name,
    meta: `${cap(l.type ?? 'standard')} language`,
    text: languageBlurb(l),
    badges: [],
  }),
};

export default languageEntity;
