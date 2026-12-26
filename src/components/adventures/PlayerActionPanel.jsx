// =============================================================================
// PlayerActionPanel: uma ação do jogador, por etapas (o modo de combate do mestre, DDL-0394)
// =============================================================================
// O QUE FAZ
//   A janela que os botões Action, Bonus action, Free action e Reaction do cartão do jogador e do painel do jogador abrem
//   (EconomyButtons, DDL-0403): só o que afeta o combate, uma pergunta por vez. É o único jeito de montar o turno do
//   jogador: o compositor de uma tela só (PlayerComposer, DDL-0389) saiu no DDL-0403.
//   - "kind": o tipo (Attack, Cast a spell, Grapple, Shove, Feature, Custom). Cast e Feature fecham para o seletor da página
//     (spellSourceEntity, featureSourceEntity) e voltam na etapa seguinte; Grapple e Shove já são a fonte curada.
//   - "how": o nome e o jeito, para Custom e para uma feature sem registro (o jogador rola o ataque, os alvos fazem uma
//     salvaguarda, dano sem rolagem, só um efeito).
//   - "targets": os alvos em linhas grandes, com a CA e o PV à vista (o jogador diz o total do d20 e o mestre segue ou fecha).
//   - "details": o círculo da magia, as linhas de dano (com o dado da fonte e os danos extras, um Elemental Affinity), as
//     condições e os efeitos, a concentração.
//   - "saves": os alvos da salvaguarda, o atributo, a CD, metade ou nada, e o app rola a de cada um.
//   A última etapa mostra "What happens" (a prévia do evento) e aplica.
//
// FUNÇÕES
//   PlayerActionPanel(props): a janela. `player`, `economy`, `actions` (useSceneActions), `draft` (o rascunho que volta
//     do seletor). Por dentro: set, go, pick (fecha para o seletor), choose (o tipo), rollSaves, apply.
//   Row(props): uma linha grande tocável (o `.pick` do ActionPanel do play mode), marcável com `on`.
//   TypeLine(props): uma linha de dano (o total, o tipo numa lista suspensa e o dado). cap(s): a inicial maiúscula.
//
// DECISÕES E ARMADILHAS
//   - O ataque e o que o jogador rola PRESUMEM acerto (o pedido do dono): o app do jogador já registra a rolagem; quem errou
//     não precisa de nada aqui, o mestre só fecha. Por isso a etapa dos alvos vem primeiro e mostra a CA grande.
//   - A CA só na etapa dos alvos (o que o jogador rola); na da salvaguarda a linha mostra o total rolado e se salvou
//     (a prévia fica embaixo da lista e no celular sai da tela).
//   - Na salvaguarda os alvos vêm por último (o dono: Fireball, o círculo, o dano extra, depois quem rola e metade ou nada).
//   - O seletor não abre dentro de um diálogo (DDL-0380): a janela fecha com { pick, scope, heading, draft } e o
//     logPlayerAction reabre com o rascunho; a etapa e o caminho (`trail`) moram no rascunho.
//   - Grapple e Shove só como Action e Bonus action (o Shove do Shield Master); a reação e a ação livre não os oferecem.
//   - O gasto do turno não é guardado do jogador (DDL-0364): ele só vai no card (`economy`).
//   - O tipo de dano é uma lista suspensa (ChoiceMenuButton, DDL-0395, pedido do dono: as 13 pílulas tomavam a janela),
//     com "No type" primeiro (o dano sem tipo vale, DDL-0220) e os 13 tipos, ou só os que a fonte deixa escolher.
//   - Sem alvo nada se grava: o que o jogador faz a si mesmo fica no app dele (DDL-0364).
// -----------------------------------------------------------------------------

