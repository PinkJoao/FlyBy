// =============================================================================
// CombatControls: os comandos do combate, por cima da tela
// =============================================================================
// O QUE FAZ
//   Os controles do modo de combate (DDL-0161), que ficam visíveis enquanto o
//   jogador navega pelas abas e pela página:
//   - SlotButton: Action, Bonus Action e Reaction, botão e indicador ao mesmo tempo;
//     o toque abre o que aquele gasto paga (SlotPanel), e sem nada disponível o
//     botão fica desligado.
//   - CombatFloat: no celular, os três gastos empilhados à esquerda, fixos na tela.
//   - CombatBar: no celular, a barra do pé, a MESMA do jogador e do mestre (DDL-0458): à esquerda o histórico, o Undo e o Redo;
//     à direita, em combate, os comandos de turno.
//   - CombatDock: no desktop, os MESMOS dois painéis, deitados na base da coluna do
//     histórico (os três gastos; Next turn e End combat); a rodada vai no título do
//     histórico (RoundBadge).
//
// FUNÇÕES
//   SlotButton(props), RoundBadge(props), CombatFloat(props), CombatDock(props).
//   TurnHud({ slots, onPick, float }): os mesmos botões na ficha do monstro do mestre, e um quarto, Legendary, com o número que resta
//     (DDL-0453): `float` no celular, fixos à esquerda; senão na cabeça da ficha. O gasto usado apaga, mas ainda abre: só avisa.
//   CombatReturn(props): fora da página de combate (a cena, a aventura, a ficha da criatura), o pod com a rodada e "Back to
//     combat", que leva de volta a ela (DDL-0388, DDL-0407).
//   TurnButtons(props): Next turn e End combat, nos dois lugares. Numa sessão (`session`, useTableSync), só o "End turn", aceso na
//     vez do jogador: quem passa a vez e encerra é o mestre (DDL-0445). (Os comandos de turno da cena do mestre, TurnFloat e
//     TurnDock, saíram com a página de combate, DDL-0407: lá eles moram na linha de cima.)
//   ScenePod({ round, creatures, onCombat, onStart, next, onNext, tour }): os comandos da cena do mestre fora da página de combate (DDL-0477):
//     "Initiative", ou "Combat" com a rodada, e a próxima cena.
//   CombatBar({ onHistory, undo, turn, session, aside, back, quiet, historyTour, turnTour }): a barra do pé (DDL-0411, DDL-0458). `aside`: outro
//     pod à direita, no lugar dos de turno. `undo`
//     ({ onUndo, onRedo, canUndo, canRedo, last, next }); `turn` são as props do TurnPod, ou null fora de combate, e aí a barra fica
//     mais apagada (`quiet`); numa sessão (`session`), só a rodada e o "End turn"; `back`, o "Back to <quem age>" logo acima.
//   HistoryPod({ onHistory, undo, tour }): o pod da esquerda da CombatBar.
//   TurnPod(props): End combat, voltar uma vez (só quem tem para onde, `onPrev`), a rodada e Next turn num pod só (a CombatBar e o
//     TurnDock; DDL-0416). `size="sm"` (o TurnDock, DDL-0418): botões de 34 px, o pod mais baixo.
//   TurnDock(props): fora do celular, o mesmo pod no pé da coluna da lista de iniciativa da página de combate (DDL-0414),
//     com o "Back to <quem age>" flutuando acima dele, como no celular (`back`, DDL-0416).
//   BackPod(props): o "Back to <quem age>" em pod (a CombatBar e o TurnDock).
//   SummonsLine(props): "Then: ..." com os summons ativos e a regra de turno de cada um.
//   SLOTS: os três gastos, com o rótulo e o ícone; `available` diz quais ainda dão.
//
// DECISÕES E ARMADILHAS
//   - Um turno vivo (DDL-0462): a cada rodada (`round`, a chave do pod) os três gastos acendem um a um, e com a ação gasta (`ready`) o botão de
//     passar a vez acende e pulsa uma vez.
//   - Símbolos em vez de texto (experimento do dono, 2026-11-08): círculo para a
//     ação, triângulo para a bônus, raio para a reação, "pular" para a próxima vez,
//     bandeira para encerrar. O nome vai no aria-label e no title; se ficar pouco
//     claro, troca-se por texto.
//   - As cores dos três gastos vêm dos tokens --econ-* (azul, verde, amarelo,
//     DDL-0163), as mesmas das etiquetas de custo das abas; o gasto usado fica
//     apagado e desligado.
//   - O CombatFloat vai por PORTAL para o body: dentro da página, um ancestral com
//     transform (o FLIP da troca de modo, o deslize das abas) prenderia o fixed.
//   - Sem o tracker de iniciativa: o card de iniciativa já mostra.
//   - Voltar é o próprio pod (CombatReturn), nunca um Button dentro de um pod: o botão quadrado com borda dentro
//     da pílula com borda dava duas molduras e dois raios (DDL-0393). Pela mesma razão a CombatBar usa os botões
//     redondos do pod (.btn), todos de 42 px, e o Next turn é uma pílula da mesma altura (.next), não um Button.
//   - Os comandos de turno do jogador saíram da coluna da direita: ela ficava em cima dos botões "Cast" (medido: 21 de 421
//     botões da aba Spells cobertos). Na barra, em 360 px, os dois pods cabem lado a lado com botões de 40 px (DDL-0458).
//   - A CombatBar publica a altura dela em --foot-h no <html>: o aviso de rolagem e o aviso curto aparecem acima dela.
//   - A CombatBar fica no pé da tela, na largura dela: no celular a linha de cima ficava com seis controles de três
//     alturas (o pedido do dono, DDL-0411); o polegar alcança o pé, e a página ganha o espaço da barra embaixo.
//   - O número da rodada rola ao mudar (AnimatedNumber), e a barra do pé e o pod de volta sobem do pé ao surgir
//     (motion-rise), como as gavetas (DDL-0413).
//   - O "Back to combat" (CombatReturn) diz "Back to" e "combat" em duas linhas (DDL-0414): mais estreito, com a rodada ao
//     lado. Ele e as colunas fixas ficam parados e somem enquanto a barra de abas passa por eles (`rideRef`, dockRiders.js, DDL-0490).
//   - Voltar uma vez (o ícone do Next turn espelhado) fica desligado quando não há para onde voltar (`canPrev`).
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import AnimatedNumber from '../common/AnimatedNumber';
import { rideRef } from '../common/dockRiders';
import Icon from '../common/Icon';
import styles from './CombatControls.module.css';

