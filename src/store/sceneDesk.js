// =============================================================================
// sceneDesk: o que os jogadores mandam, tratado na cena do mestre
// =============================================================================
// O QUE FAZ
//   Pega a primeira mensagem da caixa de entrada da sessão que a cena sabe tratar e faz o que ela pede: a iniciativa, o fim da vez, uma ação,
//   um desfazer ou uma resposta. E grava na cena, com o que cada evento manda aos jogadores ao valer e tira ao ser desfeito.
//
// FUNÇÕES
//   serveInbox({ sceneId, play, cast, table }): trata uma mensagem; false se não há nenhuma. `play` é { state, record } e `table`, a mesa de agora.
//   sceneSteps(docs, id): { record(event), undo(), redo(), edit(eventId, make) } de uma cena; `edit` troca um evento no lugar (engine/rollEdit).
//   reopen(sceneId, from, act, name): por dentro, o que o jogador mudou à mão e já estava aplicado sai da cena e volta a esperar o mestre.
//   went(event): por dentro, o que um evento que passou a valer manda aos jogadores, e o cartão que ele resolve.
//
// DECISÕES E ARMADILHAS
//   - O evento com `payload.sent` leva os pedidos às fichas dos jogadores ligados ao ser gravado ou refeito, e os tira ao ser desfeito.
//    O com `payload.item` (o que chegou da ficha de um jogador) tira o cartão dele ao valer e o devolve ao ser desfeito. O com
//     `payload.rolledFor` é a salvaguarda que o mestre rolou por quem está fora.
//   - Fora do React de propósito: o simulador de quedas (session/drops.test) usa este mesmo caminho.
//   - Quem ainda não está no grupo (o aceite acabou de sair, e a campanha está sendo gravada) espera na caixa: a mensagem não se perde.
//   - O fim da vez só vale se ainda é a vez dele (ou a do que ele invocou, engine/allies) e a que ele viu, no mesmo combate e na mesma rodada: um "End turn" que esperou a ligação voltar
//     não pode passar a vez de outro. A iniciativa só vale para o pedido, ou o combate, em que foi rolada.
//   - A iniciativa que chega depois de o combate começar troca a que o app rolou por ele, mas não a que o mestre digitou.
//   - O que um jogador desfez sai da cena mesmo depois de aplicado, com um aviso; se só o dano saiu, o ataque volta a esperar.
// -----------------------------------------------------------------------------

import { notify } from '../components/common/notify';
import { currentSceneState, nextTurnEvent, playerInitiativeEvent, untouchedFight } from '../engine/sceneState';
import { dropAct, unact } from '../engine/sessionAct';
import { answerNoteEvent } from '../engine/sessionAsk';
import { recordEvent, redoEvent, undoEvent } from '../engine/playState';
import { editInDoc } from '../engine/rollEdit';
import { sceneDocs } from './liveDocs';
import useSessionStore, {
  hearAct, hearCheck, hearSave, hearUnact, keepAct, rollFor, sendAsks, setCall, shareRoll, takeAct, takeBackAsks, takeInbox, turnPassed, unrollFor,
} from './sessionStore';

/** Um evento que passou a valer: o que ele manda aos jogadores, o cartão que ele resolve, e a rolagem que a mesa vê. */
function went(event) {
  const { sent, item, rolledFor } = event?.payload ?? {};
  sendAsks(sent);
  if (rolledFor) rollFor(rolledFor, event.rolls.total);
  if (item) takeAct(item);
  shareRoll(event);
}

/** Gravar, desfazer e refazer numa cena. */
export const sceneSteps = (docs, id) => ({
  record: (event) => {
    if (!event) return;
    docs.change(id, (cur) => recordEvent(cur, event), { wait: true });
    went(event);
  },
  undo: () => {
    const event = docs.change(id, undoEvent)?.event;
    const { sent, item, rolledFor } = event?.payload ?? {};
    shareRoll(event, { gone: true });
    takeBackAsks(sent);
    if (rolledFor) unrollFor(rolledFor);
    if (item) keepAct(item);
  },
  redo: () => went(docs.change(id, redoEvent)?.event),
  edit: (eventId, make) => {
    const event = docs.change(id, (cur) => editInDoc(cur, eventId, currentSceneState, make))?.event;
    const { rolledFor } = event?.payload ?? {};
    if (rolledFor) {
      unrollFor(rolledFor);
      rollFor(rolledFor, event.rolls.total);
    }
    shareRoll(event);
    return event ?? null;
  },
});

/** O que um jogador mudou à mão depois de aplicado volta a ser um cartão, com o número novo; o erro que a CA decidiu, ela decide de novo. */
function reopen(sceneId, from, act, name) {
  const dropped = sceneDocs.change(sceneId, (cur) => dropAct(cur, from, act.id))?.dropped;
  if (!dropped) return;
  takeBackAsks(dropped.payload.sent);
  const { held, ...item } = dropped.payload.item;
  keepAct(item);
  if (!held) notify(`${name} changed: ${act.name}. Apply it again`);
}

/** Trata a próxima mensagem dos jogadores nesta cena. */
export function serveInbox({ sceneId, play, cast, table }) {
  const now = useSessionStore.getState().host;
  const unitOf = (from) => cast.groups.find((g) => g.characterId === from);
  const next = now?.inbox.find((x) => unitOf(x.from));
  if (!next) return false;
  const { from, msg } = next;
  const { state, record } = play;
  const unit = unitOf(from);
  takeInbox(next.id);
  if (msg.t === 'initiative') {
    const old = (msg.asked && now.called && msg.asked !== now.called) || (msg.fight && msg.fight !== table.fight);
    const wanted = now.calls[from] === 'asked' || state.initiative[unit.id] == null || msg.changed;
    if (!old && !state.combat.on) setCall(from, msg.total);
    else if (!old && wanted) {
      const fresh = !now.acts.length && untouchedFight(sceneDocs.read(sceneId));
      record(playerInitiativeEvent({ group: unit.id, name: unit.name, value: msg.total, by: msg.changed ? 'Changed on their own device' : 'Rolled on their own device', reseat: fresh ? { state, groups: cast.groups, bonus: cast.bonus, maxOf: cast.maxOf } : null }));
      setCall(from, null);
    }
  }
  if (msg.t === 'act') {
    if (msg.act.edit) reopen(sceneId, from, msg.act, unit.name);
    hearAct(from, msg.act, msg);
  }
  if (msg.t === 'unact' && !hearUnact(from, msg.id)) {
    const dropped = sceneDocs.change(sceneId, (cur) => dropAct(cur, from, msg.id))?.dropped;
    if (dropped) {
      const { item, sent } = dropped.payload;
      takeBackAsks(sent);
      unact([item], from, msg.id).forEach(keepAct);
      notify(`${unit.name} took back: ${item.act.name}`);
    }
  }
  if (msg.t === 'answer') {
    hearSave(msg.ask);
    if (!hearCheck(from, msg)) record(answerNoteEvent({ player: unit, text: msg.text }));
  }
  const theirs = state.combat.turn === unit.id || cast.groups?.find((g) => g.id === state.combat.turn)?.ownerId === from;
  if (msg.t === 'endTurn' && table.fight === msg.fight && table.round === msg.round && theirs && (!msg.turn || msg.turn === table.turn)) {
    const event = nextTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, statsOf: cast.statsOf, maxOf: cast.maxOf });
    record(event);
    turnPassed(event.label.replace(/'s turn$/, ''));
  }
  return true;
}
