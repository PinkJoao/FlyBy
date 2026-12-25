// =============================================================================
// CombatControls: os comandos do combate, por cima da tela
// =============================================================================
// O QUE FAZ
//   Os controles do modo de combate (DDL-0161), que ficam visíveis enquanto o
//   jogador navega pelas abas e pela página:
//   - SlotButton: Action, Bonus Action e Reaction, botão e indicador ao mesmo tempo;
//     o toque abre o que aquele gasto paga (SlotPanel), e sem nada disponível o
//     botão fica desligado.
//   - CombatFloat: no celular, fixos na tela: os três gastos empilhados à esquerda;
//     Next turn, End combat e a rodada à direita, acima do histórico.
//   - HistoryFloat: o histórico do jogador, no mesmo lugar dentro e fora do combate.
//   - CombatDock: no desktop, os MESMOS dois painéis, deitados na base da coluna do
//     histórico (os três gastos; Next turn e End combat); a rodada vai no título do
//     histórico (RoundBadge).
//
// FUNÇÕES
//   SlotButton(props), RoundBadge(props), CombatFloat(props), CombatDock(props).
//   HistoryFloat({ onClick, quiet, dataTour }): o botão do histórico do jogador fora do desktop (DDL-0456); `quiet`, fora de combate, mais apagado.
//   TurnHud({ slots, onPick, float }): os mesmos botões na ficha do monstro do mestre, e um quarto, Legendary, com o número que resta
//     (DDL-0453): `float` no celular, fixos à esquerda; senão na cabeça da ficha. O gasto usado apaga, mas ainda abre: só avisa.
//   CombatReturn(props): fora da página de combate (a cena, a aventura, a ficha da criatura), o pod com a rodada e "Back to
//     combat", que leva de volta a ela (DDL-0388, DDL-0407).
//   TurnButtons(props): Next turn e End combat, nos dois lugares. Numa sessão (`session`, useTableSync), só o "End turn", aceso na
//     vez do jogador: quem passa a vez e encerra é o mestre (DDL-0445). (Os comandos de turno da cena do mestre, TurnFloat e
//     TurnDock, saíram com a página de combate, DDL-0407: lá eles moram na linha de cima.)
//   CombatBar(props): no celular, a barra do pé da página de combate do mestre (DDL-0411): à esquerda o histórico (a lista
//     de iniciativa foi para a faixa do topo, DDL-0418); à direita End combat, voltar uma vez e Next turn, com o
//     nome (DDL-0414); olhando outro ator, "Back to <quem age>" num pod centrado logo acima (`back`).
//   TurnPod(props): End combat, voltar uma vez, a rodada e Next turn num pod só (a CombatBar do celular e o TurnDock;
//     DDL-0416: a rodada entre voltar e Next turn, que é só o ícone, como os outros). `size="sm"` (o TurnDock, DDL-0418):
//     botões de 34 px, o pod mais baixo.
//   TurnDock(props): fora do celular, o mesmo pod no pé da coluna da lista de iniciativa da página de combate (DDL-0414),
//     com o "Back to <quem age>" flutuando acima dele, como no celular (`back`, DDL-0416).
//   BackPod(props): o "Back to <quem age>" em pod (a CombatBar e o TurnDock).
//   SummonsLine(props): "Then: ..." com os summons ativos e a regra de turno de cada um.
//   SLOTS: os três gastos, com o rótulo e o ícone; `available` diz quais ainda dão.
//
// DECISÕES E ARMADILHAS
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
//   - A CombatBar fica no pé da tela, na largura dela: no celular a linha de cima ficava com seis controles de três
//     alturas (o pedido do dono, DDL-0411); o polegar alcança o pé, e a página ganha o espaço da barra embaixo.
//   - O número da rodada rola ao mudar (AnimatedNumber), e a barra do pé e o pod de volta sobem do pé ao surgir
//     (motion-rise), como as gavetas (DDL-0413).
//   - O "Back to combat" (CombatReturn) diz "Back to" e "combat" em duas linhas (DDL-0414): mais estreito, com a rodada ao
//     lado. Ele e as colunas fixas sobem e descem por transição quando a barra de abas gruda no pé ou sai dele (o
//     --dock-h muda de uma vez): antes pulavam.
//   - Voltar uma vez (o ícone do Next turn espelhado) fica desligado quando não há para onde voltar (`canPrev`).
// -----------------------------------------------------------------------------

import { createPortal } from 'react-dom';
import AnimatedNumber from '../common/AnimatedNumber';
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
  return createPortal(<div className={`${styles.pod} ${styles.float} ${styles.left} motion-page`} role="group" aria-label="Turn">{buttons}</div>, document.body);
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
function TurnButtons({ onNextTurn, onEndCombat, session = null, size }) {
  const cls = size === 'sm' ? `${styles.btn} ${styles.cmd} ${styles.sm}` : `${styles.btn} ${styles.cmd}`;
  if (session) {
    return (
      <button type="button" className={session.mine ? `${styles.btn} ${size === 'sm' ? styles.sm : ''} ${styles.next}` : cls} onClick={session.end} disabled={!session.mine || session.ending} aria-label="End turn" title={session.mine ? 'End your turn' : 'Not your turn'}>
        <Icon name="nextTurn" />
      </button>
    );
  }
  return (
    <>
      <button type="button" className={cls} onClick={onNextTurn} aria-label="Next turn" title="Next turn">
        <Icon name="nextTurn" />
      </button>
      <button type="button" className={`${cls} ${styles.end}`} onClick={onEndCombat} aria-label="End combat" title="End combat">
        <Icon name="endCombat" />
      </button>
    </>
  );
}

