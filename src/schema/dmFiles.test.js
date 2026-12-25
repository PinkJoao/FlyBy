// =============================================================================
// dmFiles.test: testes dos arquivos do mestre e da mudança de campanha
// =============================================================================
// O QUE FAZ
//   Prova que o arquivo de uma aventura e o de uma campanha voltam com ids novos e tudo apontando para o lugar certo, que uma aventura
//   antiga se separa sem perder nada (schema/campaign.js), e que mudar de campanha une os jogadores e leva os NPCs.
//
// FUNÇÕES
//   npcScene(adventureId, npcId): uma cena com um NPC. play(sceneId, ...keys): o histórico de uma cena que cita estas chaves.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createAdventure, createNpc, createPlayer, createScene, createSecret } from './adventure';
import { createCampaign, joinParty, splitAdventure } from './campaign';
import { adventureFile, campaignFile, copyAdventureFile, copyCampaignFile, movedAdventure } from './dmFiles';

const npcScene = (adventureId, npcId) => ({ ...createScene(adventureId, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npcId }] });
const play = (sceneId, ...keys) => ({ sceneId, version: 1, baseline: { members: {}, initiative: {}, combat: { on: false } }, cursor: 1, events: [{ id: 'e1', kind: 'note', label: 'x', ops: [], payload: { players: keys } }] });

describe('the adventure file', () => {
  it('copies an adventure file with new ids and remapped NPCs', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const scene = { ...createScene(adv.id, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npc.id }, { kind: 'npc', ref: 'gone' }, { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }] };
    const copy = copyAdventureFile(adventureFile(adv, [scene], [npc]));
    expect(copy.adventure.id).not.toBe(adv.id);
    expect(copy.adventure.name).toBe('Keep');
    expect(copy.npcs[0].adventureId).toBe(copy.adventure.id);
    expect(copy.scenes[0].adventureId).toBe(copy.adventure.id);
    expect(copy.scenes[0].participants).toEqual([{ kind: 'npc', ref: copy.npcs[0].id }, { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }]);
  });

  it('remaps who tells a secret, and drops an NPC that did not come (DDL-0399)', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const secrets = [`n:${npc.id}`, 'n:gone', 'm:Ogre|XMM'].map((from) => ({ ...createSecret({ way: 'person' }), from }));
    const copy = copyAdventureFile(adventureFile(adv, [{ ...createScene(adv.id), secrets }], [npc]));
    expect(copy.scenes[0].secrets.map((x) => x.from)).toEqual([`n:${copy.npcs[0].id}`, null, 'm:Ogre|XMM']);
  });

  it('carries the history of the scenes with the new scene and NPC ids (DDL-0380)', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const scene = { ...createScene(adv.id, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npc.id }] };
    const key = `n:${npc.id}#1`;
    const play = { sceneId: scene.id, version: 1, baseline: { members: {}, initiative: {}, combat: { on: false } }, cursor: 1,
      events: [{ id: 'e1', kind: 'damage', label: 'Sildar takes damage', ops: [{ op: 'hp', member: key, damage: 3 }], payload: { targets: [key] } }] };
    const orphan = { ...play, sceneId: 'gone' };
    const copy = copyAdventureFile(adventureFile(adv, [scene], [npc], [play, orphan]));
    expect(copy.plays).toHaveLength(1);
    const moved = `n:${copy.npcs[0].id}#1`;
    expect(copy.plays[0].sceneId).toBe(copy.scenes[0].id);
    expect(copy.plays[0].events[0].ops[0].member).toBe(moved);
    expect(copy.plays[0].events[0].payload.targets).toEqual([moved]);
    expect(adventureFile(adv, [scene], [npc]).plays).toBeUndefined();
    expect(copyAdventureFile(adventureFile(adv, [scene], [npc])).plays).toEqual([]);
  });

  it('refuses a file that is not an adventure', () => {
    expect(() => copyAdventureFile({ type: 'character' })).toThrow();
  });

  it('goes to a new campaign, or into one without its strangers (DDL-0454)', () => {
    const party = [createPlayer({ name: 'Aria', level: 5 }), createPlayer({ name: 'Bram' })];
    const file = adventureFile({ ...createAdventure({ name: 'Keep' }), party }, [], []);
    const alone = copyAdventureFile(file);
    expect(alone.campaign).toMatchObject({ name: 'Keep', party });
    expect(alone.adventure).toMatchObject({ campaignId: alone.campaign.id, party: [] });
    const mine = { ...createCampaign({ name: 'Mine' }), party: [createPlayer({ name: 'aria', level: 6 })] };
    const sc = createScene(file.adventure.id);
    const joined = copyAdventureFile({ ...file, scenes: [sc], plays: [play(sc.id, `p:${party[0].id}`)] }, { campaign: mine });
    expect(joined.campaign).toMatchObject({ id: mine.id, name: 'Mine', party: [{ name: 'aria', level: 6 }] });
    expect(joined.campaign.party).toHaveLength(1);
    expect(joined.plays[0].events[0].payload.players).toEqual([`p:${mine.party[0].id}`]);
  });

  it('reads a file from before the campaigns', () => {
    const file = { kind: 'flyby-adventure', version: 1, adventure: { schemaVersion: 1, id: 'a', name: 'Old', world: 'A valley.', images: ['u'], notes: 'Secret', party: [{ name: 'Aria' }] }, scenes: [], npcs: [] };
    const alone = copyAdventureFile(file);
    expect(alone.campaign).toMatchObject({ name: 'Old', world: 'A valley.', images: ['u'], party: [{ name: 'Aria' }] });
    expect(alone.adventure).toMatchObject({ name: 'Old', story: '', images: [], notes: 'Secret' });
    expect(copyAdventureFile(file, { campaign: createCampaign() }).adventure).toMatchObject({ story: 'A valley.', images: ['u'] });
  });
});

