// =============================================================================
// ScenePanels: os painéis da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   Os painéis que a cena abre num diálogo do app (sceneDialogs.jsx), no desenho dos painéis do
//   play mode (PlayPanels.module.css, AmountStepper, PanelFoot):
//   - StartCombatPanel: a iniciativa de cada jogador antes do combate (o número que ele disse, ou
//     vazio para "Roll for them", um d20 puro); os monstros e NPCs rolam sozinhos, menos os marcados "Not in the fight
//     yet" (reforços, a fase seguinte, DDL-0384). Fecha com { players: { [grupo]: número|null }, waiting: [grupo] }.
//   - PlayerPanel: o painel curto do jogador (DM-DESIGN-PROPOSAL §4.3): a iniciativa, só durante o combate, e os botões
//     do turno (EconomyButtons, os mesmos do cartão do jogador da página de combate, DDL-0403). Fecha com { initiative } e/ou { economy }: o
//     gasto abre a janela por etapas (PlayerActionPanel) pelo logPlayerAction.
//   - ApplyPanel: o "Apply to" do dano de um monstro: os alvos, o número (o da rolagem), o tipo e a
//     salvaguarda de metade. Fecha com { members, amount, type, save }.
//   - CombatSummaryPanel: o resumo do fim do combate, na janela de prévia (DDL-0392).
//
// FUNÇÕES
//   StartCombatPanel(props), PlayerPanel(props), ApplyPanel(props), CombatSummaryPanel(props): os painéis.
//   AimPanel({ note, aim }): em quem pega uma ação que só pede salvaguarda (DDL-0452).
//   SummaryRow(props): uma linha do resumo, o nome e o valor.
//
// DECISÕES E ARMADILHAS
//   - Do jogador nada é guardado além da iniciativa durante o combate (DDL-0364): o que ele fez vira
//     só um card no log, e um jogador alvo só entra no texto do card.
//   - O AmountStepper sem foco automático: vários campos no mesmo painel.
//   - O painel do jogador não monta mais o turno (DDL-0403): o compositor de uma tela só (o PlayerComposer) saiu, e o turno
//     é o mesmo nos dois lugares, a janela por etapas.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import { useDialogClose } from '../common/dialogContext';
import AmountStepper from '../play/AmountStepper';
import EconomyButtons from './EconomyButtons';
import DamageTypePicker from '../play/DamageTypePicker';
import AimField from '../play/AimField';
import TargetChips from '../play/TargetChips';
import useSessionStore from '../../store/sessionStore';
import Toggle from '../common/Toggle';
import { SaveFields, SendButtons } from '../session/SendPanels';
import panel from '../play/PlayPanels.module.css';

const NO_CALLS = {};
const SAVES = [['none', 'No save'], ['saved', 'Saved'], ['failed', 'Failed']];

/**
 * A iniciativa dos jogadores antes do combate.
 * @param {{ players: { id: string, name: string, characterId?: string|null }[] }} props `characterId` só de quem está ligado
 */
