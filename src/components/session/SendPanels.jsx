// =============================================================================
// SendPanels: o que o mestre manda à ficha de um jogador ligado
// =============================================================================
// O QUE FAZ
//   Os botões do cartão do jogador (dano, cura, condição, efeito, salvaguarda) e os campos de uma salvaguarda pedida, que o
//   "Apply to" de um monstro também usa.
//
// FUNÇÕES
//   SendButtons({ onPick }): os botões; `onPick(what)` recebe 'damage', 'heal', 'condition', 'effect', 'save' ou 'check'.
//   SaveFields({ value, onChange, halves }): o atributo, a CD e, com `halves`, o que o sucesso faz ao dano. `value` é { ability, dc, onSave }.
//   SavePanel({ ability }): pede uma salvaguarda, com dano ou sem; fecha com { ability, dc, onSave, amount, type }.
//
// DECISÕES E ARMADILHAS
//   - O dano vai cheio: a ficha do jogador sabe das resistências, da Evasion e dos temporários dele.
// -----------------------------------------------------------------------------

import { abilityName } from '../../engine/abilityNames';
import { useState } from 'react';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import Button from '../common/Button';
import ChoiceChips from '../common/ChoiceChips';
import { useDialogClose } from '../common/dialogContext';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import AmountStepper from '../play/AmountStepper';
import DamageTypePicker from '../play/DamageTypePicker';
import panel from '../play/PlayPanels.module.css';
import styles from './Session.module.css';

const SENDS = [['damage', 'Damage'], ['heal', 'Heal'], ['condition', 'Condition'], ['effect', 'Effect'], ['save', 'Ask for a save'], ['check', 'Ask for a check']];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => ({ value: a, label: abilityName(a) }));
const ON_SAVE = [['half', 'Half damage'], ['none', 'No damage']];

/** Os botões do que mandar à ficha. */
export function SendButtons({ onPick, linked = true }) {
  return (
    <div className={panel.field}>
      <span className={panel.label}>{linked ? 'Send to their sheet' : 'What happens to them'}</span>
      <div className={styles.sends}>
        {SENDS.map(([what, label]) => <Button key={what} size="sm" onClick={() => onPick(what)}>{label}</Button>)}
      </div>
    </div>
  );
}

/** O atributo, a CD e o que o sucesso faz ao dano. */
export function SaveFields({ value, onChange, halves = true }) {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <>
      <ChoiceChips clearable={false} ariaLabel="Save ability" options={ABILITIES} value={value.ability} onChange={(ability) => set({ ability })} />
      <span className={panel.label}>Save DC</span>
      <AmountStepper value={value.dc} onChange={(dc) => set({ dc })} label="Save DC" autoFocus={false} />
      {halves && <span className={panel.label}>On a success</span>}
      {halves && <SegmentedControl block ariaLabel="On a successful save" value={value.onSave} onChange={(onSave) => set({ onSave })} options={ON_SAVE} />}
    </>
  );
}

/** O pedido de uma salvaguarda. */
export function SavePanel({ linked = true, ability = 'dex' }) {
  const close = useDialogClose();
  const [save, setSave] = useState({ ability, dc: '13', onSave: 'half' });
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('');
  const dc = Math.trunc(Number(save.dc) || 0);
  const n = Math.max(0, Math.trunc(Number(amount) || 0));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (dc > 0) close({ ...save, dc, ...(n ? { amount: n, type } : {}) });
      }}
    >
      <div className={panel.field}>
        <span className={panel.label}>Saving throw</span>
        <SaveFields value={save} onChange={setSave} halves={n > 0} />
      </div>
      <div className={panel.field}>
        <span className={panel.label}>Damage on a failure (optional)</span>
        <AmountStepper value={amount} onChange={setAmount} jumps={[5, 10]} label="Damage" autoFocus={false} />
        {n > 0 && <DamageTypePicker types={DAMAGE_TYPES} value={type} onChange={setType} />}
      </div>
      <PanelFoot>
        <Button type="submit" variant="primary" disabled={dc <= 0}>{linked ? 'Send' : 'Next'}</Button>
      </PanelFoot>
    </form>
  );
}
