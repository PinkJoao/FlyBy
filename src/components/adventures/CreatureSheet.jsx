// =============================================================================
// CreatureSheet: a ficha de play mode de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A M3 do docs/FUTURE-DM-AND-MULTIPLAYER.md, no desenho do docs/DM-DESIGN-PROPOSAL.md (§4.4):
//   o bloco do bestiário lido pelo núcleo da criatura (creatureStats) e mostrado como a ficha do
//   play mode do jogador:
//   - a identidade (nome, tamanho e tipo, ND com o XP, PB, fonte);
//   - os tiles PV (Hurt, Heal, Temp), CA, deslocamento e iniciativa (tocar rola);
//   - os seis atributos com Check e Save (a salvaguarda do bloco quando ele a dá);
//   - Proficiencies (salvaguardas, perícias, sentidos, idiomas, defesas);
//   - Conditions e Effects (os seletores do play mode);
//   - as ações lendárias em pips, quando o bloco as tem;
//   - as abas Actions (por custo, com Attack, Damage e Use; recarga e usos por dia), Features,
//     Spells, Lore e Log; a última rolagem fica à vista sob os tiles.
//
// FUNÇÕES
//   CreatureSheet({ raw, name }): a ficha. Por dentro: log (acrescenta ao registro), rollD20,
//     rollDamage, hurt, heal, setTemp, spendAction, rollRecharge, abilityTest, ActionRow.
//   signed(n), clean(name), defenseLine(stats), costOf(section): textos.
//
// DECISÕES E ARMADILHAS
//   - O estado (PV, condições, efeitos, recargas, usos, o registro) vive só enquanto a página está aberta:
//     o estado salvo e o log de verdade (o PlayHistory, com desfazer) chegam com a cena em Play (M4), que
//     guarda os combatentes no `scenePlay`. Aqui o mestre testa o monstro.
//   - As rolagens são as do motor do app (d20Test e rollFormula); o diálogo de rolagem, os dados 3D e os
//     efeitos que mudam a rolagem entram com a M4.
//   - Condições e efeitos são marcadores (o nome); o efeito mecânico deles numa criatura vem com a M4.
//   - "Use" numa ação com recarga a gasta; "Roll recharge" rola 1d6 e ela volta com o número do bloco.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import Pips from '../common/Pips';
import TabBar from '../common/TabBar';
import Tag from '../common/Tag';
import { ask } from '../common/dialog';
import SelectorPanel from '../../selector/SelectorPanel';
import conditionEntity from '../../selector/entities/condition';
import effectSourceEntity from '../../selector/entities/effectSource';
import { statBlockEntries, traitList } from '../../selector/entities/creature';
import { creatureStats } from '../../engine/creature';
import { creatureXp } from '../../engine/encounterXp';
import { d20Test, rollFormula } from '../../engine/dice';
import { useData } from '../../data/dataContext';
import styles from './CreatureSheet.module.css';

const ABILITIES = [
  ['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'],
  ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma'],
];
const TABS = ['Actions', 'Features', 'Spells', 'Lore', 'Log'];

/** "+3" ou "-1". */
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
/** O nome sem as marcas do 5etools ("Poison Breath {@recharge 5}" vira "Poison Breath"). */
const clean = (name) => String(name ?? '').replace(/\s*[{]@recharge[^}]*[}]/g, '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').trim();
/** As defesas numa linha. */
function defenseLine(stats) {
  const d = stats.defenses;
  return [
    d.resist.length && `Resistances: ${traitList(d.resist, 'resist')}`,
    d.immune.length && `Immunities: ${traitList(d.immune, 'immune')}`,
    d.vulnerable.length && `Vulnerabilities: ${traitList(d.vulnerable, 'vulnerable')}`,
    d.conditionImmune.length && `Condition immunities: ${traitList(d.conditionImmune, 'conditionImmune')}`,
  ].filter(Boolean);
}
/** A Tag do custo de cada seção. */
const costOf = (section) => ({ actions: ['Action', 'action'], bonus: ['Bonus Action', 'bonus'], reactions: ['Reaction', 'reaction'], legendary: ['Legendary', 'accent'] })[section];