export function StartCombatPanel({ players, creatures = [] }) {
  const close = useDialogClose();
  const calls = useSessionStore((s) => s.host?.calls) ?? NO_CALLS;
  const rolled = (p) => (Number.isFinite(calls[p.characterId]) ? String(calls[p.characterId]) : '');
  const [values, setValues] = useState(() => Object.fromEntries(players.map((p) => [p.id, ''])));
  const [waiting, setWaiting] = useState([]);
  const hold = (id) => setWaiting((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const set = (id, v) => setValues((cur) => ({ ...cur, [id]: v }));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        close({ players: Object.fromEntries(players.map((p) => [p.id, values[p.id] || rolled(p)]).map(([id, v]) => [id, v === '' ? null : Math.trunc(Number(v))])), waiting });
      }}
    >
      <p className={panel.note}>Monsters and NPCs roll their own, one roll per group. Leave a player empty to roll a d20 for them.</p>
      {players.map((p) => (
        <div key={p.id} className={panel.field}>
          <span className={panel.label}>{p.name}</span>
          {p.characterId && <span className={panel.note} role="status">{rolled(p) ? `Rolled ${rolled(p)} on their device.` : 'Asked on their device. If you start first, a d20 stands in until they roll.'}</span>}
          <AmountStepper value={values[p.id] || rolled(p)} onChange={(v) => set(p.id, v)} label={`${p.name} initiative`} min={null} autoFocus={false} />
        </div>
      ))}
      {!players.length && <p className={panel.note}>No players in the Party of the campaign: only the creatures roll.</p>}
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
 * O painel do jogador: a iniciativa (durante o combate) e os botões do turno, que abrem a janela por etapas (DDL-0403).
 * @param {{ player: object, combat: boolean, initiative: number|null }} props
 */
export function PlayerPanel({ player, combat, initiative, linked = false }) {
  const close = useDialogClose();
  const [init, setInit] = useState(initiative == null ? '' : String(initiative));
  const initChanged = combat && init !== '' && Math.trunc(Number(init)) !== initiative;
  const withInit = (extra) => close({ ...(initChanged ? { initiative: Math.trunc(Number(init)) } : {}), ...extra });
  return (
    <div className={panel.form}>
      {combat && (
        <div className={panel.field}>
          <span className={panel.label}>Initiative</span>
          <AmountStepper value={init} onChange={setInit} label={`${player.name} initiative`} min={null} autoFocus={false} />
        </div>
      )}
      <div className={panel.field}>
        <span className={panel.label}>What did they do?</span>
        <EconomyButtons onPick={(economy) => withInit({ economy })} />
      </div>
      {linked && <SendButtons onPick={(send) => withInit({ send })} />}
      {initChanged && (
        <PanelFoot>
          <Button variant="primary" onClick={() => withInit({})}>Save the initiative</Button>
        </PanelFoot>
      )}
    </div>
  );
}

/**
 * O "Apply to" do dano de um monstro.
 * @param {{ amount: number, types: string[], targets: object[], dcSave?: { ability: string, dc: number, onSave: string }|null }} props
 */
export function ApplyPanel({ amount, types, targets, dcSave = null }) {
  const close = useDialogClose();
  const [chosen, setChosen] = useState([]);
  const [value, setValue] = useState(String(amount ?? ''));
  const [type, setType] = useState(types[0] ?? '');
  const [save, setSave] = useState('none');
  const [asks, setAsks] = useState(!!dcSave);
  const [their, setTheir] = useState(dcSave ? { ...dcSave, dc: String(dcSave.dc) } : { ability: 'dex', dc: '13', onSave: 'half' });
  const n = Math.max(0, Math.trunc(Number(value) || 0));
  const picked = chosen.map((k) => targets.find((t) => t.key === k)).filter(Boolean);
  const linked = picked.filter((t) => t.linked);
  const dc = Math.trunc(Number(their.dc) || 0);
  const asking = asks && linked.length > 0 && dc > 0;
  const toggle = (key) => setChosen((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen.length && n > 0) close({ targets: picked, amount: n, type, save: save === 'none' ? null : save, ask: asking ? { ...their, dc } : null });
      }}
    >
      <div className={panel.field}>
        <span className={panel.label}>Targets</span>
        <TargetChips targets={targets} chosen={chosen} onToggle={toggle} />
        {linked.length > 0 && <span className={panel.note}>A connected player takes it on their own sheet, with their resistances.</span>}
        {picked.some((t) => !t.member && !t.linked) && <span className={panel.note}>A player who is not connected only goes into the log: they take the damage on their own sheet.</span>}
      </div>
      <AmountStepper value={value} onChange={setValue} jumps={[5, 10]} label="Damage" autoFocus={false} />
      {types.length > 1 && <DamageTypePicker types={types} value={type} onChange={setType} />}
      {linked.length > 0 && (
        <div className={panel.field}>
          <Toggle checked={asks} onChange={setAsks} label="Connected players roll the save" size="sm" />
          {asks && <SaveFields value={their} onChange={setTheir} />}
        </div>
      )}
      {!(asking && linked.length === picked.length) && (
        <div className={panel.field}>
          <span className={panel.label}>{asking ? 'Save of the others' : 'Save for half damage'}</span>
          <SegmentedControl block ariaLabel="Save for half damage" value={save} onChange={setSave} options={SAVES} />
        </div>
      )}
      <PanelFoot>
        <Button type="submit" variant="danger" disabled={!chosen.length || n <= 0}>Apply</Button>
      </PanelFoot>
    </form>
  );
}

/**
 * Em quem uma ação pega (uma salvaguarda sem dano).
 * @param {{ note: string, aim: object }} props
 */
export function AimPanel({ note, aim }) {
  const close = useDialogClose();
  const [at, setAt] = useState(aim.picked);
  return (
    <div className={panel.form}>
      <p className={panel.note}>{note}</p>
      <AimField aim={aim} value={at} onChange={setAt} />
      <PanelFoot>
        <Button onClick={() => close([])}>No target</Button>
        <Button variant="primary" disabled={!at.length} onClick={() => close(at)}>Next</Button>
      </PanelFoot>
    </div>
  );
}

/** Uma linha do resumo: o nome à esquerda e o valor à direita. */
function SummaryRow({ name, value }) {
  return (
    <div className={panel.stepRow}>
      <span>{name}</span>
      <span className={panel.label}>{value}</span>
    </div>
  );
}

/**
 * O resumo do fim do combate (combatSummary, DDL-0392): as rodadas, quem caiu com o XP de cada um, o XP dividido pelos
 * jogadores e os PV de cada NPC que lutou.
 * @param {{ summary: object }} props
 */
export function CombatSummaryPanel({ summary }) {
  const s = summary;
  const fmt = (n) => n.toLocaleString('en-US');
  return (
    <div className={panel.form}>
      <SummaryRow name="Rounds" value={s.rounds} />
      <div className={panel.field}>
        <span className={panel.label}>Fell in this fight</span>
        {s.fallen.length
          ? s.fallen.map((f) => <SummaryRow key={f.member} name={f.name} value={f.xp ? `${fmt(f.xp)} XP` : ''} />)
          : <p className={panel.note}>Nobody.</p>}
      </div>
      {s.xp > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>Experience</span>
          <SummaryRow name="Total" value={`${fmt(s.xp)} XP`} />
          {s.each != null && <SummaryRow name={`Each of ${s.players} player${s.players === 1 ? '' : 's'}`} value={`${fmt(s.each)} XP`} />}
        </div>
      )}
      {s.npcs.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>NPCs</span>
          {s.npcs.map((n) => (
            <SummaryRow key={n.member} name={n.name} value={`${n.down ? 'Down' : `${n.current}/${n.max} HP`}${n.conditions.length ? ` · ${n.conditions.join(', ')}` : ''}`} />
          ))}
          <p className={panel.note}>What carries over to the next scene: the NPC list there offers "Carry over".</p>
        </div>
      )}
    </div>
  );
}
