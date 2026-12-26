// =============================================================================
// StatCard: os cartões do topo das fichas (PV, CA, deslocamento, iniciativa e os seis atributos)
// =============================================================================
// O QUE FAZ
//   O mesmo cartão na ficha do personagem, em Build e em Play, e na do monstro (DDL-0484): o número, o rótulo e um ícone grande ao fundo.
//   O toque o vira (FlipCard), abre uma janela ou rola.
//
// FUNÇÕES
//   StatTop({ children }): a coluna das duas grades.
//   StatGrid({ kind, tour, children }): a grade: `kind` "tiles" (quatro numa linha, ou dois por linha) ou "abilities" (seis, ou três).
//   StatCard(props): um número. `value`, `label`, `small` (depois do número), `note` (uma linha a mais), `changed` (a cor do que um efeito
//     mudou), `mark` (o ícone), `fill` (o fundo: os PV líquidos), `foot` (o que vai no pé), `text` (o valor é um texto), e o que o FlipCard aceita.
//   AbilityCard(props): um atributo: `ability` ({ ability, score, mod, note }), e o que o FlipCard aceita.
//   CardRows({ rows, empty }): as linhas do verso, trios [nome, valor, mudado]; `ROOM` é quantas cabem. CardButtons({ children }), CardButton(props): os botões do verso; `roll` rola.
//   CardStepper(props): o contador em pílula do verso, com o nome para o leitor de tela. CardFoot({ children }): a linha miúda embaixo dele; CardLink(props): a que abre a janela.
//   MoveTrack({ left, speed }): os passos do turno no pé do cartão: o que já andou, e uma pegada onde está.
//
// DECISÕES E ARMADILHAS
//   - A grade se mede pelo lugar que tem (@container), não pela tela: o centro da página de combate é estreito num computador.
//   - O verso tem a altura da frente: no máximo três linhas, ou uma linha de botões. O que é mais que isso abre numa janela.
//   - O nome inteiro do atributo cabe em três por linha a 375 px; mais estreito que isso ele encolhe com reticências.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { ABILITY_FULL } from '../builder/labels';
import RollButton from '../play/RollButton';
import AnimatedNumber from './AnimatedNumber';
import FlipCard from './FlipCard';
import Icon from './Icon';
import Stepper from './Stepper';
import styles from './StatCard.module.css';

/** Quantas linhas cabem no verso. */
export const ROOM = 3;

/** A coluna das duas grades. */
export function StatTop({ children }) {
  return <div className={styles.top}>{children}</div>;
}

/** A grade dos cartões. */
export function StatGrid({ kind = 'tiles', tour, children }) {
  return (
    <div className={styles.box} data-tour={tour}>
      <div className={styles[kind]} role="group" aria-label={kind === 'abilities' ? 'Abilities' : 'Key numbers'}>{children}</div>
    </div>
  );
}

/** Um número do topo. */
export function StatCard({ value, label, small = null, note = null, changed = false, mark = null, fill = null, foot = null, text = false, ...card }) {
  const front = (
    <>
      {fill}
      {mark && <span className={styles.mark} aria-hidden="true"><Icon name={mark} /></span>}
      <span className={[styles.value, text && styles.text, changed && styles.changed].filter(Boolean).join(' ')}>
        {text ? value : <AnimatedNumber value={value} />}
        {small != null && <span className={styles.small}>{small}</span>}
      </span>
      <span className={styles.label}>{label}</span>
      {note && <span className={styles.note}>{note}</span>}
      {foot}
    </>
  );
  return <FlipCard label={label} front={front} {...card} className={styles.tile} />;
}

/** Um atributo. */
export function AbilityCard({ ability, ...card }) {
  const name = ABILITY_FULL[ability.ability];
  const front = (
    <>
      <span className={styles.name}>{name}</span>
      <AnimatedNumber value={ability.score} className={styles.score} />
      <AnimatedNumber value={ability.mod} className={styles.mod}>{formatBonus(ability.mod)}</AnimatedNumber>
      {ability.note && <span className={styles.label}>{ability.note}</span>}
    </>
  );
  return <FlipCard label={name} front={front} {...card} className={styles.ability} />;
}

/** As linhas do verso. */
export function CardRows({ rows, empty = null }) {
  if (!rows.length) return empty && <CardFoot>{empty}</CardFoot>;
  return (
    <span className={styles.rows}>
      {rows.map(([name, value, changed], i) => (
        <span key={`${name}-${i}`} className={styles.row}>
          <span className={styles.rowName}>{name}</span>
          <span className={changed ? `${styles.rowValue} ${styles.changed}` : styles.rowValue}>{value}</span>
        </span>
      ))}
    </span>
  );
}

/** Os botões do verso. */
export function CardButtons({ children }) {
  return <div className={styles.buttons}>{children}</div>;
}

/** Um botão do verso. */
export function CardButton({ icon = null, label, value = null, lit = false, title, disabled = false, onClick = null, roll = null }) {
  const cls = lit ? `${styles.button} ${styles.lit}` : styles.button;
  const body = (
    <>
      {icon && <Icon name={icon} />}
      {label && <span>{label}</span>}
      {value != null && <strong>{value}</strong>}
    </>
  );
  if (roll) return <RollButton className={cls} press title={title} onRoll={roll}>{body}</RollButton>;
  return <button type="button" className={cls} title={title} aria-label={label ? undefined : title} disabled={disabled} onClick={onClick}>{body}</button>;
}

/** O contador do verso. */
export function CardStepper({ children = null, ...props }) {
  return (
    <div className={styles.pill}>
      <Stepper size="card" {...props} />
      {children}
    </div>
  );
}

/** A linha miúda do verso. */
export function CardFoot({ children }) {
  return <span className={styles.foot}>{children}</span>;
}

/** A linha miúda que abre a janela do número. */
export function CardLink({ children, onClick, title }) {
  return <button type="button" className={styles.link} title={title} onClick={onClick}>{children}</button>;
}

/** Os passos do turno. */
export function MoveTrack({ left, speed }) {
  const gone = speed > 0 ? Math.max(0, Math.min(1, 1 - left / speed)) : 0;
  return (
    <span className={styles.track} style={{ '--gone': gone }} aria-hidden="true">
      <span className={styles.foothold}><Icon name="move" /></span>
    </span>
  );
}
