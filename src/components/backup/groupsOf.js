// =============================================================================
// groupsOf: o que há para exportar, e as frases das janelas Export e Import
// =============================================================================
// O QUE FAZ
//   Transforma as listas do app nos grupos do PickGroups, e conta em palavras o que foi ("3 characters and 1 campaign").
//
// FUNÇÕES
//   many(n, one): "2 campaigns".
//   exportGroups({ characters, campaigns, adventures, creatures, source }): os grupos com algo dentro. As chaves são "grupo:id".
//   splitKeys(picked): as chaves marcadas de volta em ids por grupo.
//   tell(counts): a frase; `counts` é { characters: 3, ... }.
// -----------------------------------------------------------------------------

import { describeSource } from '../../data/dataSource';
import { characterLine, GROUPS } from '../../schema/backup';

export const LABELS = { characters: 'Characters', campaigns: 'Campaigns', creatures: 'My creatures', settings: 'Settings' };
const ONE = { characters: 'character', campaigns: 'campaign', creatures: 'creature' };

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** O que há neste aparelho, por grupo. */
export function exportGroups({ characters, campaigns, adventures, creatures, source }) {
  const lists = {
    characters: characters.map((c) => ({ id: c.id, name: c.meta.name || 'Unnamed', sub: characterLine(c) })),
    campaigns: campaigns.map((c) => ({ id: c.id, name: c.name || 'Untitled campaign', sub: many(adventures.filter((a) => a.campaignId === c.id).length, 'adventure') })),
    creatures: creatures.map((c) => ({ id: c.id, name: c.name, sub: c.base ? `Based on ${c.base.name}` : '' })),
    settings: [
      { id: 'preferences', name: 'Preferences', sub: 'Theme, dice, guide and the other choices in Settings' },
      ...(source?.kind === 'url' ? [{ id: 'source', name: 'Game data source', sub: describeSource(source) }] : []),
    ],
  };
  return GROUPS.filter((g) => lists[g].length).map((g) => ({ id: g, label: LABELS[g], items: lists[g].map((x) => ({ ...x, key: `${g}:${x.id}` })) }));
}

/** As chaves marcadas, em ids por grupo. */
export function splitKeys(picked) {
  const out = Object.fromEntries(GROUPS.map((g) => [g, []]));
  for (const key of picked) {
    const at = key.indexOf(':');
    out[key.slice(0, at)].push(key.slice(at + 1));
  }
  return out;
}

/** "3 characters, 1 campaign and your settings". */
export function tell(counts) {
  const words = [...['characters', 'campaigns', 'creatures'].filter((g) => counts[g]).map((g) => many(counts[g], ONE[g])), ...(counts.settings ? ['your settings'] : [])];
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? 'Nothing';
}