import { abilityName } from '../../engine/abilityNames';
import { useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import ChoiceChips from '../common/ChoiceChips';
import ChoiceMenuButton from '../common/ChoiceMenuButton';
import Icon from '../common/Icon';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import Toggle from '../common/Toggle';
import { useDialogClose } from '../common/dialogContext';
import AmountStepper from '../play/AmountStepper';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { actionDraft, goBack, goTo, logOf, nextOf, stepsOf, withLevel, withPicked } from './composerDraft';
import sourceEntity from '../../selector/entities/source';
import { useData } from '../../data/dataContext';
import rows from '../play/ActionPanel.module.css';
import panel from '../play/PlayPanels.module.css';
import scene from './ScenePlay.module.css';
import styles from './PlayerActionPanel.module.css';

const KINDS = [
  { id: 'attack', name: 'Attack', detail: 'A weapon, an unarmed strike or another attack roll the player made' },
  { id: 'cast', name: 'Cast a spell', detail: 'Pick the spell: the app fills the save, the damage dice and the effects' },
  { id: 'grapple', name: 'Grapple', detail: 'The target makes a Strength or Dexterity save or is Grappled', only: ['action', 'bonus'] },
  { id: 'shove', name: 'Shove', detail: 'The target makes a Strength or Dexterity save or is pushed or knocked Prone', only: ['action', 'bonus'] },
  { id: 'feature', name: 'Feature', detail: 'A class or subclass feature, a species trait, a feat' },
  { id: 'custom', name: 'Custom', detail: 'Anything else: name it and say how it works' },
];
const HOW = [
  { id: 'attack', name: 'The player rolls to hit', detail: 'You check the d20 against the AC of the target' },
  { id: 'save', name: 'The targets make a saving throw', detail: 'The app rolls the save of each target' },
  { id: 'damage', name: 'Damage with no roll to hit', detail: 'Like Magic Missile' },
  { id: 'heal', name: 'Healing', detail: 'The targets regain hit points' },
  { id: 'effect', name: 'Only an effect or a condition', detail: 'No damage' },
];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => ({ value: a, label: abilityName(a) }));
const ON_SAVE = [['half', 'Half'], ['none', 'None']];
const EFFECT_WHEN = { heal: 'On the targets', attack: 'On the hit', save: 'On a failed save', damage: 'On the targets', effect: 'On the targets' };
const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
const HEADING = { kind: 'What did they do?', how: 'How does it work?', targets: 'Who is the target?', saves: 'Who makes the save?' };

/** Uma linha de dano: o total, o tipo e o dado. */
function TypeLine({ line, index, onChange, onRemove }) {
  return (
    <div className={scene.damageLine}>
      <div className={scene.damageTop}>
        <AmountStepper value={line.amount} onChange={(amount) => onChange({ ...line, amount })} jumps={[5, 10]} label={`Damage ${index + 1}`} autoFocus={false} />
        {line.dice && <span className={panel.note}>{line.dice}</span>}
        {onRemove && (
          <Button icon size="sm" onClick={onRemove} aria-label="Remove this damage" title="Remove this damage"><Icon name="close" /></Button>
        )}
      </div>
      <ChoiceMenuButton
        icon="hurt"
        label="Damage type"
        className={scene.typeMenu}
        options={[{ value: '', label: 'No type' }, ...(line.typeOptions ?? DAMAGE_TYPES).map((t) => ({ value: t, label: cap(t) }))]}
        value={line.type ?? ''}
        onChange={(type) => onChange({ ...line, type })}
      />
    </div>
  );
}

/** Uma linha grande tocável. */
function Row({ name, detail, value, on = null, onPick }) {
  const cls = [rows.pick, on ? styles.on : null].filter(Boolean).join(' ');
  return (
    <li>
      <button type="button" className={cls} onClick={onPick} aria-pressed={on == null ? undefined : on}>
        <span className={rows.pickMain}>
          <span className={rows.pickName}>{name}</span>
          {detail && <span className={rows.pickDetail}>{detail}</span>}
        </span>
        {value != null && <span className={styles.value}>{value}</span>}
      </button>
    </li>
  );
}

/**
 * Uma ação do jogador, por etapas.
 * @param {{ player: object, economy: string, actions: object, draft?: object|null }} props
 */
