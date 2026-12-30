// =============================================================================
// sheetDesk: o que o mestre manda, tratado na ficha do jogador
// =============================================================================
// O QUE FAZ
//   Pega o próximo pedido do mestre que a ficha faz sozinha e o grava no histórico dela: o dano, a cura, a condição, o efeito, a salvaguarda que
//   o mestre rolou por ele, e o que foi tirado, pelo mestre ou pelo Undo.
//
// FUNÇÕES
//   serveAsk({ characterId, catalog, record, askFirst }): trata um pedido; false se nenhum está pronto. `record` grava um evento na ficha.
//   fulfil({ ask, characterId, catalog, record, total }): grava os eventos de um pedido e diz o que mudou; na salvaguarda, `total` é o que foi rolado.
//     Com os PV mudados, o pedido leva `hp` ({ from, to, max }), para o cartão mostrar a barra descendo.
//   refulfil(opts): o mesmo pedido, feito de novo: a salvaguarda mudada à mão (engine/rollEdit), ou o dano depois da reação que o corta.
//   isRolled(ask): se quem decide é uma rolagem do jogador.
//   Por dentro: hasEvasion(catalog, state): se a Evasion vale agora. returnItems(characterId, events): o que o pedido tirado tinha posto no inventário sai.
//
// DECISÕES E ARMADILHAS
//   - Fora do React de propósito: a sessão o chama em qualquer página (SessionSheet), e o simulador de quedas também.
//   - O estado é lido do documento na hora de gravar: entre abrir a rolagem e o total, outro pedido pode ter mudado a ficha.
//   - A página pode fechar entre gravar e marcar como feito: um pedido que já está no histórico não vale de novo.
//   - Uma salvaguarda que chega ao fim diz qual era (`ask`): é o que a tira da lista de espera do mestre.
// -----------------------------------------------------------------------------

import { notify } from '../components/common/notify';
import { conditionList } from '../engine/playEffects';
import { vitals } from '../engine/playHealth';
import { applyCharacterOps, characterOps, currentPlayState } from '../engine/playState';
import { counteredEvent } from '../engine/counter';
import { askAnswer, askDone, askEvents, askText, dropAsk, hasAsk, needsOk, passed } from '../engine/sessionAsk';
import { clockOf } from '../engine/sessionTable';
import { letdown } from '../engine/timely';
import { SOLO, soloClock } from '../engine/until';
import useCharacterStore from './characterStore';
import { playDocs } from './liveDocs';
import useSessionStore, { sayAnswer, sayUnact, sayUngift, setAsk } from './sessionStore';

/** Se o jogador rola para decidir. */
export const isRolled = (ask) => ['save', 'check'].includes(ask.what);

/** Se a Evasion vale agora. */
const hasEvasion = (catalog, state) => (catalog.features ?? []).some((f) => f === 'evasion' || f === 'leading evasion') && !conditionList(state).ids.includes('incapacitated');

/** Grava o que um pedido faz na ficha e marca como feito. */
export function fulfil({ ask, characterId, catalog, record, total = null }) {
  const doc = playDocs.read(characterId);
  if (ask.what === 'check') {
    setAsk(ask.id);
    sayAnswer(askAnswer(ask, [], total), { ask: ask.id, total });
    return;
  }
  if (hasAsk(doc, ask.id)) {
    setAsk(ask.id, { done: { text: '' } });
    return;
  }
  const state = currentPlayState(doc);
  const events = askEvents({ ask, state, catalog, evasion: hasEvasion(catalog, state), total });
  if (!events.length && !['inspire', 'save'].includes(ask.what)) {
    setAsk(ask.id);
    if (ask.what !== 'end') sayAnswer(`${askText(ask)}: no effect on them now`);
    return;
  }
  const stopped = ask.counter && !passed(ask, total) ? counteredEvent({ doc, state, ask }) : null;
  if (stopped) {
    events.push(stopped.event);
    for (const e of stopped.gone) {
      if (e.payload?.act) sayUnact(e.payload.act.id);
      if (e.payload?.gift) sayUngift(e);
    }
  }
  setAsk(ask.id, { done: { text: askDone(ask, events, total), dc: events.find((e) => e.payload.concentrationDc)?.payload.concentrationDc ?? null } });
  const table = useSessionStore.getState().guest?.table;
  const clock = table?.fight ? clockOf(table) : soloClock(state.combat);
  events.forEach((event) => record(letdown({ state, event, clock, you: table?.fight ? table.you : SOLO })));
  const now = vitals(currentPlayState(playDocs.read(characterId)), catalog);
  const was = vitals(state, catalog);
  if (now.current !== was.current && now.max > 0) setAsk(ask.id, { hp: { from: was.current, to: now.current, max: now.max } });
  const answer = askAnswer(ask, events, total);
  if (answer) sayAnswer(answer, ask.what === 'save' ? { ask: ask.id } : {});
}

/** O que esses eventos tinham posto no inventário sai dele. */
function returnItems(characterId, events) {
  const ops = events.flatMap(characterOps);
  const character = ops.length && useCharacterStore.getState().getById(characterId);
  if (character) useCharacterStore.getState().save(applyCharacterOps(character, ops, 'backward').character);
}

/** Um pedido já feito vale de novo, com outro total ou com a defesa que chegou depois: o que ele tinha feito sai, e o novo entra. */
export function refulfil({ ask, characterId, catalog, record, total }) {
  if (ask.what !== 'check') {
    const undone = playDocs.change(characterId, (cur) => dropAsk(cur, ask.id));
    returnItems(characterId, undone?.dropped ?? []);
  }
  fulfil({ ask, characterId, catalog, record, total });
}

/** Trata o próximo pedido que a ficha faz sozinha. */
export function serveAsk({ characterId, catalog, record, askFirst }) {
  const asks = useSessionStore.getState().guest?.asks ?? [];
  const next = asks.find((a) => a.back || (!a.done && (a.total != null || (!isRolled(a.ask) && (a.go || !(askFirst || needsOk(a.ask)))))));
  if (!next || !playDocs.read(characterId)) return false;
  const { id, ask, back, total } = next;
  if (!back) {
    fulfil({ ask, characterId, catalog, record, total });
    return true;
  }
  setAsk(id);
  const undone = playDocs.change(characterId, (cur) => dropAsk(cur, id), { wait: true });
  returnItems(characterId, undone?.dropped ?? []);
  const who = ask?.from || 'The DM';
  if (back === 'dm' && ask?.what !== 'end') notify(ask ? `${who} took back: ${askText(ask)}` : 'The DM took that back');
  else if (undone) sayAnswer(`took back ${askText(ask)}`);
  return true;
}