const SLOTS = [
  { slot: 'action', label: 'Action', icon: 'econAction' },
  { slot: 'bonus', label: 'Bonus Action', icon: 'econBonus' },
  { slot: 'reaction', label: 'Reaction', icon: 'econReaction' },
];

const HUD = { ...Object.fromEntries(SLOTS.map((s) => [s.slot, s])), legendary: { label: 'Legendary Actions', icon: 'sparkles' } };

/** Um gasto do turno: botão e indicador. */
export function SlotButton({ slot, label, icon, available, onPick, size = 'md' }) {
  return (
    <button
      type="button"
      className={[styles.btn, styles[slot], size === 'sm' ? styles.sm : null].filter(Boolean).join(' ')}
      onClick={() => onPick(slot)}
      disabled={!available}
      aria-label={available ? `${label}: available` : `${label}: used`}
      title={available ? `${label} (available)` : `${label} (used this turn)`}
    >
      <Icon name={icon} />
    </button>
  );
}

/**
 * Os botões do turno de um monstro: o que resta, e o toque abre a lista.
 * @param {{ slots: { slot: string, used: boolean, none: boolean, left?: number }[], onPick: (slot: string) => void, float?: boolean }} props
 */
export function TurnHud({ slots, onPick, float = false }) {
  const buttons = slots.map(({ slot, used, none, left }) => {
    const { label, icon } = HUD[slot];
    const now = none ? 'nothing to use' : left != null ? `${left} left` : used ? 'used' : 'available';
    return (
      <button
        key={slot}
        type="button"
        className={[styles.btn, styles[slot], float ? null : styles.sm, used ? styles.spent : null].filter(Boolean).join(' ')}
        onClick={() => onPick(slot)}
        disabled={none}
        aria-label={`${label}: ${now}`}
        title={`${label} (${now})`}
      >
        <Icon name={icon} />
        {left != null && <span className={styles.count}>{left}</span>}
      </button>
    );
  });
  if (!float) return <span className={styles.hud} role="group" aria-label="Turn">{buttons}</span>;
  return createPortal(<div ref={rideRef} className={`${styles.pod} ${styles.float} ${styles.left} motion-page`} role="group" aria-label="Turn">{buttons}</div>, document.body);
}

