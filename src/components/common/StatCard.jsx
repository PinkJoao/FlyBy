// =============================================================================
// StatCard: os cartões do topo das fichas (PV, CA, deslocamento, iniciativa e os seis atributos)
// =============================================================================
// O QUE FAZ
//   O mesmo cartão na ficha do personagem, em Build e em Play, e na do monstro (DDL-0484): o número, o rótulo e um ícone grande ao fundo.
//   Os quatro grandes crescem e mostram a conta inteira (ExpandCard, DDL-0488), abrem uma janela ou rolam; os seis atributos viram (FlipCard).
//
// FUNÇÕES
//   StatTop({ children }): a coluna das duas grades.
//   StatGrid({ kind, tour, children }): a grade: `kind` "tiles" (quatro numa linha, ou dois por linha) ou "abilities" (seis, ou três).
//   StatCard(props): um número. `value`, `label`, `small` (depois do número), `note` (uma linha a mais), `changed` (a cor do que um efeito
//     mudou), `mark` (o ícone), `fill` (o fundo: os PV líquidos), `foot` (o que vai no pé), `text` (o valor é um texto), `body` (o que
//     aparece ao crescer), e o que o ExpandCard aceita.
//   AbilityCard(props): um atributo: `ability` ({ ability, score, mod, note }), e o que o FlipCard aceita. O modificador leva "Mod" ao lado.
//   CardRows({ rows, empty }): as linhas do corpo, [nome, valor, mudado, nota]. CardButtons({ children }), CardButton(props): os botões; `roll` rola.
//   CardStepper(props): o contador padrão, na largura do cartão. CardFoot({ children }): a linha miúda embaixo dele; CardLink(props): a que abre a janela.
//   MoveTrack({ left, speed }): os passos do turno no pé do cartão: o que já andou, e uma pegada onde está.
//
// DECISÕES E ARMADILHAS
//   - A grade se mede pelo lugar que tem (@container), não pela tela: o centro da página de combate é estreito num computador.
//   - "Mod +3" numa linha só, a exceção ao nome por extenso (DDL-0495): o "Modifier" embaixo do número deixava o cartão mais alto. O verso, em Build, tem a base e o bônus; o total já está na frente.
//   - O nome inteiro do atributo cabe em três por linha a 375 px; mais estreito que isso ele encolhe com reticências.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { ABILITY_FULL } from '../builder/labels';
import RollButton from '../play/RollButton';
import AnimatedNumber from './AnimatedNumber';
import ExpandCard from './ExpandCard';
import FlipCard from './FlipCard';
import Icon from './Icon';
import Stepper from './Stepper';
import styles from './StatCard.module.css';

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
export function StatCard({ value, label, small = null, note = null, changed = false, mark = null, fill = null, foot = null, text = false, body = null, ...card }) {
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
  return <ExpandCard front={front} {...card} className={styles.tile}>{body}</ExpandCard>;
}

/** Um atributo. */
export function AbilityCard({ ability, ...card }) {
  const name = ABILITY_FULL[ability.ability];
  const front = (
    <>
      <span className={styles.name}>{name}</span>
      <AnimatedNumber value={ability.score} className={styles.score} />
      <span className={styles.mod}><span className={styles.modWord}>Mod</span> <AnimatedNumber value={ability.mod}>{formatBonus(ability.mod)}</AnimatedNumber></span>
      {ability.note && <span className={styles.label}>{ability.note}</span>}
    </>
  );
  return <FlipCard label={name} front={front} {...card} className={styles.ability} />;
}

/** As linhas do corpo. */
export function CardRows({ rows, empty = null }) {
  if (!rows.length) return empty && <CardFoot>{empty}</CardFoot>;
  return (
    <span className={styles.rows}>
      {rows.map(([name, value, changed, note], i) => (
        <span key={`${name}-${i}`} className={styles.row}>
          <span className={styles.rowName}>{name}{note && <small>{note}</small>}</span>
          <span className={changed ? `${styles.rowValue} ${styles.changed}` : styles.rowValue}>{value}</span>
        </span>
      ))}
    </span>
  );
}

/** Os botões lado a lado. */
export function CardButtons({ children }) {
  return <div className={styles.buttons}>{children}</div>;
}

/** Um dos botões. */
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

/** O contador, na largura do cartão. */
export function CardStepper(props) {
  return <Stepper size="md" block {...props} />;
}

/** A linha miúda. */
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
