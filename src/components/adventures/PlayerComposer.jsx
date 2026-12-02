// =============================================================================
// PlayerComposer: o turno de um jogador, montado pelo mestre (o modo de combate, CM2 e CM3, DDL-0389 e DDL-0390)
// =============================================================================
// O QUE FAZ
//   O que um jogador fez na vez dele, com as peças dos painéis do play mode (docs/DM-COMBAT-MODE-PROPOSAL.md §5.3 e §5.5):
//   - "What was it?": o campo do seletor (PickerField com a entity `source`: uma magia, Grapple, Shove, uma manobra), que
//     preenche o resto, marcado em "Custom" por padrão (DDL-0393); com Custom, um nome livre embaixo; o círculo da
//     magia; a nota da fonte;
//   - o jeito no alternador: Attack (o total do jogador contra a CA, ou Hit, Miss e Crit por alvo), Save (os seis
//     atributos, ou "o alvo escolhe"; a CD; Half ou None no sucesso; o app rola a de cada alvo e pergunta a Legendary
//     Resistance), Damage e Effect;
//   - os alvos em Chips com a CA e o PV; a cobertura por alvo;
//   - as linhas de dano: o total, o tipo (os da fonte, quando ela deixa escolher) e o dado ao lado;
//   - os efeitos no acerto ou na falha, as condições que a fonte sugere, a concentração do jogador;
//   - a prévia ("What happens") e o botão que aplica.
//   Mora no cartão do jogador da aba Turn e no painel do jogador (o mesmo componente nos dois lugares).
//
// FUNÇÕES
//   PlayerComposer(props): o compositor. `player`, `actions` (useSceneActions), `initial` (o rascunho que volta depois de
//     escolher no diálogo), `onPick(kind, draft)` (só no diálogo: fecha para o seletor da página), `onDone(log)`,
//     `extraDirty` (o painel tem outra mudança, a iniciativa), `submitLabel`, `offTurn` (fora da vez do jogador: "As a
//     reaction" vem ligado e o card grava "(reaction)", DDL-0391).
//   TypeLine(props): uma linha de dano (o total, o tipo e o dado), também da janela por etapas (DDL-0394). cap(s): a inicial
//     maiúscula.
//
// DECISÕES E ARMADILHAS
//   - O estado é UM rascunho (composerDraft.js): o diálogo devolve-o para escolher no seletor da página e volta com ele, e
//     a fonte se aplica pelas mesmas funções nos dois lugares.
//   - O PickerField abre o seletor pelo `onOpen` (o da página, não o próprio): no diálogo, o painel próprio ficaria embaixo.
//   - Sem `onPick` (o cartão da aba Turn), os seletores abrem direto na página (actions.pickSource, pickCondition,
//     pickEffectSource): o cartão não está num diálogo. No diálogo, o seletor ficaria embaixo dele (o caminho do DDL-0380).
//   - Mudar o jeito, os alvos, o atributo, a CD, a cobertura ou a fonte apaga as salvaguardas já roladas.
//   - O tipo é uma lista suspensa (ChoiceMenuButton, DDL-0395, pedido do dono: as 13 pílulas tomavam a janela), com
//     "No type" primeiro (o dano sem tipo vale, DDL-0220) e os 13 tipos, ou só os que a fonte deixa escolher.
//   - Nada do jogador é guardado (DDL-0364): a CD lembrada vem do histórico (actions.lastDc); a concentração dele vive
//     na cena só enquanto dura.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import ChoiceChips from '../common/ChoiceChips';
import ChoiceMenuButton from '../common/ChoiceMenuButton';
import Icon from '../common/Icon';
import PickerField from '../common/PickerField';
import SegmentedControl from '../common/SegmentedControl';
import Toggle from '../common/Toggle';
import AmountStepper from '../play/AmountStepper';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { emptyDraft, hitOf, logOf, withLevel, withSource } from './composerDraft';
import sourceEntity from '../../selector/entities/source';
import { useData } from '../../data/dataContext';
import panel from '../play/PlayPanels.module.css';
import styles from './ScenePlay.module.css';

const MODES = [['attack', 'Attack'], ['save', 'Save'], ['damage', 'Damage'], ['effect', 'Effect']];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => ({ value: a, label: a.toUpperCase() }));
const ON_SAVE = [['half', 'Half'], ['none', 'None']];
const HITS = [['hit', 'Hit'], ['miss', 'Miss'], ['crit', 'Crit']];
const COVER = [['0', 'No cover'], ['2', '+2'], ['5', '+5']];
const EFFECT_WHEN = { attack: 'On a hit', save: 'On a failed save', damage: 'On the targets', effect: 'On the targets' };
const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());

