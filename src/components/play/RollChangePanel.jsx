// =============================================================================
// RollChangePanel: mudar à mão o resultado de uma rolagem
// =============================================================================
// O QUE FAZ
//   A janela do "Change" do cartão do resultado e dos cartões do histórico: cada dado que conta é um campo, e o total sobe e desce. Fecha com
//   a mudança ({ dice, by }, engine/rollEdit), vazia para voltar ao que caiu. Quem a abre é o playDialogs.jsx (askRollChange).
//
// FUNÇÕES
//   RollChangePanel({ event, note }): a janela; `note` avisa o que já foi feito com a rolagem.
//   Die({ die, value, onChange }): o campo de um dado.
//
// DECISÕES E ARMADILHAS
//   - Mexer no total não mexe nos dados: a diferença entra na conta como "Changed by hand".
//   - O valor de um dado não passa das faces dele; o total é livre.
//   - Onde cada parte tem um resultado próprio (a iniciativa de todos, os dados de vida), só os dados mudam.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { editableDice, handOf, hasOneTotal, previewTotal, shownTotal } from '../../engine/rollEdit';
import Button from '../common/Button';
import { useDialogClose } from '../common/dialogContext';
import PanelFoot from '../common/PanelFoot';
import Stepper from '../common/Stepper';
import panel from './PlayPanels.module.css';
import styles from './RollChangePanel.module.css';

function Die({ die, value, onChange }) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(String(value));
  }
  const type = (raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    setText(digits);
    const n = Number(digits);
    if (n >= 1 && n <= die.faces) onChange(n);
  };
  const leave = () => {
    const n = Math.min(die.faces, Math.max(1, Number(text) || value));
    setText(String(n));
    onChange(n);
  };
  const rolled = die.was ?? die.value;
  return (
    <label className={`${styles.die} ${value !== rolled ? styles.changed : ''}`}>
      <span>d{die.faces}</span>
      <input type="text" inputMode="numeric" value={text} aria-label={`${die.label}, d${die.faces}, rolled ${rolled}`} onFocus={(e) => e.currentTarget.select()} onChange={(e) => type(e.target.value)} onBlur={leave} />
      <small>{value !== rolled ? `rolled ${rolled}` : ''}</small>
    </label>
  );
}

export default function RollChangePanel({ event, note = '' }) {
  const close = useDialogClose();
  const dice = editableDice(event);
  const [values, setValues] = useState(() => Object.fromEntries(dice.map((d) => [d.id, d.value])));
  const [by, setBy] = useState(() => handOf(event));
  const edited = event.payload?.edited ?? null;
  const one = hasOneTotal(event);
  const change = { dice: values, by };
  const total = one ? previewTotal(event, change) : null;
  const rolled = edited ? edited.from : shownTotal(event);
  const parts = [...new Set(dice.map((d) => d.part))].map((part) => dice.filter((d) => d.part === part));
  const same = by === handOf(event) && dice.every((d) => values[d.id] === d.value);
  const back = by === 0 && dice.every((d) => values[d.id] === (d.was ?? d.value));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        close(change);
      }}
    >
      {parts.map((list) => (
        <div key={list[0].part} className={panel.field}>
          <span className={panel.label}>{list[0].label === 'd20' && parts.length === 1 ? 'Die' : list[0].label}</span>
          <div className={styles.dice}>
            {list.map((d) => <Die key={d.id} die={d} value={values[d.id]} onChange={(n) => setValues((v) => ({ ...v, [d.id]: n }))} />)}
          </div>
        </div>
      ))}
      {one && (
        <div className={panel.stepRow}>
          <span className={panel.label}>Total</span>
          <Stepper value={total} onChange={(n) => setBy(by + n - total)} min={Math.min(0, total)} max={9999} size="lg" ariaLabel="total" />
        </div>
      )}
      <p className={panel.note}>{one && total !== rolled ? `Rolled ${rolled}. ` : ''}It is marked as changed, and you can go back to what was rolled at any time.</p>
      {note && <p className={panel.note}>{note}</p>}
      <PanelFoot>
        {edited && <Button onClick={() => close({ dice: {}, by: 0 })}>Back to what was rolled</Button>}
        <Button type="submit" variant="primary" disabled={same || (back && !edited)}>Change</Button>
      </PanelFoot>
    </form>
  );
}
