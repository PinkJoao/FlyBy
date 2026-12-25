// =============================================================================
// useTableAsks: a ficha em jogo faz o que o mestre manda
// =============================================================================
// O QUE FAZ
//   Trata os pedidos que chegaram a este personagem (engine/sessionAsk), um por vez: o dano, a cura, a condição e o efeito entram no
//   histórico da ficha na hora (ou depois do "Apply", com "Ask me first"); a salvaguarda e o teste esperam o jogador rolar; o que foi tirado, pelo
//   mestre ou pelo Undo, sai do histórico.
//
// FUNÇÕES
//   useTableAsks({ characterId, doc, state, catalog, record, rollAsked }): `rollAsked(ask)` abre a rolagem e resolve com o total, ou null.
//     Com os PV mudados, o pedido leva `hp` ({ from, to, max }), para o cartão mostrar a barra descendo.
//   Por dentro: hasEvasion(catalog, state): se a Evasion vale agora. fulfil(...): grava os eventos de um pedido e diz o que mudou.
//
// DECISÕES E ARMADILHAS
//   - Vive na ficha aberta em jogo: só ela tem as defesas e os recursos do personagem. Com ela fechada o pedido espera, no cartão.
//   - O estado é lido do documento na hora de gravar: entre abrir a rolagem e o total, outro pedido pode ter mudado a ficha.
//   - Com o dado na tela, o que a salvaguarda decide (os PV que caem) espera ele parar (session/curtain).
//   - A página pode fechar entre gravar e marcar como feito: um pedido que já está no histórico não vale de novo.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { notify } from '../components/common/notify';
import { conditionList } from '../engine/playEffects';
import { vitals } from '../engine/playHealth';
import { currentPlayState } from '../engine/playState';
import { askAnswer, askDone, askEvents, askText, dropAsk, hasAsk } from '../engine/sessionAsk';
import { diceEnd } from '../session/curtain';
import { playDocs } from '../store/liveDocs';
import useSessionStore, { sayAnswer, setAsk } from '../store/sessionStore';
import useSettingsStore from '../store/settingsStore';

const NONE = [];
const ROLLED = ['save', 'check'];

/** Se a Evasion vale agora. */
const hasEvasion = (catalog, state) => (catalog.features ?? []).some((f) => f === 'evasion' || f === 'leading evasion') && !conditionList(state).ids.includes('incapacitated');

/** Grava o que um pedido faz na ficha e marca como feito. */
function fulfil({ ask, characterId, catalog, record, total = null }) {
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
  setAsk(ask.id, { done: { text: askDone(ask, events, total), dc: events.find((e) => e.payload.concentrationDc)?.payload.concentrationDc ?? null } });
  events.forEach(record);
  const now = vitals(currentPlayState(playDocs.read(characterId)), catalog);
  const was = vitals(state, catalog);
  if (now.current !== was.current && now.max > 0) setAsk(ask.id, { hp: { from: was.current, to: now.current, max: now.max } });
  const answer = askAnswer(ask, events, total);
  if (answer) sayAnswer(answer);
}

export default function useTableAsks({ characterId, doc, state, catalog, record, rollAsked }) {
  const asks = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest.asks : null)) ?? NONE;
  const askFirst = useSettingsStore((s) => s.askFirst);

  useEffect(() => {
    if (!doc || !state) return;
    const next = asks.find((a) => a.back || (!a.done && (a.go || (!askFirst && !ROLLED.includes(a.ask.what)))));
    if (!next) return;
    const { id, ask, back } = next;
    if (back) {
      setAsk(id);
      const undone = playDocs.change(characterId, (cur) => dropAsk(cur, id), { wait: true });
      if (back === 'dm') notify(ask ? `The DM took back: ${askText(ask)}` : 'The DM took that back');
      else if (undone) sayAnswer(`took back ${askText(ask)}`);
      return;
    }
    if (!ROLLED.includes(ask.what)) {
      fulfil({ ask, characterId, catalog, record });
      return;
    }
    setAsk(id, { go: false });
    rollAsked(ask).then(async (total) => {
      await diceEnd();
      if (total != null) fulfil({ ask, characterId, catalog, record, total });
    });
  }, [asks, askFirst, doc, state, catalog, characterId, record, rollAsked]);
}
