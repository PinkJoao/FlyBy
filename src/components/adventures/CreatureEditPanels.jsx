// =============================================================================
// CreatureEditPanels: as janelas que mudam a ficha de uma criatura, uma por número tocado
// =============================================================================
// O QUE FAZ
//   Em Build, o toque num número da ficha abre uma destas janelas (creatureEdits). Cada uma guarda um rascunho e fecha com
//   `{ ops: [[caminho, valor]] }`, que a ficha escreve no patch de uma vez; `undefined` devolve o valor original.
//
// FUNÇÕES
//   Foot({ onSave, onReset, resetLabel, saveLabel, disabled, extra }): o rodapé: "Back to ..." quando há mudança, e o que salva.
//   Row({ label, children }): um campo com o rótulo ao lado; Block({ label, children }): com o rótulo em cima.
//   ChangeList({ result }): o que mais muda, "de -> para", e o que fica como está.
//   HpEdit, NumbersEdit, ScoreEdit, KindEdit, SkillsEdit, ListsEdit, SensesEdit, LineEdit, SpellsEdit: as janelas.
//   ScaleEdit({ cr, preview }): mais forte ou mais fraco, pelo ND. CopyEdit({ from, sections, convert }): as linhas de outra criatura (DDL-0472).
//   title(s), listText(v), textLines(item), signed(n): textos.
//
// DECISÕES E ARMADILHAS
//   - Atributo e ND mostram o que mais muda antes de salvar, com "Update all" e "Only this" (DDL-0471): mudar um número e deixar o
//     ataque velho era o erro mais fácil de cometer sem ver.
//   - A janela não escreve enquanto o mestre digita: uma mudança é um passo do Undo.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import Stepper from '../common/Stepper';
import { ABILITY_FULL, SKILL_LABEL } from '../builder/labels';
import { SKILL_NAME_TO_CODE } from '../../engine/classData';
import { SKILL_ABILITY } from '../../engine/proficiency';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { validateFormula } from '../../engine/dice';
import { CR_STEPS, SCORES, averageOf, bareName, defenseNames, parseList, perDayOf, rechargeOf, tagValue } from '../../engine/creaturePatch';
import { spellOf } from '../../engine/creatureSpells';
import styles from './CreatureEditPanels.module.css';

