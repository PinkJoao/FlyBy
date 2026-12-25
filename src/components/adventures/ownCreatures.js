// =============================================================================
// ownCreatures: guardar, apagar e separar as criaturas do mestre a partir das telas (DDL-0472)
// =============================================================================
// O QUE FAZ
//   As ações do menu da ficha e da aba Monsters: guardar o que está na tela em "My creatures", apagar uma delas, e separar um
//   dos membros de um grupo da cena numa criatura própria, com os PV e as condições que ele tem.
//
// FUNÇÕES
//   keepOwn(opts): grava uma criatura nova e devolve a referência dela.
//   askDeleteOwn(item, after): pergunta e apaga.
//   makeDifferent({ adventure, sceneId, group, member, state }): troca o membro pela cópia, na cena e no histórico; devolve a referência.
//
// DECISÕES E ARMADILHAS
//   - A cópia se chama como o membro ("Ogre 2"), e os outros continuam com o número deles: na lista do turno nada muda de nome.
//   - Quem estava no combate entra de novo com a mesma iniciativa; se a vez era dele, a vez vai junto.
// -----------------------------------------------------------------------------

import { getScene, saveScene } from '../../data/adventureRepo';
import { createOwn, ownId, ownRef } from '../../schema/ownCreature';
import { patchFor } from '../../engine/creaturePatch';
import { splitDoc, splitScene } from '../../engine/creatureCopy';
import { currentSceneState, joinCombatEvent, memberLabel, turnMemberOf } from '../../engine/sceneState';
import { recordEvent } from '../../engine/playState';
import useCreatureStore from '../../store/creatureStore';
import { sceneDocs } from '../../store/liveDocs';
import { confirm } from '../common/dialog';
import { notify } from '../common/notify';

/** Grava uma criatura nova. */
export async function keepOwn(opts) {
  return ownRef(await useCreatureStore.getState().save(createOwn(opts)));
}

/** Pergunta e apaga uma criatura do mestre. */
export async function askDeleteOwn(item, after) {
  const ok = await confirm({
    title: 'Delete this creature',
    message: `Delete ${item.name} from your creatures? Scenes and NPCs that use it, in any campaign, lose their stat block. This cannot be undone.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  after?.();
  await useCreatureStore.getState().remove(item.id);
  notify(`${item.name} deleted`);
}

/** Um membro do grupo vira uma criatura própria. */
export async function makeDifferent({ adventure, sceneId, group, member, state }) {
  const name = memberLabel(group, member);
  const own = useCreatureStore.getState().getById(ownId(group.ref.source));
  const kept = adventure.monsters.find((m) => m.name === group.ref.name && m.source === group.ref.source);
  const ref = await keepOwn(own
    ? { name, base: own.base, block: own.block, patch: own.patch, img: own.img, notes: own.notes }
    : { name, base: group.ref, patch: patchFor(group, adventure), img: kept?.img ?? null, notes: kept?.notes ?? '' });
  await saveScene(splitScene(await getScene(sceneId), group, member, ref));
  const id = `m:${ref.name}|${ref.source}`;
  const alone = state.initiative[member] != null;
  const shared = !alone && state.combat.on && state.initiative[group.id] != null;
  const acting = state.combat.turn === (alone ? member : group.id) && (alone || turnMemberOf(state, group) === member);
  sceneDocs.change(sceneId, (cur) => {
    const doc = splitDoc(cur, member, `${id}#1`);
    if (!shared) return { doc };
    const event = joinCombatEvent({ state: currentSceneState(doc), group: { id, kind: 'monster', name, members: [`${id}#1`] }, sameAs: { id: group.id, name: group.name } });
    if (acting) event.ops.push({ op: 'combat', turn: id, member: `${id}#1` });
    return recordEvent(doc, event);
  }, { wait: true });
  return ref;
}
