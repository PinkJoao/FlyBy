// =============================================================================
// OrderPanel: a ordem do combate à esquerda da tela, a mesma do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   Fora do celular, a coluna da esquerda: em cima o voltar e onde a luta está, logo abaixo de quem é a vez e a última notícia, e a ordem
//   (OrderList), que rola sozinha. Os botões que passam a vez flutuam ao pé da ficha, como no celular (CombatBar).
//
// FUNÇÕES
//   OrderPanel(props): `head` (a linha do alto), `chips` (o que pede resposta), `rows` e o resto da OrderList, `title`, `news`, `dot`, `fix` e `stale` como no
//     OrderHud, `label` e `tour` (a lista).
//   PanelHead({ back, title, sub, children }): a linha do alto: o voltar, "Combat", onde ela está, e os botões da direita.
//   TurnLine(props): de quem é a vez.
//
// DECISÕES E ARMADILHAS
//   - De quem é a vez fica em cima, como na linha do HUD do celular: é a primeira coisa que se procura na coluna.
// -----------------------------------------------------------------------------

import OrderList from './OrderList';
import styles from './Order.module.css';

/** A linha do alto da coluna. */
export function PanelHead({ back, title = 'Combat', sub, children = null }) {
  return (
    <div className={styles.head}>
      {back}
      <span className={styles.where}>
        <b>{title}</b>
        {sub && <small data-scene-name="">{sub}</small>}
      </span>
      {children}
    </div>
  );
}

/** De quem é a vez e o que acabou de acontecer, como na linha do HUD do celular. */
function TurnLine({ title, news, dot, fix, stale }) {
  return (
    <div className={styles.turnLine}>
      <span className={styles.boxTitle}>
        {dot}
        <span role="status">{title}</span>
      </span>
      {news && <span key={news.id} className={`${styles.boxNews} motion-page`}>{news.text}</span>}
      {stale && fix && <div className={styles.boxFix}>{fix}</div>}
    </div>
  );
}

/**
 * A coluna da ordem.
 * @param {{ head: any, chips?: any[], rows: object[], title: string, soon?: string|null, news?: { id: string, text: string }|null, dot?: any, fix?: any, stale?: boolean,
 *   label?: string, tour?: string, onPick?: Function|null, onHp?: Function|null, waiting?: object[], onJoin?: Function }} props
 */
export default function OrderPanel({ head, chips = [], rows, title, soon = null, news = null, dot = null, fix = null, stale = false, label = 'Combat', tour, ...list }) {
  return (
    <section className={`${styles.panel} ${stale ? styles.stale : ''}`} aria-label={label} data-order-panel="" data-flip="order" data-flip-from="left" data-flip-far="">
      {head}
      <TurnLine title={soon ? `${title}. ${soon}` : title} news={news} dot={dot} fix={fix} stale={stale} />
      {chips.length > 0 && <div className={styles.panelChips}>{chips}</div>}
      <div className={`${styles.scroll} fade-scroll`}>
        <OrderList rows={rows} tour={tour} {...list} />
      </div>
    </section>
  );
}
