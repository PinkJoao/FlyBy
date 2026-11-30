// =============================================================================
// CreatureEditor: a criatura em Build, a edição pontual do bloco (o FlyBy do mestre, M5)
// =============================================================================
// O QUE FAZ
//   O que o mestre muda num NPC ou num monstro da aventura, guardado como patch sobre o bloco do
//   bestiário (engine/creaturePatch, resposta M4 do plano): números e textos, tirar ou duplicar uma linha.
//   - Numbers: PV (média e fórmula), CA, os deslocamentos e os seis atributos, em Steppers.
//   - Uma seção por campo do bloco (Traits, Actions, Bonus Actions, Reactions, Legendary Actions): cada
//     linha com o nome, o bônus de ataque, a fórmula do dano e a CD (quando a linha os tem), o texto de
//     um traço, Duplicate e Remove (Restore volta).
//   Cada valor mudado leva a Tag "Edited" e um "Reset" que tira só ele do patch; "Reset all" tira tudo.
//
// FUNÇÕES
//   CreatureEditor({ raw, patch, onChange }): o editor. Por dentro: set(path, value), patchedOf(field) (cada
//     linha já mudada, pelo id, para a prévia), speedOf(k).
//   NumberRow(props): um número do topo, com o Stepper, a Tag e o Reset.
//   ItemRow(props): uma linha de uma seção, com as mudanças dela.
//   textOf(item): o texto de uma linha quando ele é só texto, ou null.
//
// DECISÕES E ARMADILHAS
//   - O "Reset" de um número fica do lado do rótulo: ao lado do Stepper, ele aparecia no primeiro toque e
//     empurrava o Stepper, e o toque seguinte errava o botão (visto na tela).
//   - O valor do Stepper é o do bloco MUDADO; o "Reset" e a Tag comparam com o patch, não com o número
//     (pôr de volta o número do bloco à mão ainda conta como mudado até o Reset).
//   - O texto de uma linha só se edita quando as entradas dela são só texto: um traço com lista ou tabela
//     dentro perderia a forma. As marcas do 5etools ficam no texto ({@damage 1d6}), como no dado.
//   - A fórmula do dano é conferida pelo dice.js (validateFormula) antes de ir para o patch; o campo guarda o
//     texto digitado, e o Reset e o "Reset all" (`epoch` na key) o devolvem ao do bloco.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../common/Button';
import EntryContent from '../common/EntryContent';
import Stepper from '../common/Stepper';
import Tag from '../common/Tag';
import {
  PATCH_FIELDS, SCORES, SPEEDS, applyCreaturePatch, cleanName, isEmptyPatch, patchSet, slotsOf, tagValue,
} from '../../engine/creaturePatch';
import { validateFormula } from '../../engine/dice';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import styles from './CreatureEditor.module.css';

const SCORE_LABEL = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

/** O texto de uma linha quando as entradas dela são só texto; senão null. */
function textOf(item) {
  const e = item?.entries ?? [];
  return e.every((x) => typeof x === 'string') ? e.join('\n\n') : null;
}

/** Um número do topo: o rótulo, o Stepper, a Tag e o Reset. */
function NumberRow({ label, value, edited, onChange, onReset, min = 0, max = 999 }) {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>
        {label}
        {edited && <Tag tone="info">Edited</Tag>}
        {edited && <Button size="xs" variant="link" onClick={onReset}>Reset</Button>}
      </span>
      <Stepper value={value} min={min} max={max} onChange={onChange} ariaLabel={label} size="md" />
    </div>
  );
}

/** Uma linha de uma seção (traço, ação...), com as mudanças dela. */
function ItemRow({ slot, original, patched, edit, onSet, onRemove, onRestore, onDuplicate }) {
  const [textOpen, setTextOpen] = useState(false);
  const base = slot.item;
  const hit = tagValue(original, 'hit');
  const damage = tagValue(original, 'damage');
  const dc = tagValue(original, 'dc');
  const text = textOf(base);
  const [formula, setFormula] = useState(edit?.damage ?? damage ?? '');
  const bad = formula && validateFormula(formula);
  const changed = !!edit && Object.keys(edit).length > 0;

  return (
    <li className={slot.removed ? `${styles.item} ${styles.removed}` : styles.item}>
      <div className={styles.itemHead}>
        <input
          className={styles.input}
          value={edit?.name ?? ''}
          placeholder={cleanName(base.name)}
          aria-label={`New name for ${cleanName(base.name)}`}
          disabled={slot.removed}
          onChange={(e) => onSet(['name'], e.target.value || undefined)}
        />
        {slot.copy && <Tag>Copy</Tag>}
        {changed && <Tag tone="info">Edited</Tag>}
      </div>
      {!slot.removed && (hit != null || damage || dc != null) && (
        <div className={styles.numbers}>
          {hit != null && (
            <label className={styles.mini}>
              <span className={styles.rowLabel}>To hit</span>
              <Stepper value={edit?.hit ?? hit} min={-5} max={30} onChange={(v) => onSet(['hit'], v === hit ? undefined : v)} ariaLabel="To hit" size="sm" />
            </label>
          )}
          {damage && (
            <label className={styles.mini}>
              <span className={styles.rowLabel}>Damage</span>
              <input
                className={styles.input}
                value={formula}
                aria-label="Damage formula"
                onChange={(e) => {
                  const v = e.target.value;
                  setFormula(v);
                  if (!validateFormula(v)) onSet(['damage'], v.trim() === damage ? undefined : v.trim());
                }}
              />
            </label>
          )}
          {dc != null && (
            <label className={styles.mini}>
              <span className={styles.rowLabel}>Save DC</span>
              <Stepper value={edit?.dc ?? dc} min={1} max={40} onChange={(v) => onSet(['dc'], v === dc ? undefined : v)} ariaLabel="Save DC" size="sm" />
            </label>
          )}
        </div>
      )}
      {bad && <span className={styles.warn}>{bad}</span>}
      {!slot.removed && (text == null || !textOpen) && <div className={styles.preview}><EntryContent entries={patched?.entries ?? base.entries} /></div>}
      {!slot.removed && text != null && (
        textOpen && (
          <textarea
            className={styles.text}
            value={edit?.text ?? textOf(original)}
            aria-label={`Text of ${cleanName(base.name)}`}
            onChange={(e) => onSet(['text'], e.target.value === textOf(original) ? undefined : e.target.value)}
          />
        )
      )}
      <div className={styles.itemButtons}>
        {!slot.removed && text != null && <Button size="sm" onClick={() => setTextOpen(!textOpen)}>{textOpen ? 'Done' : 'Edit text'}</Button>}
        {!slot.removed && !slot.copy && <Button size="sm" onClick={onDuplicate}>Duplicate</Button>}
        {slot.removed ? <Button size="sm" onClick={onRestore}>Restore</Button> : <Button size="sm" variant="danger" onClick={onRemove}>Remove</Button>}
        {changed && !slot.removed && (
          <Button size="sm" variant="link" onClick={() => { setFormula(damage ?? ''); onSet([], undefined); }}>Reset</Button>
        )}
      </div>
    </li>
  );
}