/** Uma ação do bloco, com as rolagens. */
function ActionRow({ action, section, spent, used, onAttack, onDamage, onUse, onRecharge }) {
  const [label, tone] = costOf(section);
  const blocked = (action.recharge && spent) || (action.perDay && used >= action.perDay);
  return (
    <li className={styles.action}>
      <div className={styles.actionHead}>
        <span className={styles.actionName}>{clean(action.name)}</span>
        {action.recharge && <Tag>{action.recharge === 6 ? 'Recharge 6' : `Recharge ${action.recharge}-6`}</Tag>}
        {action.perDay && <Tag>{`${action.perDay - (used ?? 0)}/${action.perDay} per day`}</Tag>}
        <Tag tone={tone}>{label}</Tag>
      </div>
      {action.save && <span className={styles.muted}>DC {action.save.dc ?? '?'} {action.save.ability.toUpperCase()} save</span>}
      <div className={styles.actionText}><EntryContent entries={action.text} /></div>
      <div className={styles.actionButtons}>
        {action.attack && action.attack.bonus != null && (
          <Button size="sm" variant="primary" onClick={onAttack}>Attack {signed(action.attack.bonus)}</Button>
        )}
        {action.damage.map((d, i) => (
          <Button key={`${d.formula}-${i}`} size="sm" onClick={() => onDamage(d)}>
            {d.formula}{d.type ? ` ${d.type}` : ''}
          </Button>
        ))}
        {(action.recharge || action.perDay) && (
          <Button size="sm" disabled={blocked} onClick={onUse}>Use</Button>
        )}
        {action.recharge && spent && <Button size="sm" onClick={onRecharge}>Roll recharge</Button>}
      </div>
      {action.recharge && spent && <span className={styles.warn}>Spent. Roll to recharge at the start of its turn.</span>}
    </li>
  );
}

/**
 * A ficha de play mode de uma criatura.
 * @param {{ raw: object, name?: string }} props
 */
