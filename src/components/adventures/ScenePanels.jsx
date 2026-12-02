// =============================================================================
// ScenePanels: os painéis da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   Os painéis que a cena abre num diálogo do app (sceneDialogs.jsx), no desenho dos painéis do
//   play mode (PlayPanels.module.css, AmountStepper, PanelFoot):
//   - StartCombatPanel: a iniciativa de cada jogador antes do combate (o número que ele disse, ou
//     vazio para "Roll for them", um d20 puro); os monstros e NPCs rolam sozinhos, menos os marcados "Not in the fight
//     yet" (reforços, a fase seguinte, DDL-0384). Fecha com { players: { [grupo]: número|null }, waiting: [grupo] }.
//   - PlayerPanel: o painel curto do jogador (DM-DESIGN-PROPOSAL §4.3): a iniciativa, só durante o combate, e o turno
//     dele no PlayerComposer (o mesmo do cartão da aba Turn, DDL-0389). Fecha com { initiative } e/ou { log }, ou
//     { pick, draft } para escolher uma condição ou um efeito no seletor da página.
//   - ApplyPanel: o "Apply to" do dano de um monstro: os alvos, o número (o da rolagem), o tipo e a
//     salvaguarda de metade. Fecha com { members, amount, type, save }.
//   - CombatSummaryPanel: o resumo do fim do combate, na janela de prévia (DDL-0392).
//
// FUNÇÕES
//   StartCombatPanel(props), PlayerPanel(props), ApplyPanel(props), CombatSummaryPanel(props): os painéis.
//   SummaryRow(props): uma linha do resumo, o nome e o valor.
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
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import { useDialogClose } from '../common/dialogContext';
import AmountStepper from '../play/AmountStepper';
import PlayerComposer from './PlayerComposer';
import DamageTypePicker from '../play/DamageTypePicker';
import panel from '../play/PlayPanels.module.css';

const SAVES = [['none', 'No save'], ['saved', 'Saved'], ['failed', 'Failed']];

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
 * O painel do jogador: a iniciativa (durante o combate) e o turno dele no PlayerComposer (DDL-0389).
 * @param {{ player: object, actions: object, combat: boolean, initiative: number|null, offTurn?: boolean, draft?: object|null }} props
 */
export function PlayerPanel({ player, actions, combat, initiative, offTurn = false, draft = null }) {
  const close = useDialogClose();
  const [init, setInit] = useState(draft?.init ?? (initiative == null ? '' : String(initiative)));
  const initChanged = combat && init !== '' && Math.trunc(Number(init)) !== initiative;
  return (
    <div className={panel.form}>
      {combat && (
        <div className={panel.field}>
          <span className={panel.label}>Initiative</span>
          <AmountStepper value={init} onChange={setInit} label={`${player.name} initiative`} min={null} autoFocus={false} />
        </div>
      )}
      <PlayerComposer
        player={player}
        actions={actions}
        initial={draft?.composer ?? null}
        offTurn={offTurn}
        extraDirty={initChanged}
        onPick={(kind, composer) => close({ pick: kind, draft: { init, composer } })}
        onDone={(log) => close({ ...(initChanged ? { initiative: Math.trunc(Number(init)) } : {}), ...(log ? { log } : {}) })}
      />
    </div>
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