/** Uma linha de dano: o total, o tipo e o dado. */
export function TypeLine({ line, index, onChange, onRemove }) {
  return (
    <div className={styles.damageLine}>
      <div className={styles.damageTop}>
        <AmountStepper value={line.amount} onChange={(amount) => onChange({ ...line, amount })} jumps={[5, 10]} label={`Damage ${index + 1}`} autoFocus={false} />
        {line.dice && <span className={panel.note}>{line.dice}</span>}
        {onRemove && (
          <Button icon size="sm" onClick={onRemove} aria-label="Remove this damage" title="Remove this damage"><Icon name="close" /></Button>
        )}
      </div>
      <ChoiceMenuButton
        icon="hurt"
        label="Damage type"
        className={styles.typeMenu}
        options={[{ value: '', label: 'No type' }, ...(line.typeOptions ?? DAMAGE_TYPES).map((t) => ({ value: t, label: cap(t) }))]}
        value={line.type ?? ''}
        onChange={(type) => onChange({ ...line, type })}
      />
    </div>
  );
}

/**
 * O turno de um jogador.
 * @param {{ player: object, actions: object, initial?: object|null, onPick?: Function|null, onDone: (log: object|null) => void,
 *   extraDirty?: boolean, submitLabel?: string, offTurn?: boolean }} props
 */