const CONDITIONS = ['blinded', 'charmed', 'deafened', 'exhaustion', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious'];
const TYPES = ['aberration', 'beast', 'celestial', 'construct', 'dragon', 'elemental', 'fey', 'fiend', 'giant', 'humanoid', 'monstrosity', 'ooze', 'plant', 'undead'];
const SIZES = [['T', 'Tiny'], ['S', 'Small'], ['M', 'Medium'], ['L', 'Large'], ['H', 'Huge'], ['G', 'Gargantuan']];
const RECHARGES = [{ value: 0, label: 'None' }, { value: 6, label: '6' }, { value: 5, label: '5-6' }, { value: 4, label: '4-6' }];

/** A primeira letra em maiúscula. */
const title = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
/** "+4" ou "-1". */
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
/** Uma lista em texto. */
const listText = (v) => (v ?? []).join(', ');

/** O rodapé de uma janela. */
function Foot({ onSave, onReset = null, resetLabel = 'Back to the original', saveLabel = 'Save', disabled = false, extra = null }) {
  return (
    <PanelFoot>
      {onReset && <Button onClick={onReset}>{resetLabel}</Button>}
      {extra}
      <Button variant="primary" onClick={onSave} disabled={disabled}>{saveLabel}</Button>
    </PanelFoot>
  );
}

/** Um campo com o rótulo ao lado. */
function Row({ label, children }) {
  return <div className={styles.row}><span className={styles.label}>{label}</span>{children}</div>;
}

/** Um campo com o rótulo em cima. */
function Block({ label, children }) {
  return <div className={styles.block}><span className={styles.label}>{label}</span>{children}</div>;
}

/** O que mais muda com este número. */
function ChangeList({ result, label = 'Also follows it' }) {
  if (!result.changes.length && !result.fixed.length) return null;
  return (
    <div className={styles.block}>
      {result.changes.length > 0 && <span className={styles.label}>{label}</span>}
      <ul className={styles.changes} aria-label="What else changes">
        {result.changes.map((c) => <li key={c.id}><span>{c.label}</span><span className={styles.was}>{c.from}</span><strong>{c.to}</strong></li>)}
      </ul>
      {result.fixed.length > 0 && <p className={styles.note}>Not tied to it, stays as it is: {result.fixed.join(', ')}.</p>}
    </div>
  );
}

/** Os PV e os dados de vida. */
export function HpEdit({ average, formula, original }) {
  const close = useDialogClose();
  const [hp, setHp] = useState(average);
  const [dice, setDice] = useState(formula);
  const bad = dice.trim() ? validateFormula(dice) : null;
  const avg = averageOf(dice);
  return (
    <div className={styles.panel}>
      <Row label="Hit points"><Stepper value={hp} min={1} max={9999} onChange={setHp} ariaLabel="Hit points" size="md" /></Row>
      <Block label="Hit dice">
        <input className={styles.input} value={dice} aria-label="Hit dice" onChange={(e) => { setDice(e.target.value); const n = averageOf(e.target.value); if (n) setHp(n); }} />
        {bad ? <span className={styles.bad}>{bad}</span> : avg != null && avg !== hp && <Button size="sm" onClick={() => setHp(avg)}>{`Use the average, ${avg}`}</Button>}
      </Block>
      <Foot
        disabled={!!bad}
        onSave={() => close({ ops: [[['hp'], hp === original.average && dice.trim() === original.formula ? undefined : { average: hp, ...(dice.trim() ? { formula: dice.trim() } : {}) }]] })}
        onReset={average !== original.average || formula !== original.formula ? () => close({ ops: [[['hp'], undefined]] }) : null}
        resetLabel={`Back to ${original.average}`}
      />
    </div>
  );
}

/** Um ou mais números simples: `fields` são `{ path, label, value, original, min, max }`. */
export function NumbersEdit({ fields, note = null }) {
  const close = useDialogClose();
  const [values, setValues] = useState(fields.map((f) => f.value));
  const changed = fields.some((f) => f.value !== f.original);
  return (
    <div className={styles.panel}>
      {fields.map((f, i) => (
        <Row key={f.label} label={f.label}><Stepper value={values[i]} min={f.min ?? 0} max={f.max ?? 40} onChange={(v) => setValues(values.map((x, k) => (k === i ? v : x)))} ariaLabel={f.label} size="md" /></Row>
      ))}
      {note && <p className={styles.note}>{note}</p>}
      <Foot
        onSave={() => close({ ops: fields.map((f, i) => [f.path, values[i] === f.original ? undefined : values[i]]) })}
        onReset={changed ? () => close({ ops: fields.map((f) => [f.path, undefined]) }) : null}
        resetLabel={fields.length === 1 ? `Back to ${fields[0].original}` : 'Back to the original'}
      />
    </div>
  );
}

/** Um atributo, a salvaguarda dele e o que segue os dois. */
export function ScoreEdit({ ability, score, original, saves, pb, preview }) {
  const close = useDialogClose();
  const [value, setValue] = useState(score);
  const mod = (n) => Math.floor((n - 10) / 2);
  const [prof, setProf] = useState(saves[ability] != null);
  const [own, setOwn] = useState(null);
  const result = useMemo(() => preview({ scores: { [ability]: value } }), [preview, ability, value]);
  const rule = mod(value) + pb;
  const kept = saves[ability] != null && saves[ability] !== mod(score) + pb ? saves[ability] : rule;
  const save = own ?? kept;
  const others = result.changes.filter((c) => c.id !== 'save');
  const finish = (all) => {
    const list = { ...(all ? result.changes.find((c) => c.id === 'save')?.value ?? saves : saves) };
    if (prof) list[ability] = save;
    else delete list[ability];
    const touched = JSON.stringify(list) !== JSON.stringify(saves);
    close({ ops: [
      [['scores', ability], value === original ? undefined : value],
      ...(all ? others.map((c) => [c.path, c.value]) : []),
      ...(touched ? [[['save'], Object.keys(list).length ? list : null]] : []),
    ] });
  };
  const more = value !== score && others.length > 0;
  return (
    <div className={styles.panel}>
      <Row label={`Score (${signed(mod(value))})`}><Stepper value={value} min={1} max={30} onChange={setValue} ariaLabel={ABILITY_FULL[ability]} size="md" /></Row>
      <Row label="Proficient in the save"><Chip active={prof} onClick={() => { setProf(!prof); setOwn(null); }}>{prof ? 'Yes' : 'No'}</Chip></Row>
      {prof && <Row label="Saving throw"><Stepper value={save} min={-5} max={30} onChange={setOwn} ariaLabel="Saving throw" size="md" /></Row>}
      {value !== score && <ChangeList result={{ ...result, changes: others }} />}
      <Foot
        onSave={() => finish(more)}
        saveLabel={more ? 'Update all' : 'Save'}
        extra={more ? <Button onClick={() => finish(false)}>Only the score</Button> : null}
        onReset={!more && score !== original ? () => { setValue(original); } : null}
        resetLabel={`Back to ${original}`}
      />
    </div>
  );
}

/** O tipo, o tamanho, a tendência e o ND. */
export function KindEdit({ type, size, alignment, cr, original, preview }) {
  const close = useDialogClose();
  const [draft, setDraft] = useState({ type, size, alignment, cr });
  const set = (k, v) => setDraft({ ...draft, [k]: v });
  const result = useMemo(() => preview({ cr: draft.cr }), [preview, draft.cr]);
  const more = draft.cr !== cr && result.changes.length > 0;
  const finish = (all) => close({ ops: [
    ...['type', 'size', 'alignment', 'cr'].filter((k) => draft[k] !== { type, size, alignment, cr }[k]).map((k) => [[k], draft[k] === original[k] ? undefined : draft[k]]),
    ...(all ? result.changes.map((c) => [c.path, c.value]) : []),
  ] });
  const changed = ['type', 'size', 'alignment', 'cr'].some((k) => ({ type, size, alignment, cr })[k] !== original[k]);
  return (
    <div className={styles.panel}>
      <Row label="Challenge rating">
        <Stepper value={Math.max(0, CR_STEPS.indexOf(draft.cr))} min={0} max={CR_STEPS.length - 1} editable={false} format={(i) => CR_STEPS[i]} onChange={(i) => set('cr', CR_STEPS[i])} ariaLabel="Challenge rating" size="md" />
      </Row>
      {draft.cr !== cr && <ChangeList result={result} />}
      <Block label="Size">
        <div className={styles.chips} role="group" aria-label="Size">{SIZES.map(([k, l]) => <Chip key={k} size="sm" active={draft.size === k} onClick={() => set('size', k)}>{l}</Chip>)}</div>
      </Block>
      <Block label="Type">
        <div className={styles.chips} role="group" aria-label="Type">{[...new Set([...TYPES, draft.type])].filter(Boolean).map((t) => <Chip key={t} size="sm" active={draft.type === t} onClick={() => set('type', t)}>{title(t)}</Chip>)}</div>
      </Block>
      <Block label="Alignment"><input className={styles.input} value={draft.alignment} aria-label="Alignment" placeholder="Neutral Evil" onChange={(e) => set('alignment', e.target.value)} /></Block>
      <Foot
        onSave={() => finish(more)}
        saveLabel={more ? 'Update all' : 'Save'}
        extra={more ? <Button onClick={() => finish(false)}>Only the rating</Button> : null}
        onReset={!more && changed ? () => close({ ops: [[['type'], undefined], [['size'], undefined], [['alignment'], undefined], [['cr'], undefined]] }) : null}
      />
    </div>
  );
}

/** As perícias: as que o bloco tem, com o bônus, e as outras para somar. */
export function SkillsEdit({ skills, mods, pb, edited }) {
  const close = useDialogClose();
  const [list, setList] = useState(skills);
  const known = Object.keys(SKILL_NAME_TO_CODE);
  return (
    <div className={styles.panel}>
      {Object.entries(list).map(([name, n]) => (
        <Row key={name} label={SKILL_LABEL[SKILL_NAME_TO_CODE[name]] ?? title(name)}>
          <span className={styles.pair}>
            <Stepper value={n} min={-5} max={40} onChange={(v) => setList({ ...list, [name]: v })} ariaLabel={title(name)} size="sm" />
            <Button size="sm" variant="link" onClick={() => setList(Object.fromEntries(Object.entries(list).filter(([k]) => k !== name)))} aria-label={`Remove ${title(name)}`}>Remove</Button>
          </span>
        </Row>
      ))}
      <Block label="Add a skill">
        <div className={styles.chips}>
          {known.filter((k) => list[k] == null).map((k) => <Chip key={k} size="sm" add onClick={() => setList({ ...list, [k]: (mods[SKILL_ABILITY[SKILL_NAME_TO_CODE[k]]] ?? 0) + pb })}>{SKILL_LABEL[SKILL_NAME_TO_CODE[k]]}</Chip>)}
        </div>
      </Block>
      <Foot onSave={() => close({ ops: [[['skill'], Object.keys(list).length ? list : null]] })} onReset={edited ? () => close({ ops: [[['skill'], undefined]] }) : null} />
    </div>
  );
}

/** As defesas: uma ou duas listas em chips. */
export function ListsEdit({ raw, keys, patch }) {
  const close = useDialogClose();
  const [lists, setLists] = useState(() => Object.fromEntries(keys.map(([k]) => [k, defenseNames(raw, k)])));
  const [start] = useState(lists);
  return (
    <div className={styles.panel}>
      {keys.map(([k, label]) => {
        const options = k === 'conditionImmune' ? CONDITIONS : DAMAGE_TYPES;
        const on = lists[k];
        return (
          <Block key={k} label={label}>
            <div className={styles.chips} role="group" aria-label={label}>
              {[...options, ...on.filter((x) => !options.includes(x))].map((o) => (
                <Chip key={o} size="sm" active={on.includes(o)} onClick={() => setLists({ ...lists, [k]: on.includes(o) ? on.filter((x) => x !== o) : [...on, o] })}>{title(o)}</Chip>
              ))}
            </div>
          </Block>
        );
      })}
      <Foot
        onSave={() => close({ ops: keys.filter(([k]) => lists[k] !== start[k]).map(([k]) => [[k], lists[k].length ? lists[k] : null]) })}
        onReset={keys.some(([k]) => patch[k] !== undefined) ? () => close({ ops: keys.map(([k]) => [[k], undefined]) }) : null}
      />
    </div>
  );
}

/** Os sentidos com a Percepção passiva, ou os idiomas. */
export function SensesEdit({ field, value, passive = null, edited }) {
  const close = useDialogClose();
  const [text, setText] = useState(listText(value));
  const [look, setLook] = useState(passive);
  const words = parseList(text);
  return (
    <div className={styles.panel}>
      <Block label={field === 'senses' ? 'Senses, separated by commas' : 'Languages, separated by commas'}>
        <input className={styles.input} value={text} aria-label={title(field)} placeholder={field === 'senses' ? 'Darkvision 60 ft., Blindsight 10 ft.' : 'Common, Draconic'} onChange={(e) => setText(e.target.value)} />
      </Block>
      {passive != null && <Row label="Passive Perception"><Stepper value={look} min={1} max={40} onChange={setLook} ariaLabel="Passive Perception" size="md" /></Row>}
      <Foot
        onSave={() => close({ ops: [
          ...(text !== listText(value) ? [[[field], words.length ? words : null]] : []),
          ...(passive != null && look !== passive ? [[['passive'], look]] : []),
        ] })}
        onReset={edited ? () => close({ ops: [[[field], undefined], ...(passive != null ? [[['passive'], undefined]] : [])] }) : null}
      />
    </div>
  );
}

/** O texto de uma linha, ou null quando ela tem listas e tabelas dentro. */
function textLines(item) {
  const e = item?.entries ?? [];
  return e.every((x) => typeof x === 'string') ? e.join('\n\n') : null;
}

/** Uma ação ou um traço: o nome, os números, a recarga, o atributo que segue e o texto. */
export function LineEdit({ item, edit = {}, follows, trait = false, added = false, copy = false }) {
  const close = useDialogClose();
  const start = {
    name: bareName(item.name), hit: tagValue(item, 'hit'), damage: tagValue(item, 'damage'), dc: tagValue(item, 'dc'),
    recharge: rechargeOf(item.name), perDay: perDayOf(item.name), ability: edit.ability ?? follows ?? 'none', text: textLines(item),
  };
  const [d, setD] = useState(start);
  const [writing, setWriting] = useState(false);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const bad = d.damage != null && d.damage !== start.damage ? validateFormula(d.damage) : null;
  const ops = () => Object.keys(start).filter((k) => d[k] !== start[k]).map((k) => [[k], k === 'name' && !d.name.trim() ? undefined : d[k]]);
  const changed = Object.keys(edit).length > 0;
  return (
    <div className={styles.panel}>
      <Block label="Name"><input className={styles.input} value={d.name} aria-label="Name" onChange={(e) => set('name', e.target.value)} /></Block>
      {d.hit != null && <Row label="To hit"><Stepper value={d.hit} min={-5} max={30} onChange={(v) => set('hit', v)} ariaLabel="To hit" size="md" /></Row>}
      {d.damage != null && (
        <Row label="Damage"><input className={`${styles.input} ${styles.short}`} value={d.damage} aria-label="Damage formula" onChange={(e) => set('damage', e.target.value)} /></Row>
      )}
      {bad && <span className={styles.bad}>{bad}</span>}
      {d.dc != null && <Row label="Save DC"><Stepper value={d.dc} min={1} max={40} onChange={(v) => set('dc', v)} ariaLabel="Save DC" size="md" /></Row>}
      {(d.hit != null || d.dc != null) && (
        <Block label="Follows">
          <div className={styles.chips} role="group" aria-label="Follows">
            {[...SCORES, 'none'].map((a) => <Chip key={a} size="sm" active={d.ability === a} onClick={() => set('ability', a)}>{a === 'none' ? 'Nothing' : title(a)}</Chip>)}
          </div>
        </Block>
      )}
      {!trait && <Block label="Recharge on a d6"><SegmentedControl value={d.recharge} options={RECHARGES} onChange={(v) => set('recharge', v)} ariaLabel="Recharge" equal block /></Block>}
      <Row label="Uses per day"><Stepper value={d.perDay} min={0} max={20} format={(n) => (n ? String(n) : 'Any')} editable={false} onChange={(v) => set('perDay', v)} ariaLabel="Uses per day" size="md" /></Row>
      {start.text != null && (writing || trait ? (
        <Block label="Text"><textarea className={styles.text} rows={5} value={d.text} aria-label="Text" onChange={(e) => set('text', e.target.value)} /></Block>
      ) : <Button onClick={() => setWriting(true)}>Edit the text</Button>)}
      {start.text == null && <p className={styles.note}>This text has lists or tables in it, so only its numbers change here.</p>}
      <div className={styles.buttons}>
        {!copy && <Button size="sm" onClick={() => close({ act: 'duplicate' })}>Duplicate</Button>}
        <Button size="sm" variant="danger" onClick={() => close({ act: 'remove' })}>{added ? 'Delete' : 'Remove'}</Button>
      </div>
      <Foot disabled={!!bad} onSave={() => close({ edits: ops() })} onReset={changed ? () => close({ act: 'reset' }) : null} />
    </div>
  );
}

const MODE_TEXT = { will: 'At will', pool: 'shared per day', rest: 'shared per Long Rest', recharge: 'on a recharge', legendary: 'legendary' };

/** Um grupo de conjuração: a CD, o ataque e as magias com os usos. Fecha com `{ draft, pick }` para escolher uma magia. */
export function SpellsEdit({ draft, edited }) {
  const close = useDialogClose();
  const [d, setD] = useState(draft);
  const setRow = (i, row) => setD({ ...d, rows: row ? d.rows.map((r, k) => (k === i ? row : r)) : d.rows.filter((_, k) => k !== i) });
  return (
    <div className={styles.panel}>
      <Row label="Spell save DC"><Stepper value={d.dc} min={1} max={40} onChange={(v) => setD({ ...d, dc: v })} ariaLabel="Spell save DC" size="md" /></Row>
      <Row label="Spell attack"><Stepper value={d.hit} min={-5} max={30} onChange={(v) => setD({ ...d, hit: v })} ariaLabel="Spell attack" size="md" /></Row>
      <Block label="Casts with">
        <div className={styles.chips} role="group" aria-label="Casts with">{SCORES.map((a) => <Chip key={a} size="sm" active={d.ability === a} onClick={() => setD({ ...d, ability: a })}>{title(a)}</Chip>)}</div>
      </Block>
      <Block label="Spells">
        {!d.rows.length && <p className={styles.note}>No spells yet.</p>}
        <ul className={styles.spells}>
          {d.rows.map((r, i) => {
            const name = spellOf(r.tag).name;
            return (
              <li key={`${r.tag}-${i}`}>
                <span>{name}</span>
                {r.mode === 'will' || r.mode === 'each'
                  ? <Stepper value={r.mode === 'will' ? 0 : r.n} min={0} max={9} editable={false} format={(n) => (n ? `${n}/Day` : 'At will')} onChange={(n) => setRow(i, { ...r, mode: n ? 'each' : 'will', n })} ariaLabel={`Uses of ${name}`} size="sm" numberWidth={56} />
                  : <span className={styles.note}>{r.n > 0 && r.mode !== 'recharge' ? `${r.n} ` : ''}{MODE_TEXT[r.mode]}</span>}
                <Button size="sm" variant="link" onClick={() => setRow(i, null)} aria-label={`Remove ${name}`}>Remove</Button>
              </li>
            );
          })}
        </ul>
        <span className={styles.pair}>
          <Chip add onClick={() => close({ draft: d, pick: true })}>Spell</Chip>
          {!d.fresh && <Button size="sm" variant="danger" onClick={() => close({ act: 'remove' })}>Remove the group</Button>}
        </span>
      </Block>
      <Foot onSave={() => close({ draft: d })} onReset={edited ? () => close({ act: 'reset' }) : null} />
    </div>
  );
}

/** Mais forte ou mais fraco: o ND novo e o que muda. */
export function ScaleEdit({ cr, preview }) {
  const close = useDialogClose();
  const [to, setTo] = useState(cr);
  const result = useMemo(() => preview(to), [preview, to]);
  return (
    <div className={styles.panel}>
      <Row label={`Challenge rating (now ${cr})`}>
        <Stepper value={Math.max(0, CR_STEPS.indexOf(to))} min={0} max={CR_STEPS.length - 1} editable={false} format={(i) => CR_STEPS[i]} onChange={(i) => setTo(CR_STEPS[i])} ariaLabel="Challenge rating" size="md" />
      </Row>
      {to === cr ? <p className={styles.note}>Move the rating up or down. The new numbers come from the monsters of that rating in your data, and you see them all before you accept.</p> : <ChangeList result={result} label="What changes" />}
      <Foot onSave={() => close({ ops: result.changes.map((c) => [c.path, c.value]) })} disabled={to === cr} saveLabel="Make these changes" />
    </div>
  );
}

/** Quais linhas de outra criatura entram nesta. */
export function CopyEdit({ from, sections, convert }) {
  const close = useDialogClose();
  const [on, setOn] = useState([]);
  return (
    <div className={styles.panel}>
      <p className={styles.note}>The numbers that follow an ability of {from} become the ones of this creature.</p>
      {sections.map(({ field, label, items }) => (
        <Block key={field} label={label}>
          <ul className={styles.copy}>
            {items.map((item, i) => {
              const key = `${field}:${i}`;
              const picked = on.includes(key);
              return (
                <li key={key}>
                  <Chip active={picked} onClick={() => setOn(picked ? on.filter((k) => k !== key) : [...on, key])}>{item.name.replace(/[{]@recharge (\d)?[}]/g, (_, n) => (n ? `(Recharge ${n}-6)` : '(Recharge 6)'))}</Chip>
                  {picked && <EntryContent entries={convert(item).entries} />}
                </li>
              );
            })}
          </ul>
        </Block>
      ))}
      <Foot
        disabled={!on.length}
        saveLabel={on.length > 1 ? `Add ${on.length} lines` : 'Add'}
        onSave={() => close({ lines: sections.flatMap(({ field, items }) => items.flatMap((item, i) => (on.includes(`${field}:${i}`) ? [{ field, ...convert(item) }] : []))) })}
      />
    </div>
  );
}