/** A rodada atual (`className` acerta a altura onde ela fica numa linha de controles). */
export function RoundBadge({ round, compact = false, className = '' }) {
  return (
    <span className={`${compact ? `${styles.round} ${styles.roundCompact}` : styles.round} ${className}`} title={`Round ${round}`} aria-label={`Round ${round}`}>
      <span className={styles.roundLabel}>{compact ? 'Rnd' : 'Round'}</span>
      <AnimatedNumber value={round} className={styles.roundValue} />
    </span>
  );
}

/** Os comandos de turno: próxima vez e encerrar; numa sessão, o fim da vez. */
function TurnButtons({ onNextTurn, onEndCombat, session = null, ready = false, size }) {
  const sm = size === 'sm' ? ` ${styles.sm}` : '';
  const cls = `${styles.btn} ${styles.cmd}${sm}`;
  const lit = `${styles.btn} ${styles.next}${sm}${ready ? ` ${styles.ready}` : ''}`;
  if (session) {
    return (
      <button type="button" className={session.mine ? lit : cls} onClick={session.end} disabled={!session.mine || session.ending} aria-label="End turn" title={session.mine ? 'End your turn' : 'Not your turn'}>
        <Icon name="nextTurn" />
      </button>
    );
  }
  return (
    <>
      <button type="button" className={ready ? lit : cls} onClick={onNextTurn} aria-label="Next turn" title="Next turn">
        <Icon name="nextTurn" />
      </button>
      <button type="button" className={`${cls} ${styles.end}`} onClick={onEndCombat} aria-label="End combat" title="End combat">
        <Icon name="endCombat" />
      </button>
    </>
  );
}

/**
 * No celular: os gastos numa coluna à esquerda, fixa na tela.
 * @param {{ available: object, onPick: Function, dataTour?: string, summons?: object[] }} props
 */
export function CombatFloat({ available, round = null, onPick, dataTour, summons = [] }) {
  return createPortal(
    <>
      <div key={round} ref={rideRef} className={`${styles.pod} ${styles.float} ${styles.left} ${styles.lighting}`} data-tour={dataTour}>
        {SLOTS.map((s) => (
          <SlotButton key={s.slot} {...s} available={!!available[s.slot]} onPick={onPick} />
        ))}
      </div>
      {summons.length > 0 && <SummonsLine summons={summons} float />}
    </>,
    document.body,
  );
}

/** End combat, voltar uma vez, a rodada e Next turn num pod só. */
function TurnPod({ round, ready = false, onPrev, canPrev, onNextTurn, onEndCombat, tour, size }) {
  const sm = size === 'sm' ? ` ${styles.sm}` : '';
  return (
    <span className={size === 'sm' ? `${styles.pod} ${styles.podSm}` : styles.pod} data-tour={tour}>
      <button type="button" className={`${styles.btn}${sm} ${styles.cmd} ${styles.end}`} onClick={onEndCombat} aria-label="End combat" title="End combat">
        <Icon name="endCombat" />
      </button>
      {onPrev && (
        <button type="button" className={`${styles.btn}${sm} ${styles.cmd} ${styles.prev}`} onClick={onPrev} disabled={!canPrev} aria-label="Previous turn" title="Back one turn">
          <Icon name="nextTurn" />
        </button>
      )}
      <RoundBadge round={round} compact />
      <button type="button" className={`${styles.btn}${sm} ${styles.next}${ready ? ` ${styles.ready}` : ''}`} onClick={onNextTurn} aria-label="Next turn" title="Next turn">
        <Icon name="nextTurn" />
      </button>
    </span>
  );
}

/** O "Back to <quem age>" em pod, acima dos comandos. */
function BackPod({ back, className = '' }) {
  return (
    <button type="button" className={`${styles.pod} ${styles.backPod} ${styles.barBack} ${className} motion-pop`} onClick={back.onClick} title={back.label}>
      <Icon name="chevronLeft" />
      <span className={styles.backLabel}>{back.label}</span>
    </button>
  );
}