export default function PlayerComposer({ player, actions, initial = null, onPick = null, onDone, extraDirty = false, submitLabel, offTurn = false }) {
  const { db } = useData();
  const targets = actions.playerTargets(player);
  const [d, setD] = useState(() => initial ?? emptyDraft(actions.lastDc(player) ?? 15, offTurn));
  const [busy, setBusy] = useState(false);
  const set = (fields, keepSaves = false) => setD((cur) => ({ ...cur, ...fields, ...(keepSaves ? {} : { outcomes: null }) }));

  const log = logOf(d, targets);
  const creatures = log.targets.filter((t) => t.member);
  const needsSaves = d.mode === 'save' && creatures.length > 0 && !d.outcomes;
  const preview = creatures.length && !needsSaves ? actions.previewPlayer(player, log) : [];
  const applies = creatures.length > 0 && (log.damage.length > 0 || log.effects.length > 0);
  const hasLog = !!(log.what || log.targets.length || log.damage.length || log.effects.length);
  const toggle = (key) => set({ chosen: d.chosen.includes(key) ? d.chosen.filter((k) => k !== key) : [...d.chosen, key] });
  const suggestions = (d.source?.choices ?? []).filter((c) => !d.effects.some((e) => e.name === c));

  const pick = async (kind) => {
    if (onPick) return onPick(kind, d);
    const heading = kind === 'source' ? `What did ${player.name} use?` : `What did ${player.name} put on the targets?`;
    if (kind === 'source') {
      const entry = await actions.pickSource(heading, d.source?.entry?.id);
      if (entry) setD((cur) => (entry.kind === 'other' ? { ...cur, source: null } : withSource(cur, entry, actions.prepOf(entry, null, player))));
      return null;
    }
    const res = kind === 'condition' ? await actions.pickCondition(heading) : await actions.pickEffectSource(heading);
    if (res) setD((cur) => ({ ...cur, effects: [...cur.effects, kind === 'condition' ? { kind, name: res } : { kind, name: res.name, source: res }] }));
    return null;
  };
  const changeLevel = (level) => setD((cur) => withLevel(cur, actions.prepOf(cur.source.entry, Number(level), player), Number(level)));
  const rollSaves = async () => {
    setBusy(true);
    try {
      const outcomes = await actions.rollPlayerSaves(creatures, d.ability, log.save.dc, log.abilities);
      setD((cur) => ({ ...cur, outcomes }));
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (needsSaves) return rollSaves();
    if (!hasLog) return onDone(null);
    setBusy(true);
    try {
      await onDone(log);
      setD(emptyDraft(Number(d.dc) || 15, offTurn));
    } finally {
      setBusy(false);
    }
    return null;
  };

  return (
    <div className={styles.composer}>
      <div className={panel.field}>
        <span className={panel.label}>What was it?</span>
        <PickerField
          entity={sourceEntity}
          db={db}
          current={d.source ? { label: d.source.name, id: d.source.entry?.id } : { label: 'Custom', source: 'By hand' }}
          showInfo={!!d.source}
          onOpen={() => pick('source')}
          onClear={d.source ? () => set({ source: null, level: null }, true) : undefined}
        />
        {!d.source && (
          <input className={panel.input} value={d.what} placeholder="Name: Longsword, Sneak Attack..." aria-label="What they used" onChange={(e) => set({ what: e.target.value }, true)} />
        )}
        {d.source?.levels && <span className={panel.label}>Cast at level</span>}
        {d.source?.levels && (
          <ChoiceChips
            clearable={false}
            ariaLabel="Spell level"
            options={Array.from({ length: 10 - d.source.levels.min }, (_, i) => ({ value: String(d.source.levels.min + i), label: String(d.source.levels.min + i) }))}
            value={String(d.level ?? d.source.levels.min)}
            onChange={changeLevel}
          />
        )}
        {d.source?.note && <span className={panel.note}>{d.source.note}</span>}
        <SegmentedControl block ariaLabel="How it works" value={d.mode} onChange={(mode) => set({ mode })} options={MODES} />
        {offTurn && (
          <Toggle checked={!!d.reaction} onChange={(reaction) => set({ reaction }, true)} label="As a reaction" hint={`Not ${player.name}'s turn: an opportunity attack, Shield, Counterspell`} size="sm" />
        )}
      </div>

      {targets.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>Targets</span>
          <div className={panel.chips}>
            {targets.map((t) => (
              <Chip key={t.key} active={d.chosen.includes(t.key)} onClick={() => toggle(t.key)} count={t.member ? `AC ${t.ac ?? '-'} · ${t.hp}` : undefined}>
                {t.name}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {d.mode === 'attack' && creatures.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>The player&apos;s total (optional)</span>
          <AmountStepper value={d.total} onChange={(total) => set({ total }, true)} label="The player's attack total" min={null} autoFocus={false} />
        </div>
      )}

      {d.mode === 'save' && (
        <div className={panel.field}>
          <span className={panel.label}>Saving throw</span>
          {d.source?.abilities
            ? <span className={panel.note}>{`The target chooses: ${d.source.abilities.map((a) => a.toUpperCase()).join(' or ')}. The app rolls the better one of each creature.`}</span>
            : <ChoiceChips clearable={false} ariaLabel="Save ability" options={ABILITIES} value={d.ability} onChange={(ability) => set({ ability })} />}
          <div className={styles.saveRow}>
            <AmountStepper value={d.dc} onChange={(dc) => set({ dc })} label="Save DC" autoFocus={false} />
            <SegmentedControl ariaLabel="On a successful save" value={d.onSave} onChange={(onSave) => set({ onSave }, true)} options={ON_SAVE} />
          </div>
          <span className={panel.note}>DC, then what a success does to the damage. The effects below land only on a failure.</span>
        </div>
      )}

      {creatures.length > 0 && (d.mode === 'attack' || (d.mode === 'save' && (d.ability === 'dex' || d.source?.abilities?.includes('dex')))) && (
        <div className={panel.field}>
          <span className={panel.label}>{d.mode === 'attack' ? 'Each target' : 'Cover'}</span>
          <ul className={styles.targetRows}>
            {creatures.map((t) => (
              <li key={t.key} className={styles.targetRow}>
                <span className={styles.targetName}>{t.name}<span className={styles.muted}> · AC {(t.ac ?? 0) + (t.cover ?? 0)}</span></span>
                {d.mode === 'attack' && (
                  <SegmentedControl size="sm" ariaLabel={`${t.name}: hit or miss`} value={hitOf(d, t)} onChange={(v) => set({ hits: { ...d.hits, [t.key]: v } }, true)} options={HITS} />
                )}
                <SegmentedControl size="sm" ariaLabel={`${t.name}: cover`} value={String(t.cover ?? 0)} onChange={(v) => set({ cover: { ...d.cover, [t.key]: Number(v) } })} options={COVER} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.mode !== 'effect' && (
        <div className={panel.field}>
          <span className={panel.label}>{d.mode === 'attack' ? 'Damage on a hit' : 'Damage'}</span>
          {d.damage.map((line, i) => (
            <TypeLine
              key={i}
              line={line}
              index={i}
              onChange={(next) => set({ damage: d.damage.map((x, j) => (j === i ? next : x)) }, true)}
              onRemove={d.damage.length > 1 || d.source ? () => set({ damage: d.damage.filter((_, j) => j !== i) }, true) : null}
            />
          ))}
          <div className={panel.chips}><Chip add onClick={() => set({ damage: [...d.damage, { amount: '', type: '' }] }, true)}>Damage</Chip></div>
        </div>
      )}

      <div className={panel.field}>
        <span className={panel.label}>{EFFECT_WHEN[d.mode]}</span>
        <div className={panel.chips}>
          {d.effects.map((e, i) => (
            <Chip key={`${e.name}-${i}`} onRemove={() => set({ effects: d.effects.filter((_, j) => j !== i) }, true)}>{e.name}</Chip>
          ))}
          {suggestions.map((c) => (
            <Chip key={`s-${c}`} add onClick={() => set({ effects: [...d.effects, { kind: 'condition', name: c }] }, true)}>{c}</Chip>
          ))}
          <Chip add onClick={() => pick('condition')}>Condition</Chip>
          <Chip add onClick={() => pick('effect')}>Effect</Chip>
        </div>
        {d.source?.repeat && <span className={panel.note}>It repeats the save at the end of each of its turns; the effect says so on its card.</span>}
        {d.source?.stage && <span className={panel.note}>{`Fails again: ${d.source.stage}.`}</span>}
        {d.source?.concentration && (
          <Toggle checked={d.concentrate} onChange={(concentrate) => set({ concentrate }, true)} label={`${player.name} concentrates on it`} hint="The effects end with the concentration" size="sm" />
        )}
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
