// =============================================================================
// CreatureParts: as peças da ficha de um monstro ou NPC, iguais em Build, em Play e no combate
// =============================================================================
// O QUE FAZ
//   A leitura do bloco numa ficha só: o que muda entre os modos é o que o toque faz. Os números e os atributos são os cartões do
//   personagem (common/StatCard).
//
// FUNÇÕES
//   CreatureHead({ art, hue, seed, size, side, onArt, artLabel, life, name, onName, nameLabel, placeholder, sub, source, aside }): o retrato em cena
//     (LivePortrait, com a vida dele em `life`), o nome e a linha do bloco; com `onName` o nome é um campo.
//     `headRef` recebe o bloco: é ele que se dobra na linha do topo (TopRow).
//   SkillRow({ skills, onSkill, onEdit }): as perícias que rolam, `{ code, label, bonus }`.
//   FactLine({ facts, onEdit }): defesas, sentidos, idiomas e o resto do bloco numa frase, em pares [rótulo, texto, chave].
//   LineRow({ name, tags, entries, pips, acts, onName, mark, removed, onEdit }): uma ação, um traço ou uma magia: o nome, os botões e o texto.
//   LineSection({ title, aside, children, onAdd, addLabel, addText }): o quadro de um custo, com as linhas dentro.
//   Lit({ value, children }): um número que acende ao mudar (useWave).
//   Claws({ made, total }): os golpes do Multiattack, uma garra riscada para cada um que já foi. RechargeDie({ roll }): o dado de recarga da
//     vez, que cai com o número; `roll` é { total, back, id }.
//   ClampText({ entries, lines }): o texto em três linhas, e "More" quando ele passa disso.
//   Mark({ kind }): "changed" ou "new", ao lado do que o mestre mudou.
//
// DECISÕES E ARMADILHAS
//   - O custo é o título do quadro: a linha não o repete (JF4).
//   - O texto só ganha "More" quando não cabe, medido na tela (a mesma linha cabe no computador e não no celular). A altura é
//     cortada por max-height, não por line-clamp: o texto do bloco tem listas e parágrafos dentro.
//   - Uma ou duas linhas a mais aparecem inteiras: o "More" ocuparia o lugar delas.
//   - No celular os botões ficam depois do texto; na tela larga, na linha do nome.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef, useState } from 'react';
import useWave from '../../hooks/useWave';
import { formatBonus } from '../../engine/math';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import SourceTag from '../common/SourceTag';
import Tag from '../common/Tag';
import LivePortrait from '../common/LivePortrait';
import NameDice from '../common/NameDice';
import RollButton from '../play/RollButton';
import rows from '../builder/SpellbookTab.module.css';
import styles from './CreatureParts.module.css';

/** A marca do que o mestre mudou. */
export function Mark({ kind }) {
  return kind ? <Tag tone="info">{kind}</Tag> : null;
}

/** A imagem, o nome e a linha do bloco. */
export function CreatureHead({ headRef = null, art, hue, seed, size = 88, side = null, onArt = null, artLabel = '', life = null, name, onName = null, nameLabel, placeholder, dice = null, sub, source, aside = null }) {
  const field = onName && <input className={styles.nameField} value={name} onChange={(e) => onName(e.target.value)} placeholder={placeholder} aria-label={nameLabel} />;
  return (
    <div ref={headRef} className={styles.head} data-flip="who" data-flip-fade="move" data-fold-from={headRef ? '' : undefined}>
      <LivePortrait round size={size} src={art?.src} icon={art?.icon} hue={hue} seed={seed} side={side} onClick={onArt} title={artLabel}>{life}</LivePortrait>
      <div className={styles.title}>
        {field ? (dice ? <NameDice {...dice} name={name} onName={onName}>{field}</NameDice> : field) : <h2 className={styles.name}>{name}{source && <SourceTag className={styles.source} source={source} />}</h2>}
        <span className={styles.sub}>{sub}</span>
      </div>
      {aside && <span className={styles.aside}>{aside}</span>}
    </div>
  );
}

/** Um número que acende ao mudar. */
function Lit({ value, children }) {
  const ref = useRef(null);
  useWave(ref, value);
  return <strong ref={ref}>{children}</strong>;
}

/** As garras do Multiattack. */
export function Claws({ made, total }) {
  if (!total) return null;
  return (
    <span className={styles.claws} data-claws="" role="img" aria-label={`${Math.min(made, total)} of ${total} attacks made this turn`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} className={i < made ? styles.clawed : undefined} viewBox="0 0 26 26" aria-hidden="true"><path pathLength="1" d="M8 3L5 23M15 3l-3 20M22 3l-3 20" /></svg>
      ))}
    </span>
  );
}

/** O dado de recarga da vez. */
export function RechargeDie({ roll }) {
  if (!roll) return null;
  return <span key={roll.id} className={roll.back ? `${styles.die} ${styles.dieBack}` : styles.die} role="img" aria-label={`Recharge rolled ${roll.total}: ${roll.back ? 'ready again' : 'still spent'}`}>{roll.total}</span>;
}

