// =============================================================================
// OrderPanel: a ordem do combate à esquerda da tela, a mesma do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   Fora do celular, a coluna da esquerda: em cima o voltar e onde a luta está, no meio a ordem (OrderList), que rola sozinha, e no pé de quem é a vez, a
//   última notícia, a rodada e os botões que passam a vez.
//
// FUNÇÕES
//   OrderPanel(props): `head` (a linha do alto), `chips` (o que pede resposta), `rows` e o resto da OrderList, `title`, `news`, `dot`, `fix` e `stale` como no
//     OrderHud, `turn` e `session` como na CombatBar, `label`, `tour` (a lista) e `turnTour` (o pé).
//   PanelHead({ back, title, sub, children }): a linha do alto: o voltar, "Combat", onde ela está, e os botões da direita.
//   TurnBox(props): o pé da coluna.
//
// DECISÕES E ARMADILHAS
//   - A vez faz parte da coluna, não flutua: a lista rola e acaba onde o pé começa, sem nada coberto.
//   - Encerrar e voltar uma vez são só de quem conduz a luta: o mestre, ou o jogador sem mesa (que só encerra).
// -----------------------------------------------------------------------------

import AnimatedNumber from '../common/AnimatedNumber';
import Icon from '../common/Icon';
import OrderList from './OrderList';
import styles from './Order.module.css';

/** A linha do alto da coluna. */
export function PanelHead({ back, title = 'Combat', sub, children = null }) {
  return (
    <div className={styles.head}>
      {back}
      <span className={styles.where}>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {children}
    </div>
  );
}

/** De quem é a vez, a rodada e os botões que a passam. */
function TurnBox({ title, news, dot, fix, stale, turn, session, tour }) {
  return (
    <div className={styles.box} data-tour={tour}>
      <div className={styles.boxLine}>
        <span className={styles.boxTitle}>
          {dot}
          <span role="status">{title}</span>
        </span>
        <span className={styles.round} aria-label={`Round ${turn.round}`} title={`Round ${turn.round}`}>Round <AnimatedNumber value={turn.round} /></span>
      </div>
      {news && <span key={news.id} className={`${styles.boxNews} motion-page`}>{news.text}</span>}
      {stale && fix && <div className={styles.boxFix}>{fix}</div>}
      <div className={styles.cmds}>
        {!session && <button type="button" className={`${styles.cmd} ${styles.end}`} onClick={turn.onEndCombat} aria-label="End combat" title="End combat"><Icon name="endCombat" /></button>}
        {!session && turn.onPrev && <button type="button" className={`${styles.cmd} ${styles.prev}`} onClick={turn.onPrev} disabled={!turn.canPrev} aria-label="Previous turn" title="Back one turn"><Icon name="nextTurn" /></button>}
        <button
          type="button"
          className={`${styles.cmd} ${styles.go} ${turn.ready ? styles.ready : ''}`}
          onClick={session ? session.end : turn.onNextTurn}
          disabled={session ? !session.mine || session.ending : false}
          title={session && !session.mine ? 'Not your turn' : undefined}
        >
          {session ? 'End turn' : 'Next turn'}
          <Icon name="nextTurn" />
        </button>
      </div>
    </div>
  );
}

/**
 * A coluna da ordem.
 * @param {{ head: any, chips?: any[], rows: object[], title: string, news?: { id: string, text: string }|null, dot?: any, fix?: any, stale?: boolean, turn: object,
 *   session?: object|null, label?: string, tour?: string, turnTour?: string, onPick?: Function|null, onHp?: Function|null, waiting?: object[], onJoin?: Function }} props
 */
export default function OrderPanel({ head, chips = [], rows, title, news = null, dot = null, fix = null, stale = false, turn, session = null, label = 'Combat', tour, turnTour, ...list }) {
  return (
    <section className={`${styles.panel} ${stale ? styles.stale : ''}`} aria-label={label} data-order-panel="">
      {head}
      {chips.length > 0 && <div className={styles.panelChips}>{chips}</div>}
      <div className={`${styles.scroll} fade-scroll`}>
        <OrderList rows={rows} tour={tour} {...list} />
      </div>
      <TurnBox title={title} news={news} dot={dot} fix={fix} stale={stale} turn={turn} session={session} tour={turnTour} />
    </section>
  );
}
