// =============================================================================
// PlayerComposer: o turno de um jogador, montado pelo mestre (o modo de combate, CM2, DDL-0389)
// =============================================================================
// O QUE FAZ
//   O que um jogador fez na vez dele, com as peças dos painéis do play mode (docs/DM-COMBAT-MODE-PROPOSAL.md §5.3):
//   - "What was it?" (um texto: Longsword, Fireball);
//   - o jeito no alternador: Attack (o jogador rolou o ataque; o mestre marca Hit, Miss ou Crit por alvo, ou digita o
//     total do jogador e o app compara com a CA), Save (os seis atributos, a CD, Half ou None no sucesso; o app rola a
//     salvaguarda de cada alvo e pergunta a Legendary Resistance), Damage (dano sem acerto) e Effect (só o efeito);
//   - os alvos em Chips com a CA e o PV no `count`; a cobertura de cada alvo (no Attack e na salvaguarda de DES);
//   - as linhas de dano: o total e o tipo de cada uma ("+ Damage" põe outra: a arma e o trovão do Booming Blade);
//   - os efeitos no acerto ou na falha: condições e efeitos pelos seletores de sempre;
//   - a prévia por alvo (as linhas que o card vai ter) e o botão que aplica.
//   Mora no cartão do jogador da aba Turn e no painel do jogador (o mesmo componente nos dois lugares).
//
// FUNÇÕES
//   PlayerComposer(props): o compositor. `player` (o grupo do jogador), `actions` (useSceneActions), `initial` (o
//     rascunho que volta depois de escolher um efeito no diálogo), `onPick(kind, draft)` (só no diálogo: fecha para o
//     seletor da página), `onDone(log)`, `extraDirty` (o painel tem outra mudança, a iniciativa), `submitLabel`.
//   TypeLine(props): uma linha de dano (o total e o tipo).
//
// DECISÕES E ARMADILHAS
//   - Sem `onPick` (o cartão da aba Turn), os seletores abrem direto na página (actions.pickCondition,
//     actions.pickEffectSource): o cartão não está num diálogo. No diálogo, o seletor ficaria embaixo dele, então o
//     painel fecha com o rascunho e volta (o caminho do DDL-0380).
//   - Mudar o jeito, os alvos, o atributo, a CD ou a cobertura apaga as salvaguardas já roladas: a prévia é sempre o que
//     vai ser gravado.
//   - O tipo escolhido vira uma Chip com X (a escolhida removível); sem tipo, o DamageTypePicker com os 13.
//   - Nada do jogador é guardado (DDL-0364): a CD que volta preenchida é lida do histórico (actions.lastDc).
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import ChoiceChips from '../common/ChoiceChips';
import Icon from '../common/Icon';
import SegmentedControl from '../common/SegmentedControl';
import AmountStepper from '../play/AmountStepper';
import DamageTypePicker from '../play/DamageTypePicker';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import panel from '../play/PlayPanels.module.css';
import styles from './ScenePlay.module.css';

const MODES = [['attack', 'Attack'], ['save', 'Save'], ['damage', 'Damage'], ['effect', 'Effect']];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => ({ value: a, label: a.toUpperCase() }));
const ON_SAVE = [['half', 'Half'], ['none', 'None']];
const HITS = [['hit', 'Hit'], ['miss', 'Miss'], ['crit', 'Crit']];
const COVER = [['0', 'No cover'], ['2', '+2'], ['5', '+5']];
const EFFECT_WHEN = { attack: 'On a hit', save: 'On a failed save', damage: 'On the targets', effect: 'On the targets' };

/** Uma linha de dano: o total e o tipo. */
function TypeLine({ line, index, onChange, onRemove }) {
  return (
    <div className={styles.damageLine}>
      <div className={styles.damageTop}>
        <AmountStepper value={line.amount} onChange={(amount) => onChange({ ...line, amount })} jumps={[5, 10]} label={`Damage ${index + 1}`} autoFocus={false} />
        {onRemove && (
          <Button icon size="sm" onClick={onRemove} aria-label="Remove this damage" title="Remove this damage"><Icon name="close" /></Button>
        )}
      </div>
      {line.type
        ? <div className={panel.chips}><Chip active onRemove={() => onChange({ ...line, type: '' })} removeLabel="Change the type">{line.type.replace(/^./, (c) => c.toUpperCase())}</Chip></div>
        : <DamageTypePicker types={DAMAGE_TYPES} value="" onChange={(type) => onChange({ ...line, type })} />}
    </div>
  );
}