/** O histórico, o Undo e o Redo num pod. */
function HistoryPod({ onHistory, undo, tour }) {
  return (
    <span className={styles.pod}>
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={onHistory} aria-label="History" title="History" data-tour={tour}>
        <Icon name="history" />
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
 * No celular, a barra do pé do jogo, do jogador e do mestre.
 * @param {{ onHistory: Function, undo: object, aside?: object|null, turn?: object|null, session?: object|null, back?: { label: string, onClick: Function }|null,
 *   quiet?: boolean, historyTour?: string, turnTour?: string }} props
 */
export function CombatBar({ onHistory, undo, aside = null, turn = null, session = null, back = null, quiet = false, historyTour, turnTour }) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--foot-h', '58px');
    return () => root.style.removeProperty('--foot-h');
  }, []);
  return createPortal(
    <div ref={rideRef} className={quiet ? `${styles.bar} ${styles.quiet}` : `${styles.bar} motion-rise`}>
      {back && <BackPod back={back} />}
      <div className={styles.barRow}>
        <HistoryPod onHistory={onHistory} undo={undo} tour={historyTour} />
        {aside}
        {turn && !session && <TurnPod {...turn} tour={turnTour} />}
        {turn && session && (
          <span className={`${styles.pod} motion-rise`} data-tour={turnTour}>
            <RoundBadge round={turn.round} compact />
            <TurnButtons session={session} ready={turn.ready} />
          </span>
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Fora do celular, os comandos de turno no pé da coluna da lista de iniciativa (DDL-0414).
 * @param {{ onNextTurn: Function, onPrev: Function, canPrev: boolean, onEndCombat: Function, tour?: string }} props
 */
export function TurnDock({ round, ready = false, onNextTurn, onPrev, canPrev, onEndCombat, back = null, tour }) {
  return (
    <div className={styles.turnDock}>
      {back && <BackPod back={back} className={styles.dockBack} />}
      <TurnPod round={round} ready={ready} onPrev={onPrev} canPrev={canPrev} onNextTurn={onNextTurn} onEndCombat={onEndCombat} tour={tour} size="sm" />
    </div>
  );
}

/**
 * Fora da cena, um combate em curso: a rodada e "Back to combat" (DDL-0388).
 * @param {{ round: number, label: string, onClick: Function }} props
 */
export function CombatReturn({ round, label, onClick }) {
  return createPortal(
    <button ref={rideRef} type="button" className={`${styles.pod} ${styles.backPod} ${styles.float} ${styles.right} ${styles.returnPod} motion-rise`} onClick={onClick} title={label}>
      <RoundBadge round={round} compact />
      <span className={styles.backTwo}>
        <span>Back to</span>
        <span className={styles.backStrong}>combat</span>
      </span>
    </button>,
    document.body,
  );
}

/**
 * No desktop: a barra na base da coluna do histórico.
 * @param {{ available: object, onPick: Function, onNextTurn: Function, onEndCombat: Function, dataTour?: string }} props
 */
export function CombatDock({ available, round = null, ready = false, onPick, onNextTurn, onEndCombat, session = null, dataTour, turnTour, summons = [] }) {
  return (
    <div className={styles.dock}>
      <span key={round} className={`${styles.pod} ${styles.lighting}`} data-tour={dataTour}>
        {SLOTS.map((s) => (
          <SlotButton key={s.slot} {...s} available={!!available[s.slot]} onPick={onPick} />
        ))}
      </span>
      <span className={styles.pod} data-tour={turnTour}>
        <TurnButtons onNextTurn={onNextTurn} onEndCombat={onEndCombat} session={session} ready={ready} />
      </span>
      {summons.length > 0 && <SummonsLine summons={summons} />}
    </div>
  );
}

/** A linha dos summons no controle de turno (U6, DDL-0193): quem age depois de você. */
function SummonsLine({ summons, float = false }) {
  return (
    <span ref={float ? rideRef : undefined} className={float ? `${styles.summons} ${styles.float} ${styles.summonsFloat} motion-page` : styles.summons} title={summons.map((s) => `${s.label}: ${s.note}`).join('\n')}>
      Then: {summons.map((s) => s.label).join(', ')}
    </span>
  );
}
