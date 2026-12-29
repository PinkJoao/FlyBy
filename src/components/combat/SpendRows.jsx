// =============================================================================
// SpendRows: as linhas da janela de um gasto do turno, iguais no personagem e no monstro
// =============================================================================
// O QUE FAZ
//   O que a janela de Action, Bonus Action ou Reaction mostra: grupos de linhas com o desenho do que cada uma é, os botões que rolam na própria
//   linha, e as ações básicas em cartões com ícone. O SlotPanel e o TurnPickPanel usam as mesmas peças.
//
// FUNÇÕES
//   SpendWindow({ warn, children }): a janela, com o aviso de gasto já usado.
//   SpendGroup({ title, cards, children }): um título e a lista; `cards` é a grade das ações básicas.
//   SpendRow({ icon, tint, name, detail, value, disabled, onPick, acts }): uma linha. Sem `acts` ela toda é o botão; com eles, cada um rola o seu
//     ({ key, label, title, primary, onClick }).
//   BasicCard({ name, icon, detail, disabled, onPick }): uma ação básica.
//   Mark({ icon, tint }): o desenho de uma linha.
//
// DECISÕES E ARMADILHAS
//   - No computador as linhas ficam em duas colunas; num grupo de uma linha só, ela ocupa as duas.
//   - Uma linha com botões não é tocável no meio: atacar e rolar só o dano são escolhas diferentes, e o toque no nome não diria qual.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import { actionIcon } from '../play/actionIcon';
import styles from './SpendRows.module.css';

/** O desenho de uma linha. */
const Mark = ({ icon, tint }) => <span className={styles.mark} style={tint ? { color: tint } : undefined} aria-hidden="true"><Icon name={icon} /></span>;

/** A janela inteira. */
export function SpendWindow({ warn = null, children }) {
  return (
    <div className={styles.window}>
      {warn && <p className={styles.warn}>{warn}</p>}
      {children}
    </div>
  );
}

/** Um grupo da janela. */
export function SpendGroup({ title, cards = false, children }) {
  return (
    <section className={styles.group}>
      {title && <h3 className={styles.heading}>{title}</h3>}
      <ul className={cards ? styles.cards : styles.list}>{children}</ul>
    </section>
  );
}

/** Uma linha. */
export function SpendRow({ icon, tint = null, name, detail = null, value = null, disabled = false, onPick = null, acts = null }) {
  const main = (
    <>
      <Mark icon={icon} tint={tint} />
      <span className={styles.main}>
        <span className={styles.name}>{name}</span>
        {detail && <span className={styles.detail}>{detail}</span>}
      </span>
      {value && <span className={styles.value} title={`${value} left`}>{value}</span>}
    </>
  );
  if (!acts) return <li><button type="button" className={`${styles.row} ${styles.tap}`} onClick={onPick} disabled={disabled}>{main}</button></li>;
  return (
    <li className={styles.row}>
      {main}
      <span className={styles.acts}>
        {acts.map((a) => <Button key={a.key} size="sm" variant={a.primary ? 'primary' : 'default'} disabled={disabled} onClick={a.onClick} title={a.title} aria-label={a.say}>{a.label}</Button>)}
      </span>
    </li>
  );
}

/** Uma ação básica, com o ícone dela. */
export function BasicCard({ name, icon = actionIcon(name), detail = null, disabled = false, onPick }) {
  return (
    <li>
      <button type="button" className={`${styles.card} ${styles.tap}`} onClick={onPick} disabled={disabled}>
        <Mark icon={icon} />
        <span className={styles.main}>
          <span className={styles.name}>{name}</span>
          {detail && <span className={styles.detail}>{detail}</span>}
        </span>
      </button>
    </li>
  );
}
