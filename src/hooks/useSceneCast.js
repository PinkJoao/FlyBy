// =============================================================================
// useSceneCast: o elenco de uma cena em jogo, com o bloco de cada grupo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   Os grupos da cena (engine/sceneState, sceneGroups) com o que a tela precisa de cada um: o bloco
//   do bestiário (`raw`), o núcleo da criatura (`stats`, engine/creature), o PV máximo, o bônus de
//   iniciativa, as defesas e o XP. Os jogadores vêm sem bloco.
//
// FUNÇÕES
//   useSceneCast(scene, adventure, npcs): { loading, groups, byId, statsOf(group), maxOf(group),
//     bonus, memberName(group, member), target(group, member) }.
//   groupOf(base, raw, ctx): um grupo com o bloco lido (stats, max, ac, bonus, defenses, xp) e a imagem pequena (`art`, { src, icon }).
//   castOf(groups, loading, bestiary): o objeto do elenco sobre uma lista de grupos. Por dentro, dressed(group, view, bestiary): o grupo com o
//     bloco da forma em que o membro está (o Polymorph) e o próprio nome e PV; `blockOf(member, state)` o devolve.
//   soloCast(raw, name, img): o elenco de uma criatura só, para a ficha aberta fora de uma cena.
//
// DECISÕES E ARMADILHAS
//   - Um grupo cujo bloco a fonte atual não tem fica com `raw` null: aparece com o nome, sem PV,
//     e a tela avisa, em vez de sumir.
//   - O nome de um membro leva o número só quando o grupo tem mais de um ("Ogre 2").
//   - O bloco de cada grupo já vem com o patch da aventura (o do NPC ou o do monstro, M5). O NPC feito em
//     branco traz o bloco próprio (`block`), com o nome do NPC.
//   - `statsOf` e `maxOf` aceitam uma unidade da iniciativa (um membro separado) pelo `groupId`.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import useBestiary from './useBestiary';
import { creatureArt, pickCreature } from '../selector/entities/creature';
import { creatureStats } from '../engine/creature';
import { creatureXp } from '../engine/encounterXp';
import { defensesOf, memberLabel, sceneGroups } from '../engine/sceneState';
import { applyCreaturePatch, patchFor } from '../engine/creaturePatch';

/** Um grupo com o bloco lido. */
export function groupOf(base, raw, ctx) {
  const stats = raw ? creatureStats(raw, ctx) : null;
  return {
    ...base,
    ...(raw?.own ? { name: raw.name, notes: base.notes || raw.own.notes } : {}),
    art: creatureArt(raw, base.img),
    raw,
    stats,
    max: stats?.hp.value ?? 0,
    ac: stats?.ac.value ?? null,
    bonus: stats?.initiative ?? 0,
    defenses: stats ? defensesOf(stats) : {},
    xp: raw ? creatureXp(raw) : 0,
  };
}

/** O grupo com o bloco da forma que um membro tem agora (Polymorph): os PV e o nome continuam os dele. */
function dressed(group, view, bestiary) {
  const form = group?.stats && view?.modifiers?.find((m) => m.form)?.form;
  const raw = form ? pickCreature(bestiary, form.name, form.source) : null;
  return raw ? { ...group, ...groupOf({}, raw), name: group.name, notes: group.notes, max: group.max, xp: group.xp, form } : group;
}

/** O objeto do elenco sobre uma lista de grupos. */
export function castOf(groups, loading = false, bestiary = []) {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const bonus = Object.fromEntries(groups.filter((g) => g.stats).map((g) => [g.id, g.bonus]));
  const memberName = memberLabel;
  return {
    loading,
    bestiary,
    groups,
    byId,
    bonus,
    statsOf: (group) => byId.get(group.groupId ?? group.id)?.stats ?? null,
    maxOf: (group) => byId.get(group.groupId ?? group.id)?.max ?? 0,
    memberName,
    blockOf: (member, state) => dressed(byId.get(String(member).replace(/#\d+$/, '')) ?? null, state?.members?.[member], bestiary),
    target: (group, member) => ({ member, name: memberName(group, member), max: group.max ?? 0, defenses: group.defenses ?? {} }),
  };
}

/** O elenco de uma criatura só (a ficha aberta pelas abas NPCs e Monsters, fora de uma cena). */
export function soloCast(raw, name, img = null, notes = '') {
  return castOf(raw ? [groupOf({ id: 'solo', kind: 'monster', img, notes, name: name || raw.name, members: ['solo#1'] }, raw)] : []);
}

/**
 * O elenco da cena com o bloco de cada grupo.
 * @param {object|null} scene
 * @param {object|null} adventure
 * @param {object[]} npcs
 */
export default function useSceneCast(scene, adventure, npcs) {
  const bestiary = useBestiary(true);
  const groups = useMemo(() => {
    if (!scene || !adventure) return [];
    return sceneGroups(scene, adventure, npcs).map((g) => {
      if (g.kind === 'player') return { ...g, art: { src: g.img, icon: 'portrait' }, raw: null, stats: null };
      if (bestiary.loading) return { ...g, art: creatureArt(null, g.img), raw: null, stats: null };
      const raw = g.block ? { ...g.block, name: g.name } : g.ref ? pickCreature(bestiary.list, g.ref.name, g.ref.source) : null;
      return groupOf(g, raw ? applyCreaturePatch(raw, patchFor(g, adventure, npcs)) : null);
    });
  }, [scene, adventure, npcs, bestiary.list, bestiary.loading]);
  return useMemo(() => castOf(groups, bestiary.loading, bestiary.list), [groups, bestiary.loading, bestiary.list]);
}