export default function PlayerActionPanel({ player, economy, actions, draft = null }) {
  const close = useDialogClose();
  const { db } = useData();
  const targets = actions.playerTargets(player);
  const [d, setD] = useState(() => draft ?? actionDraft(economy, actions.lastDc(player) ?? 15));
  const [busy, setBusy] = useState(false);
  const set = (fields, keepSaves = false) => setD((cur) => ({ ...cur, ...fields, ...(keepSaves ? {} : { outcomes: null }) }));
  const go = (step) => setD((cur) => goTo(cur, step));

  const log = logOf(d, targets);
  const creatures = log.targets.filter((t) => t.member);
  const next = nextOf(d);
  const flowStep = stepsOf(d).includes(d.step);
  const last = flowStep && !next;
  const needsSaves = d.mode === 'save' && creatures.length > 0 && !d.outcomes;
  const preview = last && creatures.length && !needsSaves ? actions.previewPlayer(player, log) : [];
  const toggle = (key) => set({ chosen: d.chosen.includes(key) ? d.chosen.filter((k) => k !== key) : [...d.chosen, key] });
  const suggestions = (d.source?.choices ?? []).filter((c) => !d.effects.some((e) => e.name === c));

  /** Fecha para o seletor da página; a janela volta com o rascunho. */
  const pick = (kind, extra = {}) => close({ pick: kind, draft: d, ...extra });
  const choose = (kind) => {
    const at = { ...d, kind };
    if (kind === 'cast') return close({ pick: 'source', scope: 'spell', heading: `Which spell did ${player.name} cast?`, draft: at });
    if (kind === 'feature') return close({ pick: 'source', scope: 'feature', heading: `Which feature did ${player.name} use?`, draft: at });
    if (kind === 'grapple' || kind === 'shove') {
      const entry = sourceEntity.list(db).find((e) => e.id === `source:${kind}`);
      if (entry) return setD(withPicked(at, entry, actions.prepOf(entry, null, player)));
    }
    if (kind === 'attack') return setD(goTo({ ...at, mode: 'attack', what: '' }, 'targets'));
    return setD(goTo({ ...at, what: '' }, 'how'));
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
  const apply = () => close({ log: { ...log, what: log.what || (d.kind === 'attack' ? 'Attack' : '') } });

  /** A CA na etapa dos alvos; na da salvaguarda, o resultado rolado. */
  const valueOf = (t) => {
    if (!t.member) return null;
    if (d.step === 'targets') return `AC ${t.ac ?? '-'}`;
    const o = d.outcomes?.[t.member];
    return o ? `${o.total} ${o.saved ? 'saved' : 'failed'}` : null;
  };
  const targetRows = (
    <ul className={rows.list}>
      {targets.map((t) => (
        <Row
          key={t.key}
          name={t.name}
          detail={t.member ? `${t.hp} HP` : 'Player'}
          value={valueOf(t)}
          on={d.chosen.includes(t.key)}
          onPick={() => toggle(t.key)}
        />
      ))}
    </ul>
  );

  let primary = null;
  if (d.step === 'targets' && next) primary = <Button variant="primary" onClick={() => go(next)} disabled={!d.chosen.length}>Next</Button>;
  else if (d.step === 'details' && next) primary = <Button variant="primary" onClick={() => go(next)}>Next</Button>;
  else if (last && needsSaves) primary = <Button variant="primary" onClick={rollSaves} disabled={busy}>{`Roll ${creatures.length === 1 ? 'the save' : `${creatures.length} saves`}`}</Button>;
  else if (last) {
    const effects = log.damage.length > 0 || log.effects.length > 0;
    primary = (
      <Button variant="primary" onClick={apply} disabled={busy || (!creatures.length && !log.targets.length)}>
        {effects ? `Apply to ${log.targets.length}` : 'Add to history'}
      </Button>
    );
  }

  return (
    <div className={panel.form}>
      {d.step !== 'details' && <h3 className={rows.heading}>{HEADING[d.step]}</h3>}

      {d.step === 'kind' && (
        <ul className={rows.list}>
          {KINDS.filter((k) => !k.only || k.only.includes(economy)).map((k) => <Row key={k.id} name={k.name} detail={k.detail} onPick={() => choose(k.id)} />)}
        </ul>
      )}

      {d.step === 'how' && (
        <>
          <input className={panel.input} value={d.what} placeholder="Name: Breath Weapon, Sneak Attack..." aria-label="What they used" onChange={(e) => set({ what: e.target.value }, true)} />
          <ul className={rows.list}>
            {HOW.map((h) => <Row key={h.id} name={h.name} detail={h.detail} onPick={() => setD((cur) => goTo({ ...cur, mode: h.id }, stepsOf({ mode: h.id })[0]))} />)}
          </ul>
        </>
      )}

      {d.step === 'targets' && (
        <>
          {d.what && <p className={styles.what}>{d.what}</p>}
          {d.mode === 'attack' && <p className={panel.note}>Ask for their d20 total: it hits when the total is equal to the AC or higher. A miss? Just close this window.</p>}
          {targetRows}
        </>
      )}

      {d.step === 'details' && (
        <>
          <h3 className={rows.heading}>{d.what || (d.kind === 'attack' ? 'Attack' : 'Details')}</h3>
          {d.source?.levels && (
            <div className={panel.field}>
              <span className={panel.label}>Cast at level</span>
              <ChoiceChips
                clearable={false}
                ariaLabel="Spell level"
                options={Array.from({ length: 10 - d.source.levels.min }, (_, i) => ({ value: String(d.source.levels.min + i), label: String(d.source.levels.min + i) }))}
                value={String(d.level ?? d.source.levels.min)}
                onChange={changeLevel}
              />
            </div>
          )}
          {d.source?.note && <span className={panel.note}>{d.source.note}</span>}
          {d.mode === 'heal' && (
            <div className={panel.field}>
              <span className={panel.label}>Hit points healed</span>
              <AmountStepper value={d.damage[0]?.amount ?? ''} onChange={(amount) => set({ damage: [{ ...d.damage[0], amount, type: '' }] }, true)} jumps={[5, 10]} label="Hit points healed" autoFocus={false} />
              {d.damage[0]?.dice && <span className={panel.note}>{d.damage[0].dice}</span>}
            </div>
          )}
          {d.mode !== 'effect' && d.mode !== 'heal' && (
            <div className={panel.field}>
              {d.damage.length > 0 && <span className={panel.label}>{d.mode === 'attack' ? 'Damage on the hit' : 'Damage'}</span>}
              {d.damage.map((line, i) => (
                <TypeLine
                  key={i}
                  line={line}
                  index={i}
                  onChange={(nextLine) => set({ damage: d.damage.map((x, j) => (j === i ? nextLine : x)) }, true)}
                  onRemove={d.damage.length > 1 || d.source ? () => set({ damage: d.damage.filter((_, j) => j !== i) }, true) : null}
                />
              ))}
              <div className={panel.chips}><Chip add onClick={() => set({ damage: [...d.damage, { amount: '', type: '' }] }, true)}>{d.damage.length ? 'Extra damage' : 'Damage'}</Chip></div>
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
        </>
      )}

      {d.step === 'saves' && (
        <>
          {targetRows}
          <div className={panel.field}>
            <span className={panel.label}>Saving throw</span>
            {d.source?.abilities
              ? <span className={panel.note}>{`The target chooses: ${d.source.abilities.map(abilityName).join(' or ')}. The app rolls the better one of each creature.`}</span>
              : <ChoiceChips clearable={false} ariaLabel="Save ability" options={ABILITIES} value={d.ability} onChange={(ability) => set({ ability })} />}
            <div className={scene.saveRow}>
              <AmountStepper value={d.dc} onChange={(dc) => set({ dc })} label="Save DC" autoFocus={false} />
              {d.damage.some((l) => Number(l.amount) > 0) && (
                <SegmentedControl ariaLabel="On a successful save" value={d.onSave} onChange={(onSave) => set({ onSave }, true)} options={ON_SAVE} />
              )}
            </div>
            <span className={panel.note}>{d.damage.some((l) => Number(l.amount) > 0) ? 'The DC, then what a success does to the damage. ' : 'The DC. '}The effects land only on a failure.</span>
          </div>
        </>
      )}

      {preview.length > 0 && (
        <div className={scene.preview} aria-live="polite">
          <span className={panel.label}>What happens</span>
          {preview.map((l) => <p key={l} className={scene.previewLine}>{l}</p>)}
        </div>
      )}

      {(d.trail.length > 0 || primary) && (
        <PanelFoot>
          {d.trail.length > 0 && <Button onClick={() => setD(goBack)}>Back</Button>}
          {primary}
        </PanelFoot>
      )}
    </div>
  );
}
