// =============================================================================
// CombatControls: os comandos do combate, por cima da tela
// =============================================================================
// O QUE FAZ
//   A barra do pé, a MESMA do jogador e do mestre, no celular e no computador, e os pods que levam de volta: ao combate, a quem age, à cena.
//   Os botões de ação são do SpendPod.
//
// FUNÇÕES
//   RoundBadge({ round }): a rodada, com o número que rola.
//   CombatBar({ place, onHistory, undo, chat, turn, session, aside, scenery, back, quiet, historyTour, turnTour }): a barra do pé: à esquerda o
//     histórico, o Undo e o Redo (sem `onHistory`, nada: ele está ao lado); `place` diz de que coluna ela é o pé fora do celular; à direita, em combate, os comandos de turno. `aside`: outro pod à direita, no lugar deles. `undo`
//     ({ onUndo, onRedo, canUndo, canRedo, last, next }); `turn` são as props do TurnPod, ou null fora de combate, e aí a barra fica
//     mais apagada (`quiet`); numa sessão (`session`), só a rodada e o "End turn"; `back`, o "Back to <quem age>", e `scenery`, o botão do cenário (chat/Scenery), logo acima, à direita.
//   HistoryPod({ onHistory, undo, chat, tour }): o pod da esquerda da CombatBar; `chat` ({ side, owner }) dá o nome e as não lidas (hooks/useChat).
//   TurnPod(props): End combat, voltar uma vez (só quem tem para onde, `onPrev`), a rodada e Next turn num pod só; numa mesa (`session`), a rodada e o "End turn".
//   BackPod({ back }): o "Back to <quem age>" em pod, na CombatBar.
//   CombatReturn(props): fora da página de combate (a cena, a aventura, a ficha da criatura), o pod com a rodada e "Back to
//     combat", que leva de volta a ela.
//   ScenePod({ round, creatures, onCombat, onStart, next, onNext, tour }): os comandos da cena do mestre fora da página de combate:
//     "Initiative", ou "Combat" com a rodada, e a próxima cena.
//
// DECISÕES E ARMADILHAS
//   - Fora do celular ela é o pé da COLUNA do meio, nunca da tela toda: por cima do histórico ao lado, os comandos da cena se misturavam ao título e aos
//     botões dele. As larguras das colunas estão no CSS, por `place`: se a página mudar de largura, mude lá.
//   - Com a ação gasta (`ready`) o botão de passar a vez acende e pulsa uma vez.
//   - Símbolos em vez de texto: "pular" para a próxima vez, bandeira para encerrar. O nome vai no aria-label e no title.
//   - Todo botão que flutua tem 42 px, os de ação e os da barra; em 360 px os dois pods cabem lado a lado.
//   - Voltar é o próprio pod (CombatReturn), nunca um Button dentro de um pod: o botão quadrado com borda dentro
//     da pílula com borda dava duas molduras e dois raios.
//   - A CombatBar publica a altura dela em --foot-h no <html>: o aviso de rolagem e o aviso curto aparecem acima dela.
//   - Tudo vai por PORTAL para o body: dentro da página, um ancestral com transform (o FLIP da troca de modo, o deslize das abas) prenderia o fixed.
//   - A barra do pé e o pod de volta sobem do pé ao surgir (motion-rise), como as gavetas, e ficam sempre à vista: a barra de abas passa
//     por trás (o sumiço parecia defeito).
//   - O "Back to combat" (CombatReturn) diz "Back to" e "combat" em duas linhas: mais estreito, com a rodada ao lado.
//   - Voltar uma vez (o ícone do Next turn espelhado) fica desligado quando não há para onde voltar (`canPrev`).
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import AnimatedNumber from '../common/AnimatedNumber';
import Icon from '../common/Icon';
import useChat from '../../hooks/useChat';
import { useUnread } from '../../store/chatStore';
import { Unread } from '../chat/ChatPanel';
import styles from './CombatControls.module.css';

/** A rodada atual. */
function RoundBadge({ round }) {
  return (
    <span className={styles.round} title={`Round ${round}`} aria-label={`Round ${round}`}>
      <span className={styles.roundLabel}>Rnd</span>
      <AnimatedNumber value={round} className={styles.roundValue} />
    </span>
  );
}

