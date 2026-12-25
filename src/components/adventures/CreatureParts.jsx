// =============================================================================
// CreatureParts: as peças da ficha de um monstro ou NPC, iguais em Build, em Play e no combate
// =============================================================================
// O QUE FAZ
//   A leitura do bloco numa ficha só (DDL-0469): o que muda entre os modos é o que o toque faz. Em Play a célula rola ou abre a
//   janela dela; em Build abre a mudança.
//
// FUNÇÕES
//   CreatureHead({ art, side, onArt, artLabel, name, onName, nameLabel, placeholder, sub, source, aside }): a imagem, o nome e a linha
//     do bloco; com `onName` o nome é um campo.
//   NumberStrip({ cells, edit, tour }): a faixa dos números, uma célula por `{ key, label, value, small, note, bar, tone, mark, title, onClick }`.
//   AbilityRow({ abilities, onCheck, onSave, onEdit }): os seis atributos; em cima o teste, embaixo a salvaguarda, roxa com
//     proficiência. Com `onEdit` a célula inteira é um botão só.
//   SkillRow({ skills, onSkill, onEdit }): as perícias que rolam, `{ code, label, bonus }`.
//   FactLine({ facts, onEdit }): defesas, sentidos, idiomas e o resto do bloco numa frase, em pares [rótulo, texto, chave].
//   LineRow({ name, tags, entries, pips, acts, onName, mark, removed, onEdit }): uma ação, um traço ou uma magia: o nome, os botões e o texto.
//   LineSection({ title, aside, children, onAdd, addLabel, addText }): o quadro de um custo, com as linhas dentro.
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
import { ABILITY_FULL } from '../builder/labels';
import { formatBonus } from '../../engine/math';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import SourceTag from '../common/SourceTag';
import Tag from '../common/Tag';
import Token from '../common/Token';
import RollButton from '../play/RollButton';
import rows from '../builder/SpellbookTab.module.css';
import styles from './CreatureParts.module.css';

/** A marca do que o mestre mudou. */
export function Mark({ kind }) {
  return kind ? <Tag tone="info">{kind}</Tag> : null;
}

/** A imagem, o nome e a linha do bloco. */
export function CreatureHead({ art, side = null, onArt = null, artLabel = '', name, onName = null, nameLabel, placeholder, sub, source, aside = null }) {
  return (
    <div className={styles.head}>
      <Token art={art} size={52} side={side} onClick={onArt} label={artLabel} />
      <div className={styles.title}>
        {onName ? (
          <input className={styles.nameField} value={name} onChange={(e) => onName(e.target.value)} placeholder={placeholder} aria-label={nameLabel} />
        ) : <h2 className={styles.name}>{name}{source && <SourceTag className={styles.source} source={source} />}</h2>}
        <span className={styles.sub}>{sub}</span>
      </div>
      {aside && <span className={styles.aside}>{aside}</span>}
    </div>
  );
}

/** A faixa dos números. */
export function NumberStrip({ cells, edit = false, tour }) {
  return (
    <div className={edit ? `${styles.strip} ${styles.edit}` : styles.strip} data-tour={tour}>
      {cells.map((c) => (
        <button key={c.key} type="button" className={styles.cell} data-press onClick={c.onClick} title={c.title} aria-label={`${c.name ?? c.label}: ${c.say ?? c.value}`}>
          <span className={c.tone ? `${styles.value} ${styles.toned}` : styles.value}>{c.value}{c.small && <small>{c.small}</small>}</span>
          <span className={styles.label}>{c.label}</span>
          {c.note && <span className={styles.note}>{c.note}</span>}
          {c.bar}
          <Mark kind={c.mark} />
        </button>
      ))}
    </div>
  );
}

/** Os seis atributos. */
export function AbilityRow({ abilities, onCheck, onSave, onEdit = null }) {
  return (
    <div className={onEdit ? `${styles.abilities} ${styles.edit}` : styles.abilities} role="group" aria-label="Abilities">
      {abilities.map((a) => {
        const name = ABILITY_FULL[a.ability];
        const label = <span className={styles.label}>{a.ability.toUpperCase()} {a.score}</span>;
        const save = <span className={a.saveProf ? `${styles.save} ${styles.prof}` : styles.save}>save {formatBonus(a.save)}</span>;
        if (onEdit) {
          return (
            <button key={a.ability} type="button" className={a.mark ? `${styles.ability} ${styles.touched}` : styles.ability} data-press onClick={() => onEdit(a.ability)} title={a.mark ? 'Changed from the original' : undefined} aria-label={`Change ${name}: ${a.score}${a.mark ? ', changed' : ''}`}>
              <span className={styles.half}>{label}<span className={styles.value}>{formatBonus(a.mod)}</span></span>
              <span className={styles.half}>{save}</span>
            </button>
          );
        }
        return (
          <div key={a.ability} className={styles.ability}>
            <RollButton className={styles.half} title={`${name} check`} onRoll={(quick) => onCheck(a.ability, quick)}>{label}<span className={styles.value}>{formatBonus(a.mod)}</span></RollButton>
            <RollButton className={styles.half} title={`${name} saving throw`} onRoll={(quick) => onSave(a.ability, quick)}>{save}</RollButton>
          </div>
        );
      })}
    </div>
  );
}

/** As perícias que rolam. */
export function SkillRow({ skills, onSkill, onEdit = null }) {
  if (!skills.length && !onEdit) return null;
  return (
    <div className={styles.skills} role="group" aria-label="Skills">
      {skills.map((s) => (
        <RollButton key={s.code} className={styles.skill} title={onEdit ? 'Change the skills' : `${s.label} check`} onRoll={(quick) => (onEdit ? onEdit() : onSkill(s.code, quick))}>
          {s.label} <strong>{formatBonus(s.bonus)}</strong>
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
  const title = <span className={removed ? `${styles.lineName} ${styles.gone}` : styles.lineName}>{name}</span>;
  return (
    <li className={removed ? `${styles.line} ${styles.dim}` : styles.line}>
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
