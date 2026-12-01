// =============================================================================
// ScenePanels: os painéis da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   Os painéis que a cena abre num diálogo do app (sceneDialogs.jsx), no desenho dos painéis do
//   play mode (PlayPanels.module.css, AmountStepper, PanelFoot):
//   - StartCombatPanel: a iniciativa de cada jogador antes do combate (o número que ele disse, ou
//     vazio para "Roll for them", um d20 puro); os monstros e NPCs rolam sozinhos, menos os marcados "Not in the fight
//     yet" (reforços, a fase seguinte, DDL-0384). Fecha com { players: { [grupo]: número|null }, waiting: [grupo] }.
//   - PlayerPanel: o painel curto do jogador (DM-DESIGN-PROPOSAL §4.3): a iniciativa, só durante o
//     combate, e "Log what they did" (o que, um texto, os alvos, o dano e o tipo; com dano num
//     monstro ou NPC, "Apply" tira os PV, com a salvaguarda de cada um quando pedida (atributo, CD, metade ou nada,
//     DDL-0383); um efeito, posto nos monstros e NPCs alvo, DDL-0380). Fecha com
//     { initiative } ou { log } (o log leva `effect`, o causador escolhido), ou { pickEffect, draft } para escolher o efeito.
//   - ApplyPanel: o "Apply to" do dano de um monstro: os alvos, o número (o da rolagem), o tipo e a
//     salvaguarda de metade. Fecha com { members, amount, type, save }.
//
// FUNÇÕES
//   StartCombatPanel(props), PlayerPanel(props), ApplyPanel(props): os painéis.
//   TargetChips(props): os alvos em chips (os membros vivos, e os jogadores quando `players`).
//
// DECISÕES E ARMADILHAS
//   - Do jogador nada é guardado além da iniciativa durante o combate (DDL-0364): o que ele fez vira
//     só um card no log, e um jogador alvo só entra no texto do card.
//   - O AmountStepper sem foco automático: vários campos no mesmo painel.
//   - O efeito se escolhe no mesmo seletor do "Add effect" da ficha (effectSource): o chip fecha o painel com o que já
//     foi preenchido (`{ pickEffect, draft }`), a página abre o seletor (SceneOverlays) e o painel volta com o rascunho
//     (`draft`) e o causador; quem grava (useSceneActions.openPlayer) acha o efeito curado ou abre o efeito próprio,
//     como a ficha da criatura. O efeito que um jogador põe não acaba com a concentração dele: a cena não a conhece.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import ChoiceChips from '../common/ChoiceChips';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import Toggle from '../common/Toggle';
import { useDialogClose } from '../common/dialogContext';
import AmountStepper from '../play/AmountStepper';
import DamageTypePicker from '../play/DamageTypePicker';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import panel from '../play/PlayPanels.module.css';

const WHAT = [['Attack', 'Attack'], ['Spell', 'Spell'], ['Other', 'Other']];
const SAVES = [['none', 'No save'], ['saved', 'Saved'], ['failed', 'Failed']];
const SAVE_ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => ({ value: a, label: a.toUpperCase() }));
const ON_SAVE = [['half', 'Half damage'], ['none', 'No damage']];

/** Os alvos em chips: cada um liga e desliga. */
function TargetChips({ targets, chosen, onToggle }) {
  return (
    <div className={panel.chips}>
      {targets.map((t) => (
        <Chip key={t.key} active={chosen.includes(t.key)} onClick={() => onToggle(t.key)}>
          {t.name}{t.hp ? ` · ${t.hp}` : ''}
        </Chip>
      ))}
    </div>
  );
}

/**
 * A iniciativa dos jogadores antes do combate.
 * @param {{ players: { id: string, name: string }[] }} props
 */