/**
 * A edição pontual do bloco de uma criatura.
 * @param {{ raw: object, patch: object, onChange: (patch: object) => void }} props
 */
export default function CreatureEditor({ raw, patch, onChange }) {
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => maybeStartTutorial('creature-edit'), 400);
    return () => clearTimeout(t);
  }, []);
  const set = (path, value) => onChange(patchSet(patch, path, value));
  const shown = applyCreaturePatch(raw, patch);
  const patchedOf = (field) => {
    const live = slotsOf(raw, field, patch).filter((sl) => !sl.removed);
    return new Map(live.map((sl, i) => [sl.id, shown[field]?.[i]]));
  };
  const speedOf = (k) => {
    const v = shown.speed?.[k];
    return typeof v === 'number' ? v : Number(v?.number) || 0;
  };

  return (
    <div className={styles.editor} data-tour={TUT.CREATURE_EDIT}>
      <div className={styles.top}>
        <p className={styles.note}>Your changes are kept apart from the stat block of the game data, so an update of the data still reaches this creature.</p>
        {!isEmptyPatch(patch) && <Button size="sm" variant="danger" onClick={() => { setEpoch(epoch + 1); onChange({}); }}>Reset all</Button>}
      </div>

      <section className={styles.card}>
        <h2 className={styles.title}>Numbers</h2>
        <NumberRow label="Hit points" value={shown.hp?.average ?? 1} min={1} max={9999} edited={patch.hp?.average != null} onChange={(v) => set(['hp', 'average'], v)} onReset={() => set(['hp', 'average'], undefined)} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>Hit dice{patch.hp?.formula && <Tag tone="info">Edited</Tag>}</span>
          <input
            className={styles.input}
            value={patch.hp?.formula ?? ''}
            placeholder={raw.hp?.formula ?? raw.hp?.special ?? ''}
            aria-label="Hit dice"
            onChange={(e) => set(['hp', 'formula'], e.target.value || undefined)}
          />
        </div>
        <NumberRow label="Armor class" value={Number(shown.ac?.[0]?.ac ?? shown.ac?.[0]) || 10} min={0} max={40} edited={patch.ac != null} onChange={(v) => set(['ac'], v)} onReset={() => set(['ac'], undefined)} />
        {SPEEDS.map((k) => (
          <NumberRow key={k} label={`${k.replace(/^./, (c) => c.toUpperCase())} speed`} value={speedOf(k)} max={300} edited={patch.speed?.[k] != null} onChange={(v) => set(['speed', k], v)} onReset={() => set(['speed', k], undefined)} />
        ))}
        {SCORES.map((k) => (
          <NumberRow key={k} label={SCORE_LABEL[k]} value={shown[k] ?? 10} min={1} max={30} edited={patch.scores?.[k] != null} onChange={(v) => set(['scores', k], v)} onReset={() => set(['scores', k], undefined)} />
        ))}
      </section>

      {PATCH_FIELDS.filter(([field]) => raw[field]?.length).map(([field, label]) => {
        const patchedMap = patchedOf(field);
        return (
        <section key={field} className={styles.card}>
          <h2 className={styles.title}>{label}</h2>
          <ul className={styles.items}>
            {slotsOf(raw, field, patch).map((slot) => {
              const originalId = slot.id.replace(/[+][0-9]+$/, '');
              const original = raw[field].find((x) => `${field}:${cleanName(x.name)}` === originalId);
              return (
                <ItemRow
                  key={`${slot.id}:${epoch}`}
                  slot={slot}
                  original={original}
                  patched={patchedMap.get(slot.id)}
                  edit={patch.items?.[slot.id]}
                  onSet={(path, value) => set(['items', slot.id, ...path], value)}
                  onRemove={() => set(['remove'], [...(patch.remove ?? []), slot.id])}
                  onRestore={() => set(['remove'], (patch.remove ?? []).filter((x) => x !== slot.id))}
                  onDuplicate={() => set(['duplicate', slot.id], (patch.duplicate?.[slot.id] ?? 0) + 1)}
                />
              );
            })}
          </ul>
        </section>
        );
      })}
    </div>
  );
}