export default function CreatureSheet({ raw, name }) {
  const { db } = useData();
  const stats = useMemo(() => creatureStats(raw), [raw]);
  const max = stats.hp.value ?? 0;
  const [hp, setHp] = useState(max);
  const [temp, setTemp] = useState(0);
  const [conditions, setConditions] = useState([]);
  const [effects, setEffects] = useState([]);
  const [spent, setSpent] = useState({});
  const [used, setUsed] = useState({});
  const [legendary, setLegendary] = useState(stats.legendaryActions);
  const [entries, setEntries] = useState([]);
  const [tab, setTab] = useState('Actions');
  const [picker, setPicker] = useState(null);

  const title = name || stats.name;
  const xp = creatureXp(raw);
  const line = [
    [stats.size.join(' or '), stats.type ? String(stats.type).replace(/^./, (c) => c.toUpperCase()) : ''].filter(Boolean).join(' '),
    stats.cr != null && `CR ${stats.cr} (${xp.toLocaleString('en-US')} XP)`,
    stats.pb != null && `PB ${signed(stats.pb)}`,
    stats.source,
  ].filter(Boolean).join(' · ');

  const log = (entry) => setEntries((list) => [{ id: `${Date.now()}-${list.length}`, at: new Date(), ...entry }, ...list]);
  const rollD20 = (label, bonus) => {
    const r = d20Test({ parts: [{ label: 'Bonus', formula: bonus }] });
    log({ kind: 'd20', label, total: r.total, detail: `d20 ${r.natural} ${signed(bonus)}`, crit: r.isCritical, fumble: r.isFumble });
  };
  const rollDamage = (label, d) => {
    const r = rollFormula(d.formula);
    log({ kind: 'damage', label, total: r.total, detail: `${d.formula}${d.type ? ` ${d.type}` : ''}` });
  };
  const askAmount = async (titleText) => {
    const res = await ask({
      title: titleText,
      fields: [{ type: 'number', name: 'n', label: 'Amount', default: '' }],
      actions: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 'ok', tone: 'primary' }],
      dismissValue: null,
    });
    if (!res || res.action !== 'ok') return null;
    const n = Math.floor(Number(res.values.n));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const hurt = async () => {
    const n = await askAmount(`Hurt ${title}`);
    if (n == null) return;
    const fromTemp = Math.min(temp, n);
    setTemp(temp - fromTemp);
    const next = Math.max(0, hp - (n - fromTemp));
    setHp(next);
    log({ kind: 'hp', label: `${title} takes ${n} damage`, total: next, detail: `HP ${next}/${max}${next === 0 ? ', down' : ''}` });
  };
  const heal = async () => {
    const n = await askAmount(`Heal ${title}`);
    if (n == null) return;
    const next = Math.min(max, hp + n);
    setHp(next);
    log({ kind: 'hp', label: `${title} heals ${n}`, total: next, detail: `HP ${next}/${max}` });
  };
  const setTempHp = async () => {
    const n = await askAmount(`Temporary HP for ${title}`);
    if (n != null) setTemp(Math.max(temp, n));
  };
  const keyOf = (section, i) => `${section}:${i}`;
  const spendAction = (section, i, action) => {
    const key = keyOf(section, i);
    if (action.recharge) setSpent((s) => ({ ...s, [key]: true }));
    if (action.perDay) setUsed((u) => ({ ...u, [key]: (u[key] ?? 0) + 1 }));
    log({ kind: 'use', label: `${title} uses ${clean(action.name)}`, detail: action.save ? `DC ${action.save.dc ?? '?'} ${action.save.ability.toUpperCase()} save` : '' });
  };
  const rollRecharge = (section, i, action) => {
    const r = rollFormula('1d6');
    const back = r.total >= action.recharge;
    if (back) setSpent((s) => ({ ...s, [keyOf(section, i)]: false }));
    log({ kind: 'recharge', label: `${clean(action.name)} recharge`, total: r.total, detail: back ? 'Ready again' : `Needs ${action.recharge}-6: still spent` });
  };
  const abilityTest = (ab, label) => {
    const saveBonus = stats.saves?.[ab];
    const check = stats.mods[ab];
    const save = saveBonus != null ? Number(String(saveBonus).replace(/[^-\d]/g, '')) : check;
    ask({
      title: `${label}`,
      actions: [
        { label: 'Cancel', value: null },
        { label: `Check ${signed(check)}`, value: 'check' },
        { label: `Save ${signed(save)}`, value: 'save', tone: 'primary' },
      ],
      dismissValue: null,
    }).then((v) => {
      if (v === 'check') rollD20(`${title}: ${label} check`, check);
      if (v === 'save') rollD20(`${title}: ${label} save`, save);
    });
  };

  const sections = [['actions', 'Actions'], ['bonus', 'Bonus Actions'], ['reactions', 'Reactions'], ['legendary', 'Legendary Actions']]
    .filter(([k]) => stats[k]?.length);
  const latest = entries[0];
  const defenses = defenseLine(stats);
  const skills = Object.entries(stats.skills ?? {}).map(([k, v]) => `${k.replace(/^./, (c) => c.toUpperCase())} ${v}`).join(', ');
  const saves = Object.entries(stats.saves ?? {}).map(([k, v]) => `${k.toUpperCase()} ${v}`).join(', ');
  const spellEntries = stats.spellcasting.flatMap((sc) => [
    { type: 'entries', name: sc.name, entries: sc.headerEntries ?? [] },
    ...(sc.will?.length ? [`At will: ${sc.will.join(', ')}`] : []),
    ...Object.entries(sc.daily ?? {}).map(([k, list]) => `${k.replace('e', '')}/day each: ${list.join(', ')}`),
  ]);

  return (
    <div className={styles.sheet}>
      <div className={styles.identity}>
        <h1 className={`${styles.name} ornate-rule ornate-rule-center`}>{title}</h1>
        <span className={styles.muted}>{line}</span>
      </div>

      <div className={styles.tiles}>
        <div className={styles.tile}>
          <span className={styles.big}>{hp}<span className={styles.small}>/{max}</span>{temp > 0 && <span className={styles.temp}> +{temp}</span>}</span>
          <span className={styles.tileLabel}>Hit points</span>
          <div className={styles.tileButtons}>
            <Button size="sm" variant="danger" onClick={hurt}>Hurt</Button>
            <Button size="sm" onClick={heal}>Heal</Button>
            <Button size="sm" onClick={setTempHp}>Temp</Button>
          </div>
        </div>
        <div className={styles.tile}>
          <span className={styles.big}>{stats.ac.value ?? '?'}</span>
          <span className={styles.tileLabel}>Armor class</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.big}>{stats.speed.walk ?? 0} ft</span>
          <span className={styles.tileLabel}>Speed{Object.keys(stats.speed).filter((k) => k !== 'walk' && k !== 'canHover').map((k) => ` · ${k}`).join('')}</span>
        </div>
        <button type="button" className={`${styles.tile} ${styles.tileButton}`} onClick={() => rollD20(`${title}: initiative`, stats.initiative)}>
          <span className={styles.big}>{signed(stats.initiative)}</span>
          <span className={styles.tileLabel}>Initiative · tap to roll</span>
        </button>
      </div>

      {latest && (
        <div className={styles.latest} aria-live="polite">
          <span className={styles.latestLabel}>{latest.label}</span>
          {latest.total != null && <span className={styles.latestTotal}>{latest.total}</span>}
          <span className={styles.muted}>{latest.detail}{latest.crit ? ' · critical' : ''}{latest.fumble ? ' · natural 1' : ''}</span>
        </div>
      )}

      {stats.legendaryActions > 0 && (
        <div className={styles.legendary}>
          <span className={styles.tileLabel}>Legendary actions</span>
          <Pips left={legendary} max={stats.legendaryActions} />
          <Button size="sm" disabled={legendary === 0} onClick={() => setLegendary(legendary - 1)}>Spend</Button>
          <Button size="sm" onClick={() => setLegendary(stats.legendaryActions)}>Refill</Button>
        </div>
      )}

      <div className={styles.abilities}>
        {ABILITIES.map(([ab, label]) => (
          <button key={ab} type="button" className={styles.ability} onClick={() => abilityTest(ab, label)}>
            <span className={styles.tileLabel}>{label}</span>
            <span className={styles.big}>{stats.scores[ab]}</span>
            <span className={styles.mod}>{signed(stats.mods[ab])}</span>
          </button>
        ))}
      </div>

      <div className={styles.card}>
        <span className={styles.cardTitle}>Proficiencies</span>
        {saves && <span>Saves: {saves}</span>}
        {skills && <span>Skills: {skills}</span>}
        <span>Senses: {[...stats.senses, stats.passive != null && `Passive Perception ${stats.passive}`].filter(Boolean).join(', ') || 'None'}</span>
        <span>Languages: {stats.languages.length ? stats.languages.join(', ') : 'None'}</span>
        {defenses.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div className={styles.pair}>
        <div className={styles.card}>
          <span className={styles.cardTitle}>Conditions</span>
          <div className={styles.chips}>
            {conditions.map((c) => <Chip key={c} onRemove={() => setConditions(conditions.filter((x) => x !== c))}>{c}</Chip>)}
            <Chip add onClick={() => setPicker('condition')}>Condition</Chip>
          </div>
        </div>
        <div className={styles.card}>
          <span className={styles.cardTitle}>Effects</span>
          <div className={styles.chips}>
            {effects.map((e) => <Chip key={e} onRemove={() => setEffects(effects.filter((x) => x !== e))}>{e}</Chip>)}
            <Chip add onClick={() => setPicker('effect')}>Effect</Chip>
          </div>
        </div>
      </div>

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={setTab} ariaLabel="Creature sections" stick dock />

      <div className={styles.panel}>
        {tab === 'Actions' && (
          sections.length ? sections.map(([key, label]) => (
            <section key={key} className={styles.section}>
              <span className={styles.sectionTitle}>{label}</span>
              <ul className={styles.actions}>
                {stats[key].map((a, i) => (
                  <ActionRow
                    key={`${key}-${a.name}-${i}`}
                    action={a}
                    section={key}
                    spent={!!spent[keyOf(key, i)]}
                    used={used[keyOf(key, i)] ?? 0}
                    onAttack={() => rollD20(`${title}: ${clean(a.name)} attack`, a.attack.bonus)}
                    onDamage={(d) => rollDamage(`${title}: ${clean(a.name)} damage`, d)}
                    onUse={() => spendAction(key, i, a)}
                    onRecharge={() => rollRecharge(key, i, a)}
                  />
                ))}
              </ul>
            </section>
          )) : <p className={styles.muted}>This creature has no actions.</p>
        )}
        {tab === 'Features' && (
          stats.traits.length ? <EntryContent entries={stats.traits.map((t) => ({ type: 'entries', name: t.name, entries: t.entries }))} /> : <p className={styles.muted}>No traits.</p>
        )}
        {tab === 'Spells' && (
          spellEntries.length ? <EntryContent entries={spellEntries} /> : <p className={styles.muted}>This creature casts no spells.</p>
        )}
        {tab === 'Lore' && <EntryContent entries={statBlockEntries(raw)} />}
        {tab === 'Log' && (
          entries.length ? (
            <ul className={styles.log}>
              {entries.map((e) => (
                <li key={e.id} className={styles.logEntry}>
                  <span className={styles.latestLabel}>{e.label}</span>
                  {e.total != null && <span className={styles.latestTotal}>{e.total}</span>}
                  <span className={styles.muted}>{e.detail} · {e.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </li>
              ))}
            </ul>
          ) : <p className={styles.muted}>Rolls and uses show here while this page is open.</p>
        )}
      </div>

      {picker === 'condition' && (
        <SelectorPanel
          entity={conditionEntity}
          db={db}
          currentId={null}
          heading={`Add a condition to ${title}`}
          exclude={(c) => conditions.includes(c.name)}
          onSelect={(c) => {
            setPicker(null);
            setConditions([...conditions, c.name]);
            log({ kind: 'condition', label: `${title} is ${c.name}`, detail: 'Condition added' });
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'effect' && (
        <SelectorPanel
          entity={effectSourceEntity}
          db={db}
          currentId={null}
          heading={`What caused the effect on ${title}?`}
          onSelect={(s) => {
            setPicker(null);
            if (!effects.includes(s.name)) setEffects([...effects, s.name]);
            log({ kind: 'effect', label: `${title}: ${s.name}`, detail: 'Effect added' });
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}