describe('the campaign', () => {
  it('splits an adventure from before, keeping the id (DDL-0454)', () => {
    const { campaign, adventure } = splitAdventure({ id: 'a', name: 'Ogre Bridge', cover: 'c', world: 'A river valley.', images: ['u'], notes: 'They owe the toll.', party: [{ id: 'p', name: 'Aria', level: 5 }], monsters: [{ name: 'Ogre', source: 'XMM' }] });
    expect(campaign).toMatchObject({ id: 'a', name: 'Ogre Bridge', cover: 'c', world: 'A river valley.', images: ['u'], notes: '', party: [{ id: 'p', name: 'Aria', level: 5 }] });
    expect(adventure).toMatchObject({ id: 'a', campaignId: 'a', name: 'Ogre Bridge', cover: 'c', story: '', images: [], notes: 'They owe the toll.', monsters: [{ name: 'Ogre', source: 'XMM' }] });
  });

  it('joins the same player once, by the character, the id or the name', () => {
    const mine = [{ id: '1', name: 'Aria', level: 5 }, { id: '2', name: 'Bram', level: 5, characterId: 'cb' }];
    const res = joinParty(mine, [{ id: '9', name: ' aria', level: 3, characterId: 'ca', img: 'i' }, { id: '8', name: 'Other', level: 2, characterId: 'cb' }, { id: '7', name: 'Cora', level: 1 }]);
    expect(res.party.map((p) => p.name)).toEqual(['Aria', 'Bram', 'Cora']);
    expect(res.party[0]).toMatchObject({ id: '1', level: 5, characterId: 'ca', img: 'i' });
    expect(Object.fromEntries(res.ids)).toEqual({ 9: '1', 8: '2', 7: '7' });
    expect(joinParty(mine, [{ id: '7', name: 'Cora', level: 1 }], { all: false }).party).toEqual(mine);
  });

  it('comes back from its file with every reference moved', () => {
    const c = { ...createCampaign({ name: 'Long road' }), party: [createPlayer({ name: 'Aria' })] };
    const boss = { ...createNpc('', { name: 'Mira' }), campaignId: c.id };
    const adv = (name) => {
      const a = { ...createAdventure({ name, campaignId: c.id }), party: c.party };
      const sc = { ...npcScene(a.id, boss.id), secrets: [{ ...createSecret({ way: 'person' }), from: `n:${boss.id}` }] };
      return adventureFile(a, [sc], [createNpc(a.id, { name: 'Local' })], [play(sc.id, `n:${boss.id}#1`, `p:${c.party[0].id}`)]);
    };
    const { campaign, npcs, parts } = copyCampaignFile(campaignFile(c, [boss], [adv('One'), adv('Two')]));
    expect(campaign.id).not.toBe(c.id);
    expect(npcs).toEqual([expect.objectContaining({ name: 'Mira', campaignId: campaign.id, adventureId: '' })]);
    expect(parts.map((p) => p.adventure.name)).toEqual(['One', 'Two']);
    expect(parts[0].adventure.createdAt < parts[1].adventure.createdAt).toBe(true);
    for (const p of parts) {
      expect(p.adventure.campaignId).toBe(campaign.id);
      expect(p.scenes[0].participants[0].ref).toBe(npcs[0].id);
      expect(p.scenes[0].secrets[0].from).toBe(`n:${npcs[0].id}`);
      expect(p.npcs[0]).toMatchObject({ name: 'Local', adventureId: p.adventure.id, campaignId: null });
      expect(p.plays[0].events[0].payload.players).toEqual([`n:${npcs[0].id}#1`, `p:${campaign.party[0].id}`]);
    }
    expect(() => copyCampaignFile({ kind: 'flyby-adventure' })).toThrow();
  });

  it('moves an adventure: the last one takes the campaign with it, another takes copies', () => {
    const from = { ...createCampaign({ name: 'Old' }), world: 'A valley.', images: ['a'], cover: 'c', party: [createPlayer({ name: 'Aria' }), createPlayer({ name: 'Cora' })] };
    const to = { ...createCampaign({ name: 'New' }), world: 'A coast.', images: ['b'], party: [createPlayer({ name: 'Aria', level: 4 })] };
    const adventure = createAdventure({ name: 'One', campaignId: from.id });
    const [boss, idle] = ['Mira', 'Idle'].map((name) => ({ ...createNpc('', { name }), campaignId: from.id }));
    const own = createNpc(adventure.id, { name: 'Local' });
    const scenes = [{ ...npcScene(adventure.id, boss.id), participants: [{ kind: 'npc', ref: boss.id }, { kind: 'npc', ref: own.id }] }];
    const plays = [play(scenes[0].id, `p:${from.party[0].id}`, `n:${boss.id}#1`)];
    const opts = { adventure, from, to, scenes, npcs: [boss, idle], plays };

    const last = movedAdventure({ ...opts, last: true });
    expect(last.campaign).toMatchObject({ id: to.id, name: 'New', world: 'A coast.\n\nOld\nA valley.', images: ['b', 'a'], cover: 'c' });
    expect(last.campaign.party.map((p) => [p.name, p.level])).toEqual([['Aria', 4], ['Cora', 1]]);
    expect(last.npcs.map((n) => [n.id, n.campaignId])).toEqual([[boss.id, to.id], [idle.id, to.id]]);
    expect(last.scenes[0].participants).toEqual(scenes[0].participants);
    expect(last.plays[0].events[0].payload.players).toEqual([`p:${to.party[0].id}`, `n:${boss.id}#1`]);

    const one = movedAdventure({ ...opts, last: false });
    expect(one.campaign).toMatchObject({ world: 'A coast.', images: ['b'], cover: null });
    expect(one.campaign.party).toHaveLength(1);
    expect(one.npcs).toEqual([expect.objectContaining({ name: 'Mira', adventureId: adventure.id, campaignId: null })]);
    expect(one.npcs[0].id).not.toBe(boss.id);
    expect(one.scenes[0].participants.map((p) => p.ref)).toEqual([one.npcs[0].id, own.id]);
    expect(one.plays[0].events[0].payload.players[1]).toBe(`n:${one.npcs[0].id}#1`);
  });
});
