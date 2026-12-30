// =============================================================================
// moved.test: as tabelas do endereço antigo, lidas pelo Import
// =============================================================================
// O QUE FAZ
//   Confere que cada linha cai na coisa certa: o jogo na ficha dele, cenas e NPCs na aventura, o NPC da campanha na campanha, e a
//   aventura sem campanha numa com o mesmo id.
// -----------------------------------------------------------------------------

import { expect, it } from 'vitest';
import { itemsOf } from './backup';
import { MOVE_FILE } from './moved';

const raw = {
  kind: MOVE_FILE,
  tables: {
    characters: [{ id: 'c1', meta: { name: 'Aria' }, classes: [] }, { id: 'c2', meta: { name: 'Bram' }, classes: [] }],
    play: [{ characterId: 'c2', events: [] }],
    campaigns: [{ id: 'k1', name: 'Valley' }],
    adventures: [{ id: 'a1', campaignId: 'k1', name: 'One' }, { id: 'a2', name: 'Loose' }, { id: 'a3', campaignId: 'gone', name: 'Orphan' }],
    npcs: [{ id: 'n1', campaignId: 'k1', name: 'Mira' }, { id: 'n2', adventureId: 'a1', name: 'Tolk' }],
    scenes: [{ id: 's1', adventureId: 'a1' }, { id: 's2', adventureId: 'a2' }],
    scenePlay: [{ sceneId: 's2', events: [] }],
    creatures: [{ id: 'w', name: 'Wolf', base: { name: 'Wolf', source: 'XMM' } }],
    kv: [{ key: 'dataSource', value: { kind: 'srd' } }],
  },
  local: { 'builder5e:settings': '{"theme":"paper"}', 'flyby:tutorial': 'broken' },
};

it('cada linha cai na coisa certa', () => {
  const items = itemsOf(raw);
  expect(items.map((x) => x.key)).toEqual(['characters:c1', 'characters:c2', 'campaigns:k1', 'campaigns:a2', 'campaigns:a3', 'creatures:w', 'settings:preferences', 'settings:source']);
  const at = (key) => items.find((x) => x.key === key).data;
  expect([at('characters:c1').play, at('characters:c2').play.characterId]).toEqual([undefined, 'c2']);
  const [one] = at('campaigns:k1').adventures;
  expect([at('campaigns:k1').npcs[0].id, one.npcs[0].id, one.scenes[0].id, one.plays]).toEqual(['n1', 'n2', 's1', undefined]);
  expect(at('campaigns:a2').adventures[0].plays[0].sceneId).toBe('s2');
  expect(at('settings:preferences').value).toEqual({ settings: { theme: 'paper' }, tutorials: null });
});

it('um aparelho sem nada não traz nada', () => {
  expect(itemsOf({ kind: MOVE_FILE, tables: {}, local: {} })).toEqual([]);
});
