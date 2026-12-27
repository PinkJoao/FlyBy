// =============================================================================
// useRollDesk: a mesa de rolar do jogador e do mestre: perguntar, mostrar e ajustar
// =============================================================================
// O QUE FAZ
//   O caminho comum de uma rolagem: abre a janela, ou rola na hora quando "Roll at once" está ligado e não há nada a decidir; mostra o
//   dado (useRollStage) e depois o cartão do resultado (RollResult); e deixa ajustar a última rolagem com os mesmos dados.
//
// FUNÇÕES
//   useRollDesk({ undo, redo }): { rollShow, result, show(event, opts), hush(), closeRoll(), choose(args), keep(event, args), lastId, adjustOf(doc) }.
//     choose({ dialog, effects, aim, quick }): as opções da rolagem, com os efeitos somados e a fita dos dados, ou null se cancelou.
//     show(event, { still }): o dado e depois o resultado; `still` vai direto ao resultado. hush() tira o resultado.
//     keep(event, { dialog, effects, aim, options, again }): lembra a rolagem; `again(options)` a grava de novo e devolve o evento, ou null.
//     adjustOf(doc): a função do "Adjust", ou null quando a última do histórico não é a lembrada.
//
// DECISÕES E ARMADILHAS
//   - Ajustar é desfazer e gravar de novo, com a fita da primeira (engine/rollAsk): numa sessão, a mesa recebe a troca pelo mesmo
//     caminho do Undo. Só a última do histórico se ajusta: as outras já têm consequências.
//   - O dado só volta à tela se um dado novo caiu; um bônus a mais só muda o número.
//   - A lembrança não é gravada: depois de recarregar, a rolagem se desfaz e se refaz, não se ajusta.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { askRoll } from '../components/play/rollDialog';
import { applyEffects, effectsByAim } from '../engine/playEffects';
import { defaultOptions, mustAsk, newTape, replayTape } from '../engine/rollAsk';
import useSettingsStore from '../store/settingsStore';
import useRollStage from './useRollStage';

export default function useRollDesk({ undo, redo }) {
  const { rollShow, stage, closeRoll: leaveRoll } = useRollStage();
  const atOnce = useSettingsStore((s) => s.rollAtOnce);
  const physicalDice = useSettingsStore((s) => s.physicalDice);
  const [result, setResult] = useState(null);
  const [last, setLast] = useState(null);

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
    show: (event, { still = false } = {}) => setResult(!still && stage(event) ? null : event),
    hush: () => setResult(null),
    closeRoll: () => {
      setResult(rollShow?.event ?? null);
      leaveRoll();
    },
    choose: async ({ dialog, effects: all = [], aim = null, quick = false }) => {
      const effects = effectsByAim(all, aim, aim?.picked ?? []);
      const skip = quick || (atOnce && !mustAsk({ dialog, effects, aim, physicalDice }));
      const picked = skip ? defaultOptions(dialog, effects) : await askRoll({ ...dialog, effects, aim });
      return picked && { ...picked, applied: applyEffects(effects, picked.effectIds), tape: newTape() };
    },
    keep: (event, args) => setLast({ id: event.id, effects: [], aim: null, ...args }),
    lastId: last?.id ?? null,
    adjustOf: (doc) => (last && doc?.events[doc.cursor - 1]?.id === last.id ? adjust : null),
  };
}