/** As perícias que rolam. */
export function SkillRow({ skills, onSkill, onEdit = null, label = 'Skills', titleOf = (s) => `${s.label} check` }) {
  if (!skills.length && !onEdit) return null;
  return (
    <div className={styles.skills} role="group" aria-label={label}>
      {skills.map((s) => (
        <RollButton key={s.code} className={styles.skill} title={onEdit ? 'Change the skills' : titleOf(s)} onRoll={(quick) => (onEdit ? onEdit() : onSkill(s.code, quick))}>
          {s.label} <Lit value={s.bonus}>{formatBonus(s.bonus)}</Lit>
        </RollButton>
      ))}
      {onEdit && !skills.length && <button type="button" className={styles.skill} onClick={onEdit}>No skills</button>}
    </div>
  );
}

const ADD_FACT = { speed: 'Fly, swim, climb', resist: 'Resistance', immune: 'Immunity', vulnerable: 'Vulnerability', senses: 'Sense', languages: 'Language' };
/** O resto do bloco numa frase. */
export function FactLine({ facts, onEdit = null }) {
  const list = facts.filter(([, text]) => text);
  if (onEdit) {
    return (
      <>
        {list.length > 0 && (
          <div className={`${styles.factGrid} ${styles.edit}`}>
            {list.map(([label, text, key, mark]) => (
              <button key={key} type="button" className={styles.fact} data-press onClick={() => onEdit(key)} aria-label={`Change ${label}`}>
                <strong>{label}</strong>
                <span>{text}</span>
                <Mark kind={mark} />
              </button>
            ))}
          </div>
        )}
        {list.length < facts.length && (
          <div className={styles.skills}>
            {facts.filter(([, text]) => !text).map(([, , key]) => <Chip key={key} add onClick={() => onEdit(key)}>{ADD_FACT[key]}</Chip>)}
          </div>
        )}
      </>
    );
  }
  if (!list.length) return null;
  return <p className={styles.facts}>{list.map(([label, text], i) => <span key={label}>{i > 0 && ' '}<strong>{label}</strong> {text}.</span>)}</p>;
}

/** O texto em três linhas, e "More" quando não cabe. */
export function ClampText({ entries, lines = 3 }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined;
    const look = () => setLong(el.scrollHeight > parseFloat(getComputedStyle(el).lineHeight) * (lines + 2) + 2);
    look();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const seen = new ResizeObserver(look);
    seen.observe(el);
    return () => seen.disconnect();
  }, [open, entries, lines]);
  return (
    <div className={styles.text}>
      <div ref={ref} className={long && !open ? styles.clamp : styles.full} style={{ '--lines': lines }}>
        <EntryContent entries={entries} />
      </div>
      {(long || open) && <button type="button" className={styles.more} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Less' : 'More'}</button>}
    </div>
  );
}

/** Uma ação, um traço ou uma magia. */
export function LineRow({ name, tags = null, entries = null, pips = null, acts = [], onName, nameTitle, mark = null, removed = false, onEdit = null }) {
  const ref = useRef(null);
  useWave(ref, onEdit ? JSON.stringify(entries) : undefined);
  const title = <span className={removed ? `${styles.lineName} ${styles.gone}` : styles.lineName}>{name}</span>;
  return (
    <li ref={ref} className={removed ? `${styles.line} ${styles.dim}` : styles.line}>
      <div className={styles.lineHead}>
        {onName ? <button type="button" className={styles.nameTap} onClick={onName} title={nameTitle ?? `About ${name}`}>{title}</button> : title}
        {tags}
        <Mark kind={mark} />
      </div>
      {(pips || acts.length > 0 || onEdit) && (
        <div className={onEdit ? `${styles.lineActs} ${styles.beside}` : styles.lineActs}>
          {pips}
          {acts.map((b) => (
            <Button key={b.key} size="sm" variant={b.danger ? 'danger' : b.primary ? 'primary' : 'default'} onClick={b.run} disabled={b.disabled} title={b.title}>{b.label}</Button>
          ))}
          {onEdit && <Button size="sm" onClick={onEdit} aria-label={`Edit ${name}`}>Edit</Button>}
        </div>
      )}
      {!removed && entries?.length > 0 && <ClampText entries={entries} />}
    </li>
  );
}

/** O quadro de um custo. */
export function LineSection({ title, aside = null, children, onAdd = null, addLabel = 'Add', addText = 'Add' }) {
  return (
    <section className={rows.panel}>
      <div className={`${rows.panelHead} ${styles.sectionHead}`}>
        <span className={rows.panelTitle}>{title}</span>
        {aside}
        {onAdd && <Button size="xs" className={styles.add} onClick={onAdd} aria-label={addLabel}>{addText}</Button>}
      </div>
      <ul className={rows.list}>{children}</ul>
    </section>
  );
}