/**
 * No celular: os gastos à esquerda e os comandos e a rodada à direita, fixos na tela.
 * @param {{ round: number, available: object, onPick: Function, onNextTurn: Function, onEndCombat: Function, dataTour?: string }} props
 */
export function CombatFloat({ round, available, onPick, onNextTurn, onEndCombat, session = null, dataTour, summons = [] }) {
  return createPortal(
    <>
      <div className={`${styles.pod} ${styles.float} ${styles.left} motion-page`} data-tour={dataTour}>
        {SLOTS.map((s) => (
          <SlotButton key={s.slot} {...s} available={!!available[s.slot]} onPick={onPick} />
        ))}
      </div>
      <div className={`${styles.pod} ${styles.float} ${styles.right} ${styles.above} motion-page`}>
        <RoundBadge round={round} compact />
        <TurnButtons onNextTurn={onNextTurn} onEndCombat={onEndCombat} session={session} />
      </div>
      {summons.length > 0 && <SummonsLine summons={summons} className={`${styles.float} ${styles.summonsFloat} motion-page`} />}
    </>,
    document.body,
  );
}

/** O histórico do jogador, sempre à mão. */
export function HistoryFloat({ onClick, quiet = false, dataTour }) {
  return createPortal(
    <div className={[styles.pod, styles.float, styles.right, quiet ? styles.quiet : null].filter(Boolean).join(' ')}>
      <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={onClick} aria-label="History" title="History" data-tour={dataTour}>
        <Icon name="history" />
      </button>
    </div>,
    document.body,
  );
}

/** End combat, voltar uma vez, a rodada e Next turn num pod só. */
function TurnPod({ round, onPrev, canPrev, onNextTurn, onEndCombat, tour, size }) {
  const sm = size === 'sm' ? ` ${styles.sm}` : '';
  return (
    <span className={size === 'sm' ? `${styles.pod} ${styles.podSm}` : styles.pod} data-tour={tour}>
      <button type="button" className={`${styles.btn}${sm} ${styles.cmd} ${styles.end}`} onClick={onEndCombat} aria-label="End combat" title="End combat">
        <Icon name="endCombat" />
      </button>
      <button type="button" className={`${styles.btn}${sm} ${styles.cmd} ${styles.prev}`} onClick={onPrev} disabled={!canPrev} aria-label="Previous turn" title="Back one turn">
        <Icon name="nextTurn" />
      </button>
      <RoundBadge round={round} compact />
      <button type="button" className={`${styles.btn}${sm} ${styles.next}`} onClick={onNextTurn} aria-label="Next turn" title="Next turn">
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

/**
 * No celular, o pé da página de combate do mestre (DDL-0411).
 * @param {{ waiting: number, onList: Function, onHistory: Function, onNextTurn: Function, onPrev: Function, canPrev: boolean,
 *   onEndCombat: Function, back?: { label: string, onClick: Function }|null, listTour?: string, historyTour?: string, turnTour?: string }} props
 */
export function CombatBar({ round, onHistory, onNextTurn, onPrev, canPrev, onEndCombat, back = null, historyTour, turnTour }) {
  return createPortal(
    <div className={`${styles.bar} motion-rise`}>
      {back && <BackPod back={back} />}
      <div className={styles.barRow}>
        <span className={styles.pod}>
          <button type="button" className={`${styles.btn} ${styles.cmd}`} onClick={onHistory} aria-label="History" title="History" data-tour={historyTour}>
            <Icon name="history" />
          </button>
        </span>
        <TurnPod round={round} onPrev={onPrev} canPrev={canPrev} onNextTurn={onNextTurn} onEndCombat={onEndCombat} tour={turnTour} />
      </div>
    </div>,
    document.body,
  );
}

/**
 * Fora do celular, os comandos de turno no pé da coluna da lista de iniciativa (DDL-0414).
 * @param {{ onNextTurn: Function, onPrev: Function, canPrev: boolean, onEndCombat: Function, tour?: string }} props
 */
export function TurnDock({ round, onNextTurn, onPrev, canPrev, onEndCombat, back = null, tour }) {
  return (
    <div className={styles.turnDock}>
      {back && <BackPod back={back} className={styles.dockBack} />}
      <TurnPod round={round} onPrev={onPrev} canPrev={canPrev} onNextTurn={onNextTurn} onEndCombat={onEndCombat} tour={tour} size="sm" />
    </div>
  );
}

/**
 * Fora da cena, um combate em curso: a rodada e "Back to combat" (DDL-0388).
 * @param {{ round: number, label: string, onClick: Function }} props
 */
export function CombatReturn({ round, label, onClick }) {
  return createPortal(
    <button type="button" className={`${styles.pod} ${styles.backPod} ${styles.float} ${styles.right} ${styles.returnPod} motion-rise`} onClick={onClick} title={label}>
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
export function CombatDock({ available, onPick, onNextTurn, onEndCombat, session = null, dataTour, summons = [] }) {
  return (
    <div className={styles.dock} data-tour={dataTour}>
      <span className={styles.pod}>
        {SLOTS.map((s) => (
          <SlotButton key={s.slot} {...s} available={!!available[s.slot]} onPick={onPick} />
        ))}
      </span>
      <span className={styles.pod}>
        <TurnButtons onNextTurn={onNextTurn} onEndCombat={onEndCombat} session={session} />
      </span>
      {summons.length > 0 && <SummonsLine summons={summons} />}
    </div>
  );
}

/** A linha dos summons no controle de turno (U6, DDL-0193): quem age depois de você. */
function SummonsLine({ summons, className = '' }) {
  return (
    <span className={`${styles.summons} ${className}`} title={summons.map((s) => `${s.label}: ${s.note}`).join('\n')}>
      Then: {summons.map((s) => s.label).join(', ')}
    </span>
  );
}