export function StartCombatPanel({ players, creatures = [] }) {
  const close = useDialogClose();
  const [values, setValues] = useState(() => Object.fromEntries(players.map((p) => [p.id, ''])));
  const [waiting, setWaiting] = useState([]);
  const hold = (id) => setWaiting((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const set = (id, v) => setValues((cur) => ({ ...cur, [id]: v }));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        close({ players: Object.fromEntries(Object.entries(values).map(([id, v]) => [id, v === '' ? null : Math.trunc(Number(v))])), waiting });
      }}
    >
      <p className={panel.note}>Monsters and NPCs roll their own, one roll per group. Leave a player empty to roll a d20 for them.</p>
      {players.map((p) => (
        <div key={p.id} className={panel.field}>
          <span className={panel.label}>{p.name}</span>
          <AmountStepper value={values[p.id]} onChange={(v) => set(p.id, v)} label={`${p.name} initiative`} min={null} autoFocus={false} />
        </div>
      ))}
      {!players.length && <p className={panel.note}>No players in the Party tab: only the creatures roll.</p>}
      {creatures.length > 1 && (
        <div className={panel.field}>
          <span className={panel.label}>Not in the fight yet</span>
          <div className={panel.chips}>
            {creatures.map((c) => <Chip key={c.id} active={waiting.includes(c.id)} onClick={() => hold(c.id)}>{c.name}</Chip>)}
          </div>
          <span className={panel.note}>Reinforcements and later phases: they join from the Combatants list when they arrive.</span>
        </div>
      )}
      <PanelFoot>
        <Button type="submit" variant="primary">Roll initiative</Button>
      </PanelFoot>
    </form>
  );
}

/**
 * O painel curto do jogador: a iniciativa no combate e o que ele fez.
 * @param {{ name: string, combat: boolean, initiative: number|null, targets: object[], draft?: object|null }} props
 */
export function PlayerPanel({ name, combat, initiative, targets, draft = null }) {
  const close = useDialogClose();
  const [init, setInit] = useState(draft?.init ?? (initiative == null ? '' : String(initiative)));
  const [what, setWhat] = useState(draft?.what ?? 'Attack');
  const [text, setText] = useState(draft?.text ?? '');
  const [chosen, setChosen] = useState(draft?.chosen ?? []);
  const [amount, setAmount] = useState(draft?.amount ?? '');
  const [type, setType] = useState(draft?.type ?? '');
  const [apply, setApply] = useState(draft?.apply ?? true);
  const [effect, setEffect] = useState(draft?.effect ?? null);
  const [saving, setSaving] = useState(draft?.saving ?? false);
  const [ability, setAbility] = useState(draft?.ability ?? 'dex');
  const [dc, setDc] = useState(draft?.dc ?? '15');
  const [onSave, setOnSave] = useState(draft?.onSave ?? 'half');
  const dcN = Math.trunc(Number(dc) || 0);
  const n = Math.max(0, Math.trunc(Number(amount) || 0));
  const toggle = (key) => setChosen((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  const hitsCreature = chosen.some((k) => targets.find((t) => t.key === k)?.member);
  const initChanged = combat && init !== '' && Math.trunc(Number(init)) !== initiative;
  const hasLog = text.trim() || chosen.length || n > 0 || effect;

  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (!hasLog && !initChanged) return;
        close({
          ...(initChanged ? { initiative: Math.trunc(Number(init)) } : {}),
          ...(hasLog ? { log: { what, text: text.trim(), targets: chosen.map((k) => targets.find((t) => t.key === k)).filter(Boolean), amount: n, type, apply: apply && hitsCreature, ...(effect && hitsCreature ? { effect } : {}), ...(saving && apply && hitsCreature && n > 0 && dcN > 0 ? { save: { ability, dc: dcN, onSave } } : {}) } } : {}),
        });
      }}
    >
      {combat && (
        <div className={panel.field}>
          <span className={panel.label}>Initiative</span>
          <AmountStepper value={init} onChange={setInit} label={`${name} initiative`} min={null} autoFocus={false} />
        </div>
      )}
      <div className={panel.field}>
        <span className={panel.label}>Log what they did</span>
        <SegmentedControl block ariaLabel="What they did" value={what} onChange={setWhat} options={WHAT} />
        <input className={panel.input} value={text} placeholder="Longsword, Fireball, hid behind the cart..." aria-label="What they did, in words" onChange={(e) => setText(e.target.value)} />
      </div>
      {targets.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>Targets</span>
          <TargetChips targets={targets} chosen={chosen} onToggle={toggle} />
        </div>
      )}
      <div className={panel.field}>
        <span className={panel.label}>Damage (optional)</span>
        <AmountStepper value={amount} onChange={setAmount} jumps={[5, 10]} label="Damage" autoFocus={false} />
        {n > 0 && <DamageTypePicker types={DAMAGE_TYPES} value={type} onChange={(t) => setType(t === type ? '' : t)} />}
        {n > 0 && hitsCreature && <Toggle checked={apply} onChange={setApply} label="Take it from the creatures' hit points" />}
        {n > 0 && hitsCreature && apply && <Toggle checked={saving} onChange={setSaving} label="Each creature makes a saving throw" hint="The app rolls each one's save, with its conditions" />}
      </div>
      {n > 0 && hitsCreature && apply && saving && (
        <div className={panel.field}>
          <span className={panel.label}>Saving throw</span>
          <ChoiceChips clearable={false} ariaLabel="Save ability" options={SAVE_ABILITIES} value={ability} onChange={setAbility} />
          <SegmentedControl block ariaLabel="On a successful save" value={onSave} onChange={setOnSave} options={ON_SAVE} />
        </div>
      )}
      {n > 0 && hitsCreature && apply && saving && (
        <div className={panel.field}>
          <span className={panel.label}>Save DC</span>
          <AmountStepper value={dc} onChange={setDc} label="Save DC" autoFocus={false} />
        </div>
      )}
      <div className={panel.field}>
        <span className={panel.label}>Effect (optional)</span>
        <div className={panel.chips}>
          {effect
            ? <Chip onRemove={() => setEffect(null)}>{effect.name}</Chip>
            : <Chip add onClick={() => close({ pickEffect: true, draft: { init, what, text, chosen, amount, type, apply, effect, saving, ability, dc, onSave } })}>Effect</Chip>}
        </div>
        {effect && !hitsCreature && <span className={panel.note}>Pick a monster or NPC as a target to put the effect on it.</span>}
      </div>
      <PanelFoot>
        <Button type="submit" variant="primary" disabled={!hasLog && !initChanged}>{hasLog ? 'Add to history' : 'Save'}</Button>
      </PanelFoot>
    </form>
  );
}

