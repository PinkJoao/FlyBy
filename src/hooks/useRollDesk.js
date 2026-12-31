// =============================================================================
// useRollDesk: a mesa de rolar do jogador e do mestre: perguntar, mostrar e ajustar
// =============================================================================
// O QUE FAZ
//   O caminho comum de uma rolagem: abre a janela, ou rola na hora quando "Roll at once" está ligado e não há nada a decidir; mostra o
//   dado (useRollStage) e depois o cartão do resultado (RollResult); e deixa ajustar a última rolagem com os mesmos dados.
//
// FUNÇÕES
//   useRollDesk({ undo, redo, steps, tell }): { rollShow, result, show(event, opts), hush(), closeRoll(), choose(args), keep(event, args), lastId, adjustOf(doc) }.
//     `steps(event)`: se uma rolagem que não é um teste ainda pede um passo; sem ele não há cartão, e `tell(event)` avisa de passagem.
//     choose({ dialog, effects, aim, quick }): as opções da rolagem, com os efeitos somados e a fita dos dados, ou null se cancelou.
//     show(event, { still }): o dado e depois o resultado; `still` vai direto ao resultado. hush() tira o resultado.
//     still(): a promessa de que o dado da última rolagem parou, para rolar o próximo raio (settle solta quem espera).
//     keep(event, { dialog, effects, aim, options, again }): lembra a rolagem; `again(options)` a grava de novo e devolve o evento, ou null.
//     adjustOf(doc): a função do "Adjust", ou null quando a última do histórico não é a lembrada.
//
// DECISÕES E ARMADILHAS
//   - Ajustar é desfazer e gravar de novo, com a fita da primeira (engine/rollAsk): numa sessão, a mesa recebe a troca pelo mesmo
//     caminho do Undo. Só a última do histórico se ajusta: as outras já têm consequências.
//   - O dado só volta à tela se um dado novo caiu; um bônus a mais só muda o número.
//   - O cartão com tempo é só do teste de d20: é nele que se reage, se muda ou se invalida. O dano, a cura e os outros dados vão ao histórico
//     com um aviso que passa sozinho, e de lá também se mudam.
//   - O que foi mudado à mão não se ajusta: ajustar traria de volta os dados que caíram.
//   - A lembrança não é gravada: depois de recarregar, a rolagem se desfaz e se refaz, não se ajusta.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { askRoll } from '../components/play/rollDialog';
import { applyEffects, effectsByAim } from '../engine/playEffects';
import { defaultOptions, isTest, mustAsk, newTape, replayTape } from '../engine/rollAsk';
import { DUR } from '../motion';
import useSettingsStore from '../store/settingsStore';
import useRollStage from './useRollStage';

export default function useRollDesk({ undo, redo, steps = null, tell = null }) {
  const { rollShow, stage, closeRoll: leaveRoll } = useRollStage();
  const atOnce = useSettingsStore((s) => s.rollAtOnce);
  const physicalDice = useSettingsStore((s) => s.physicalDice);
  const [result, setResult] = useState(null);
  const [last, setLast] = useState(null);
  const wait = useRef(null);
  const rolling = useRef([]);
  const moving = useRef(false);
  useEffect(() => () => clearTimeout(wait.current), []);

  /** Quem esperava o dado parar segue. */
  const settle = () => rolling.current.splice(0).forEach((go) => go());

  const open = (event) => {
    clearTimeout(wait.current);
    if (event && !isTest(event) && !steps?.(event)) {
      setResult(null);
      tell?.(event);
      return;
    }
    if (!event?.payload?.started) {
      setResult(event);
      return;
    }
    setResult(null);
    wait.current = setTimeout(() => setResult(event), DUR.big + DUR.enter);
  };

  const adjust = async () => {
    const { dialog, effects, aim, options, again } = last;
    const picked = await askRoll({ ...dialog, effects, aim, start: options });
    if (!picked) return;
    undo();
    const done = await again({ ...picked, manual: options.manual, applied: applyEffects(effects, picked.effectIds), tape: replayTape(options.tape) });
    if (!done) redo();
  };

  return {
    rollShow,
    result,
    show: (event, { still = false } = {}) => {
      const staged = !still && stage(event);
      moving.current = staged;
      open(staged ? null : event);
    },
    still: () => (moving.current ? new Promise((go) => rolling.current.push(go)) : new Promise((go) => setTimeout(go, DUR.big))),
    hush: () => open(null),
    closeRoll: () => {
      open(rollShow?.event ?? null);
      leaveRoll();
      moving.current = false;
      settle();
    },
    choose: async ({ dialog, effects: all = [], aim = null, quick = false }) => {
      const effects = effectsByAim(all, aim, aim?.picked ?? []);
      const skip = quick || (atOnce && !mustAsk({ dialog, effects, aim, physicalDice }));
      const picked = skip ? defaultOptions(dialog, effects) : await askRoll({ ...dialog, effects, aim });
      return picked && { ...picked, applied: applyEffects(effects, picked.effectIds), tape: newTape() };
    },
    keep: (event, args) => setLast({ id: event.id, effects: [], aim: null, ...args }),
    lastId: last?.id ?? null,
    adjustOf: (doc) => {
      const now = doc?.events[doc.cursor - 1];
      return last && now?.id === last.id && !now.payload?.edited ? adjust : null;
    },
  };
}
