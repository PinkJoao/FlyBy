// =============================================================================
// WornBoard: o que o personagem veste e segura, em encaixes
// =============================================================================
// O QUE FAZ
//   As duas mãos, a armadura, o que se veste (anéis, capas, botas; DDL-0488) e as sintonias, lado a lado no alto da aba Inventory (DDL-0486). Tocar no ocupado abre o item; no vazio, a janela
//   só com o que cabe ali, cada item com o que ele mudaria na ficha. O que está em uso sem encaixe (um foco, a terceira arma) fica numa linha.
//
// FUNÇÕES
//   Socket(props): um encaixe. WornBoard(props): os encaixes.
//   FitPicker(props): a janela do que cabe num encaixe: `candidates`, `preview(entry)` (o que mudaria), `onPick`.
//   ChangeLine(props): "Armor Class 12 16", com o valor de antes riscado.
//
// DECISÕES E ARMADILHAS
//   - Quem veste e tira continua sendo a aba (o toggle de sempre, com o aviso da sintonia): aqui é só o desenho.
//   - O encaixe fechado por uma arma de duas mãos não é um botão morto: diz por quê e abre a arma.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import PreviewLayer from '../common/PreviewLayer';
import Tag from '../common/Tag';
import Thumb from '../common/Thumb';
import { itemTint } from '../common/damageTint';
import { RARITY_COLOR, GROUP_ICONS, cap, metaParts, nameOf, thumbOf } from './inventoryDisplay';
import { slotLine } from './wornSlots';
import styles from './WornBoard.module.css';

const KIND = { main: 'weapon', off: 'shield or one-handed weapon', armor: 'armor', worn: 'ring, cloak, boots or clothes to wear' };

/** O que mudou, em pares. */
export function ChangeLine({ changes, empty = null }) {
  if (!changes.length) return empty ? <span className={styles.same}>{empty}</span> : null;
  return (
    <span className={styles.changes}>
      {changes.map((c) => <span key={c.key} className={c.to > c.from ? styles.up : styles.down}>{c.label} <s>{c.from}</s> <b>{c.to}</b></span>)}
    </span>
  );
}

/** Um encaixe. */
function Socket({ slot, main, db, onInfo, onEmpty }) {
  const { entry } = slot;
  if (!entry && slot.blocked) {
    return (
      <button type="button" className={`${styles.socket} ${styles.blocked}`} onClick={() => onInfo(main)} title={`${nameOf(main)} takes both hands`}>
        <Icon name={GROUP_ICONS.weapon} />
        <span className={styles.name}>Both hands</span>
      </button>
    );
  }
  if (!entry) {
    return (
      <button type="button" className={`${styles.socket} ${styles.empty}`} onClick={() => onEmpty(slot)} data-socket={slot.key}>
        <Icon name={slot.icon} />
        <span className={styles.name}>{slot.label}</span>
      </button>
    );
  }
  const color = RARITY_COLOR[entry.rarity];
  return (
    <button type="button" className={slot.over ? `${styles.socket} ${styles.over}` : styles.socket} style={color ? { '--rarity': color } : undefined} onClick={() => onInfo(entry)} title={`About ${nameOf(entry)}`} data-socket={slot.key}>
      <Thumb src={thumbOf(entry, db)} icon={GROUP_ICONS[entry.group] ?? GROUP_ICONS.other} tint={itemTint(entry.raw)} width={44} className={styles.art} />
      <span className={styles.name}>{nameOf(entry)}</span>
      {slotLine(entry) && <span className={styles.line}>{slotLine(entry)}</span>}
    </button>
  );
}

/** Os encaixes do que está em uso. */
export default function WornBoard({ worn, attuned, max, db, onInfo, onEmpty, onBonds, note }) {
  const main = worn.slots[0].entry;
  return (
    <section className={styles.board} aria-label="In use">
      <div className={styles.row}>
        {[...worn.slots, ...worn.worn].map((s) => <Socket key={s.key} slot={s} main={main} db={db} onInfo={onInfo} onEmpty={onEmpty} />)}
      </div>
      <button type="button" className={styles.bondHead} onClick={onBonds} title="Your bonds with magic items">
        Attunement <b className={attuned > max ? styles.tooMany : undefined}>{attuned} / {max}</b>
      </button>
      <div className={styles.row}>
        {worn.bonds.map((s) => <Socket key={s.key} slot={s} db={db} onInfo={onInfo} onEmpty={onEmpty} />)}
      </div>
      {worn.also.length > 0 && (
        <div className={styles.also}>
          <span>Also in use</span>
          {worn.also.map((e) => (
            <Button key={e.uid} size="sm" onPage onClick={() => onInfo(e)} title={`About ${nameOf(e)}`}>{nameOf(e)}</Button>
          ))}
        </div>
      )}
      {note && <p className={styles.note} role="status">{note}</p>}
    </section>
  );
}

/** A janela do que cabe num encaixe. */
export function FitPicker({ slot, candidates, db, preview, onPick, onClose }) {
  const bond = slot.key.startsWith('bond');
  return (
    <PreviewLayer onClose={onClose} title={bond ? 'Attune to an item' : slot.entry ? `Swap ${nameOf(slot.entry)}` : slot.key === 'worn' ? 'Wear an item' : `Choose for: ${slot.label}`} z={120} maxWidth={480}>
      {slot.key === 'worn' && candidates.length > 0 && <p className={styles.help}>Items that need a bond are worn through Attunement.</p>}
      {bond && <p className={styles.help}>Some magic items only work after you bond with them. A bond takes a Short Rest.</p>}
      {candidates.length === 0 ? (
        <p className={styles.help}>{bond ? 'You carry no other item that needs a bond.' : `You carry no other ${KIND[slot.key]}.`} The Shop sells more.</p>
      ) : (
        <ul className={styles.fits}>
          {candidates.map((e) => (
            <li key={e.uid}>
              <button type="button" className={styles.fit} onClick={() => onPick(e)}>
                <Thumb src={thumbOf(e, db)} icon={GROUP_ICONS[e.group] ?? GROUP_ICONS.other} tint={itemTint(e.raw)} width={44} className={styles.art} />
                <span className={styles.fitText}>
                  <span className={styles.fitName}>{nameOf(e)} {e.rarity && <Tag color={RARITY_COLOR[e.rarity]}>{cap(e.rarity)}</Tag>}</span>
                  <span className={styles.line}>{[slotLine(e), ...metaParts(e)].filter(Boolean).join(' • ')}</span>
                  <ChangeLine changes={preview(e)} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </PreviewLayer>
  );
}
