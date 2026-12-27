// =============================================================================
// backup.test: testes do arquivo do FlyBy com várias coisas
// =============================================================================
// O QUE FAZ
//   Prova que o arquivo leva e devolve cada parte, que ele se divide por grupo ou por coisa, que os outros formatos entram na mesma
//   lista, e que "igual ao daqui" é pelo conteúdo.
//
// FUNÇÕES
//   hero(name), saga(), all(): um personagem, uma campanha com uma aventura, e as partes de um arquivo inteiro.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createAdventure, createNpc, createScene } from './adventure';
import { backupFile, campaignAsIs, fileName, itemsOf, mergeItems, sameContent, splitParts, stampOf } from './backup';
import { createCampaign } from './campaign';
import { createCharacter } from './character';
import { adventureFile, campaignFile } from './dmFiles';
import { createOwn } from './ownCreature';

const hero = (name) => { const c = createCharacter(); return { ...c, meta: { ...c.meta, name } }; };
const saga = () => {
  const campaign = createCampaign({ name: 'Saga' });
  const adventure = createAdventure({ name: 'Keep', campaignId: campaign.id });
  const npc = createNpc(adventure.id, { name: 'Sildar' });
  const scene = { ...createScene(adventure.id, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npc.id }] };
  return campaignFile(campaign, [], [adventureFile(adventure, [scene], [npc])]);
};
const all = () => ({
  characters: [{ character: hero('Ana'), play: { events: [] } }, { character: hero('Beto') }],
  campaigns: [saga()],
  creatures: [createOwn({ name: 'Lobo', base: { name: 'Wolf', source: 'XMM' } })],
  settings: [{ id: 'preferences', value: { settings: { theme: 'dark' } } }],
});

describe('o arquivo de várias coisas', () => {
  it('vai e volta pelo JSON com tudo, na ordem dos grupos', () => {
    const items = itemsOf(JSON.parse(JSON.stringify(backupFile(all()))));
    expect(items.map((x) => [x.group, x.name])).toEqual([['characters', 'Ana'], ['characters', 'Beto'], ['campaigns', 'Saga'], ['creatures', 'Lobo'], ['settings', 'Preferences']]);
    expect(items.every((x) => x.form === 'copy' && x.id)).toBe(true);
  });

  it('se divide num só, um por grupo ou um para cada', () => {
    const parts = all();
    expect(splitParts(parts, 'one').map((x) => x.name)).toEqual(['FlyBy']);
    expect(splitParts(parts, 'group').map((x) => x.name)).toEqual(['FlyBy characters', 'FlyBy campaigns', 'FlyBy creatures', 'FlyBy settings']);
    expect(splitParts(parts, 'each').map((x) => x.name)).toEqual(['Ana', 'Beto', 'Saga', 'Lobo', 'Preferences']);
    expect(splitParts({ characters: [parts.characters[0]] }, 'one')[0].name).toBe('Ana');
  });

  it('dá um nome de arquivo sem acento nem barra', () => {
    expect(fileName('João / o Grande', '2026-12-27')).toBe('Joao-o-Grande-2026-12-27.flyby.json');
    expect(fileName('???', '2026-12-27')).toBe('FlyBy-2026-12-27.flyby.json');
  });

  it('põe os outros formatos na mesma lista, cada coisa uma vez, e ignora o que não conhece', () => {
    const c = hero('Ana');
    const actor = { type: 'character', name: 'Ana', system: {}, items: [], flags: { builder5e: { id: c.id } } };
    const { adventures: [one], ...campaign } = saga();
    const lists = [backupFile({ characters: [{ character: c }] }), actor, { ...campaign, adventures: [] }, one, { foo: 1 }, null].map(itemsOf);
    expect(lists.map((l) => l.length)).toEqual([1, 1, 1, 1, 0, 0]);
    expect(mergeItems(lists).map((x) => x.form)).toEqual(['actor', 'campaign', 'adventure']);
  });

  it('um arquivo estragado não derruba a leitura', () => {
    expect(itemsOf({ kind: 'flyby-backup', characters: 'x', campaigns: [{ campaign: null }, 3], creatures: [{}], settings: [{ id: 'relay', value: {} }] })).toEqual([]);
  });
});

describe('o que já está aqui', () => {
  it('compara pelo conteúdo, sem ligar para a ordem das chaves', () => {
    expect(sameContent({ a: 1, b: { c: [1, 2], d: undefined } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
    expect(sameContent({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
  });

  it('acha a data mais nova, também a do último evento de jogo', () => {
    const character = { meta: { updatedAt: '2026-01-01' } };
    expect(stampOf({ group: 'characters', data: { character } })).toBe('2026-01-01');
    expect(stampOf({ group: 'characters', data: { character, play: { events: [{ at: '2026-02-01' }] } } })).toBe('2026-02-01');
  });

  it('a campanha volta com os ids dela', () => {
    const file = saga();
    const { campaign, parts: [part] } = campaignAsIs(file);
    expect(campaign.id).toBe(file.campaign.id);
    expect(part.adventure).toMatchObject({ id: file.adventures[0].adventure.id, campaignId: campaign.id });
    expect(part.scenes[0].participants[0].ref).toBe(part.npcs[0].id);
  });
});