/**
 * O "Apply to" do dano de um monstro.
 * @param {{ amount: number, types: string[], targets: object[] }} props
 */
export function ApplyPanel({ amount, types, targets }) {
  const close = useDialogClose();
  const [chosen, setChosen] = useState([]);
  const [value, setValue] = useState(String(amount ?? ''));
  const [type, setType] = useState(types[0] ?? '');
  const [save, setSave] = useState('none');
  const n = Math.max(0, Math.trunc(Number(value) || 0));
  const toggle = (key) => setChosen((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen.length && n > 0) close({ targets: chosen.map((k) => targets.find((t) => t.key === k)).filter(Boolean), amount: n, type, save: save === 'none' ? null : save });
      }}
    >
      <div className={panel.field}>
        <span className={panel.label}>Targets</span>
        <TargetChips targets={targets} chosen={chosen} onToggle={toggle} />
        <span className={panel.note}>A player only goes into the log: they take the damage on their own sheet.</span>
      </div>
      <AmountStepper value={value} onChange={setValue} jumps={[5, 10]} label="Damage" autoFocus={false} />
      {types.length > 1 && <DamageTypePicker types={types} value={type} onChange={setType} />}
      <div className={panel.field}>
        <span className={panel.label}>Save for half damage</span>
        <SegmentedControl block ariaLabel="Save for half damage" value={save} onChange={setSave} options={SAVES} />
      </div>
      <PanelFoot>
        <Button type="submit" variant="danger" disabled={!chosen.length || n <= 0}>Apply</Button>
      </PanelFoot>
    </form>
  );
}