/**
 * O turno de um jogador.
 * @param {{ player: object, actions: object, initial?: object|null, onPick?: Function|null, onDone: (log: object|null) => void,
 *   extraDirty?: boolean, submitLabel?: string }} props
 */
export default function PlayerComposer({ player, actions, initial = null, onPick = null, onDone, extraDirty = false, submitLabel }) {
  const targets = actions.playerTargets(player);
  const [mode, setModeRaw] = useState(initial?.mode ?? 'attack');
  const [what, setWhat] = useState(initial?.what ?? '');
  const [chosen, setChosenRaw] = useState(initial?.chosen ?? []);
  const [cover, setCoverRaw] = useState(initial?.cover ?? {});
  const [hits, setHits] = useState(initial?.hits ?? {});
  const [total, setTotal] = useState(initial?.total ?? '');
  const [ability, setAbilityRaw] = useState(initial?.ability ?? 'dex');
  const [dc, setDcRaw] = useState(initial?.dc ?? String(actions.lastDc(player) ?? 15));
  const [onSave, setOnSave] = useState(initial?.onSave ?? 'half');
  const [damage, setDamage] = useState(initial?.damage ?? [{ amount: '', type: '' }]);
  const [effects, setEffects] = useState(initial?.effects ?? []);
  const [outcomes, setOutcomes] = useState(initial?.outcomes ?? null);
  const [busy, setBusy] = useState(false);

  const clearSaves = () => setOutcomes(null);
  const setMode = (v) => { setModeRaw(v); clearSaves(); };
  const setAbility = (v) => { setAbilityRaw(v); clearSaves(); };
  const setDc = (v) => { setDcRaw(v); clearSaves(); };
  const setCover = (key, v) => { setCoverRaw((c) => ({ ...c, [key]: Number(v) })); clearSaves(); };
  const toggle = (key) => {
    setChosenRaw((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
    clearSaves();
  };

  const picked = chosen.map((k) => targets.find((t) => t.key === k)).filter(Boolean);
  const creatures = picked.filter((t) => t.member).map((t) => ({ ...t, cover: cover[t.key] ?? 0 }));
  const totalN = String(total).trim() === '' ? null : Math.trunc(Number(total) || 0);
  const hitOf = (t) => hits[t.key] ?? (totalN != null ? (totalN >= (t.ac ?? 0) + (t.cover ?? 0) ? 'hit' : 'miss') : 'hit');
  const dcN = Math.trunc(Number(dc) || 0);
  const lines = mode === 'effect' ? [] : damage.filter((d) => Math.trunc(Number(d.amount) || 0) > 0);
  const draft = { mode, what, chosen, cover, hits, total, ability, dc, onSave, damage, effects, outcomes };
  const log = {
    mode,
    what: what.trim(),
    targets: picked.map((t) => (t.member ? { ...t, cover: cover[t.key] ?? 0 } : t)),
    damage: lines.map((d) => ({ amount: Math.trunc(Number(d.amount) || 0), type: d.type })),
    save: mode === 'save' ? { ability, dc: dcN, onSave } : null,
    outcomes: mode === 'attack'
      ? Object.fromEntries(creatures.map((t) => [t.member, { hit: hitOf(t) }]))
      : mode === 'save' ? outcomes ?? {} : {},
    effects,
  };
  const needsSaves = mode === 'save' && creatures.length > 0 && !outcomes;
  const preview = creatures.length && !needsSaves ? actions.previewPlayer(player, log) : [];
  const applies = creatures.length > 0 && (lines.length > 0 || effects.length > 0);
  const hasLog = !!(log.what || picked.length || lines.length || effects.length);

  const addEffect = async (kind) => {
    if (onPick) return onPick(kind, draft);
    const res = kind === 'condition'
      ? await actions.pickCondition(`What did ${player.name} put on the targets?`)
      : await actions.pickEffectSource(`What did ${player.name} put on the targets?`);
    if (res) setEffects((cur) => [...cur, kind === 'condition' ? { kind, name: res } : { kind, name: res.name, source: res }]);
    return null;
  };
  const rollSaves = async () => {
    setBusy(true);
    try {
      setOutcomes(await actions.rollPlayerSaves(creatures, ability, dcN));
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setWhat('');
    setChosenRaw([]);
    setCoverRaw({});
    setHits({});
    setTotal('');
    setDamage([{ amount: '', type: '' }]);
    setEffects([]);
    setOutcomes(null);
  };
  const submit = async () => {
    if (needsSaves) return rollSaves();
    if (!hasLog) return onDone(null);
    setBusy(true);
    try {
      await onDone(log);
      reset();
    } finally {
      setBusy(false);
    }
    return null;
  };

  return (
    <div className={styles.composer}>
      <div className={panel.field}>
        <span className={panel.label}>What was it?</span>
        <input className={panel.input} value={what} placeholder="Longsword, Fireball, Grapple..." aria-label="What they used" onChange={(e) => setWhat(e.target.value)} />
        <SegmentedControl block ariaLabel="How it works" value={mode} onChange={setMode} options={MODES} />
      </div>

      {targets.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>Targets</span>
          <div className={panel.chips}>
            {targets.map((t) => (
              <Chip key={t.key} active={chosen.includes(t.key)} onClick={() => toggle(t.key)} count={t.member ? `AC ${t.ac ?? '-'} · ${t.hp}` : undefined}>
                {t.name}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {mode === 'attack' && creatures.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>The player&apos;s total (optional)</span>
          <AmountStepper value={total} onChange={setTotal} label="The player's attack total" min={null} autoFocus={false} />
        </div>
      )}

      {mode === 'save' && (
        <div className={panel.field}>
          <span className={panel.label}>Saving throw</span>
          <ChoiceChips clearable={false} ariaLabel="Save ability" options={ABILITIES} value={ability} onChange={setAbility} />
          <div className={styles.saveRow}>
            <AmountStepper value={dc} onChange={setDc} label="Save DC" autoFocus={false} />
            <SegmentedControl ariaLabel="On a successful save" value={onSave} onChange={setOnSave} options={ON_SAVE} />
          </div>
          <span className={panel.note}>DC, then what a success does to the damage. The effects below land only on a failure.</span>
        </div>
      )}

      {creatures.length > 0 && (mode === 'attack' || (mode === 'save' && ability === 'dex')) && (
        <div className={panel.field}>
          <span className={panel.label}>{mode === 'attack' ? 'Each target' : 'Cover'}</span>
          <ul className={styles.targetRows}>
            {creatures.map((t) => (
              <li key={t.key} className={styles.targetRow}>
                <span className={styles.targetName}>{t.name}<span className={styles.muted}> · AC {(t.ac ?? 0) + (t.cover ?? 0)}</span></span>
                {mode === 'attack' && (
                  <SegmentedControl size="sm" ariaLabel={`${t.name}: hit or miss`} value={hitOf(t)} onChange={(v) => setHits((h) => ({ ...h, [t.key]: v }))} options={HITS} />
                )}
                <SegmentedControl size="sm" ariaLabel={`${t.name}: cover`} value={String(t.cover ?? 0)} onChange={(v) => setCover(t.key, v)} options={COVER} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode !== 'effect' && (
        <div className={panel.field}>
          <span className={panel.label}>{mode === 'attack' ? 'Damage on a hit' : 'Damage'}</span>
          {damage.map((line, i) => (
            <TypeLine
              key={i}
              line={line}
              index={i}
              onChange={(next) => setDamage((cur) => cur.map((d, j) => (j === i ? next : d)))}
              onRemove={damage.length > 1 ? () => setDamage((cur) => cur.filter((_, j) => j !== i)) : null}
            />
          ))}
          <div className={panel.chips}><Chip add onClick={() => setDamage((cur) => [...cur, { amount: '', type: '' }])}>Damage</Chip></div>
        </div>
      )}

      <div className={panel.field}>
        <span className={panel.label}>{EFFECT_WHEN[mode]}</span>
        <div className={panel.chips}>
          {effects.map((e, i) => (
            <Chip key={`${e.name}-${i}`} onRemove={() => setEffects((cur) => cur.filter((_, j) => j !== i))}>{e.name}</Chip>
          ))}
          <Chip add onClick={() => addEffect('condition')}>Condition</Chip>
          <Chip add onClick={() => addEffect('effect')}>Effect</Chip>
        </div>
      </div>

      {preview.length > 0 && (
        <div className={styles.preview} aria-live="polite">
          <span className={panel.label}>What happens</span>
          {preview.map((l) => <p key={l} className={styles.previewLine}>{l}</p>)}
        </div>
      )}

      <Button variant="primary" onPage onClick={submit} disabled={busy || (!hasLog && !extraDirty)}>
        {needsSaves ? `Roll ${creatures.length === 1 ? 'the save' : `${creatures.length} saves`}` : applies ? `Apply to ${creatures.length}` : hasLog ? 'Add to history' : submitLabel ?? 'Save'}
      </Button>
    </div>
  );
}