/** End combat, voltar uma vez, a rodada e Next turn num pod só; numa mesa, só a rodada e o "End turn". */
function TurnPod({ round, ready = false, onPrev, canPrev, onNextTurn, onEndCombat, session = null, tour }) {
  const go = session ? { off: !session.mine || session.ending, onClick: session.end, name: 'End turn', title: session.mine ? 'End your turn' : 'Not your turn' }
    : { off: false, onClick: onNextTurn, name: 'Next turn', title: 'Next turn' };
  const lit = !session || session.mine;
  return (
    <span className={styles.pod} data-tour={tour} data-flip="pod-turn" data-flip-from="bottom">
      {!session && (
        <button type="button" className={`${styles.btn} ${styles.cmd} ${styles.end}`} onClick={onEndCombat} aria-label="End combat" title="End combat">
          <Icon name="endCombat" />
        </button>
      )}
      {!session && onPrev && (
        <button type="button" className={`${styles.btn} ${styles.cmd} ${styles.prev}`} onClick={onPrev} disabled={!canPrev} aria-label="Previous turn" title="Back one turn">
          <Icon name="nextTurn" />
        </button>
      )}
      <RoundBadge round={round} />
      <button type="button" className={lit ? `${styles.btn} ${styles.next}${ready ? ` ${styles.ready}` : ''}` : `${styles.btn} ${styles.cmd}`} onClick={go.onClick} disabled={go.off} aria-label={go.name} title={go.title}>
        <Icon name="nextTurn" />
      </button>
    </span>
  );
}

/** O "Back to <quem age>" em pod, acima dos comandos. */
function BackPod({ back }) {
  return (
    <button type="button" className={`${styles.pod} ${styles.backPod} ${styles.barBack} motion-pop`} onClick={back.onClick} title={back.label}>
      <Icon name="chevronLeft" />
      <span className={styles.backLabel}>{back.label}</span>
    </button>
  );
}

/** O histórico, o Undo e o Redo num pod. */
function HistoryPod({ onHistory, undo, chat, tour }) {
  const { title, icon } = useChat(chat?.side, chat?.owner);
  const unread = useUnread(chat?.owner);
  return (
    <span className={styles.pod}>
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={onHistory} aria-label={unread ? `${title}, ${unread} new` : title} title={title} data-tour={tour}>
        <Icon name={icon} />
        <Unread n={unread} />
      </button>
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={undo.onUndo} disabled={!undo.canUndo} aria-label="Undo" title={undo.last ? `Undo: ${undo.last}` : 'Nothing to undo'}>
        <Icon name="undo" />
      </button>
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={undo.onRedo} disabled={!undo.canRedo} aria-label="Redo" title={undo.next ? `Redo: ${undo.next}` : 'Nothing to redo'}>
        <Icon name="redo" />
      </button>
    </span>
  );
}

/** Os comandos da cena: a iniciativa ou a volta ao combate, e a próxima cena. */
export function ScenePod({ round = null, creatures, onCombat, onStart, next, onNext, tour }) {
  return (
    <span className={styles.pod} data-tour={tour}>
      {round != null
        ? <button type="button" className={`${styles.btn} ${styles.word} ${styles.next}`} onClick={onCombat} title="Back to the combat">{`Combat, round ${round}`}</button>
        : <button type="button" className={`${styles.btn} ${styles.word} ${styles.cmd}`} onClick={onStart} disabled={!creatures} title="Roll initiative and start combat">Initiative</button>}
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={onNext} disabled={!next} aria-label="Next scene" title={next ? `Next scene: ${next.name || 'Untitled scene'}` : 'This is the last scene'}>
        <Icon name="nextScene" />
      </button>
    </span>
  );
}

/**
 * O pé do jogo, do jogador e do mestre, em toda largura.
 * @param {{ place?: 'fight'|'sheet'|'scene', onHistory?: Function|null, undo: object, chat?: { side: string, owner: string }|null, aside?: object|null, scenery?: object|null, turn?: object|null, session?: object|null, back?: { label: string, onClick: Function }|null,
 *   quiet?: boolean, historyTour?: string, turnTour?: string }} props
 */
export function CombatBar({ place = 'sheet', onHistory = null, undo = null, chat = null, aside = null, scenery = null, turn = null, session = null, back = null, quiet = false, historyTour, turnTour }) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--foot-h', '58px');
    return () => root.style.removeProperty('--foot-h');
  }, []);
  return createPortal(
    <div data-floats="" data-foot="" className={[styles.bar, styles[place], quiet ? styles.quiet : 'motion-rise'].join(' ')}>
      {(back || scenery) && <div className={styles.barTop}>{back && <BackPod back={back} />}{scenery}</div>}
      <div className={styles.barRow}>
        {onHistory ? <HistoryPod onHistory={onHistory} undo={undo} chat={chat} tour={historyTour} /> : <span />}
        {aside}
        {turn && <TurnPod {...turn} session={session} tour={turnTour} />}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Fora da cena, um combate em curso: a rodada e "Back to combat".
 * @param {{ round: number, label: string, onClick: Function }} props
 */
export function CombatReturn({ round, label, onClick }) {
  return createPortal(
    <button data-floats="" type="button" className={`${styles.pod} ${styles.backPod} ${styles.float} ${styles.right} ${styles.returnPod} motion-rise`} onClick={onClick} title={label}>
      <RoundBadge round={round} />
      <span className={styles.backTwo}>
        <span>Back to</span>
        <span className={styles.backStrong}>combat</span>
      </span>
    </button>,
    document.body,
  );
}
