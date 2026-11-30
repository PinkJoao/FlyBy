// =============================================================================
// CreatureSheet: a ficha de play mode de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A ficha da criatura (DM-DESIGN-PROPOSAL §4.4), o bloco lido pelo núcleo da criatura
//   (creatureStats) e mostrado como a ficha do play mode do jogador:
//   - a identidade (nome, tamanho e tipo, ND com o XP, PB, fonte) e, num grupo, os membros em chips
//     (o escolhido recebe o PV, as condições, os efeitos e os gastos);
//   - os tiles PV (Hurt e Heal, os painéis do jogador), CA, deslocamento e iniciativa (tocar rola);
//   - o último card do log logo abaixo, com os botões dele ("Roll damage", "Apply to");
//   - as ações lendárias em pips; os seis atributos com Check e Save;
//   - Proficiencies; Conditions e Effects (os seletores do play mode);
//   - as abas Actions (por custo, com Attack, o dano e Use; recarga e usos por dia), Features,
//     Spells, Lore e Log.
//   Desde a M4 a ficha é CONTROLADA: o estado vem do documento de jogo (engine/sceneState) e cada
//   toque grava um evento (`play.record`), com desfazer no log.
//
// FUNÇÕES
//   CreatureSheet({ group, play, actions, history, top }): a ficha. Por dentro: target, roll,
//     hurt, heal, mark, abilityTest.
//   ActionRow(props): uma ação do bloco, com as rolagens.
//   signed(n), clean(name), defenseLine(stats), costOf(section): textos.
//
// DECISÕES E ARMADILHAS
//   - Fora de uma cena (as abas NPCs e Monsters da aventura) o documento vive só na memória: o mestre
//     testa o monstro; dentro da cena ele fica salvo com ela (useScenePlay).
//   - As condições mudam a rolagem pelas CONDITIONS do play mode (conditionRoll): Poisoned dá
//     desvantagem no ataque e no teste, Paralyzed falha a salvaguarda de FOR e DES; o card diz quais.
//   - O ataque grava a chave "membro|seção:i" (`attackKey`): o "Roll damage" do card rola o dano da
//     mesma ação, e o "Apply to" do dano tira os PV dos alvos (useSceneActions).
//   - "Use" numa ação com recarga a gasta; no começo do turno do grupo a recarga rola sozinha
//     (nextTurnEvent), e "Roll recharge" fica para rolar fora do combate.
//   - O PV de um membro não passa do máximo nem fica abaixo de 0: o evento já sai preso (hurtEvent).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import Pips from '../common/Pips';
import TabBar from '../common/TabBar';
import Tag from '../common/Tag';
import { ask } from '../common/dialog';
import PlayHistory from '../play/PlayHistory';
import { askHeal, askHurt } from '../play/playDialogs';
import SelectorPanel from '../../selector/SelectorPanel';
import conditionEntity from '../../selector/entities/condition';
import effectSourceEntity from '../../selector/entities/effectSource';
import { statBlockEntries, traitList } from '../../selector/entities/creature';
import { creatureXp } from '../../engine/encounterXp';
import {
  healEvent, hurtEvent, legendaryEvent, markEvent, memberView, rechargeEvent, testEvent, spendEvent,
} from '../../engine/sceneState';
import { useData } from '../../data/dataContext';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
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
        {action.recharge && <Tag tone={spent ? 'danger' : 'neutral'}>{spent ? 'Spent' : action.recharge === 6 ? 'Recharge 6' : `Recharge ${action.recharge}-6`}</Tag>}
        {action.perDay && <Tag>{`${action.perDay - (used ?? 0)}/${action.perDay} per day`}</Tag>}
        <Tag tone={tone}>{label}</Tag>
      </div>
      {action.save && <span className={styles.muted}>DC {action.save.dc ?? '?'} {action.save.ability.toUpperCase()} save</span>}
      <div className={styles.actionText}><EntryContent entries={action.text} /></div>
      <div className={styles.actionButtons}>
        {action.attack && action.attack.bonus != null && (
          <Button size="sm" variant="primary" onClick={onAttack}>Attack {signed(action.attack.bonus)}</Button>
        )}
        {action.damage.length > 0 && (
          <Button size="sm" onClick={onDamage}>
            {action.damage.map((d) => `${d.formula}${d.type ? ` ${d.type}` : ''}`).join(' + ')}
          </Button>
        )}
        {(action.recharge || action.perDay) && (
          <Button size="sm" disabled={blocked} onClick={onUse}>Use</Button>
        )}
        {action.recharge && spent && <Button size="sm" onClick={onRecharge}>Roll recharge</Button>}
      </div>
    </li>
  );
}

/**
 * A ficha de play mode de uma criatura (ou de um grupo delas).
 * @param {{ group: object, play: object, actions: object, history: any, top?: any }} props
 */
export default function CreatureSheet({ group, play, actions, history, top = null }) {
  const { db } = useData();
  const { stats, raw } = group;
  const [memberIdx, setMemberIdx] = useState(0);
  const [tab, setTab] = useState('Actions');
  const [picker, setPicker] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => maybeStartTutorial('creature-play'), 400);
    return () => clearTimeout(t);
  }, []);
  const member = group.members[Math.min(memberIdx, group.members.length - 1)];
  const state = play.state;
  const v = memberView(state, member, group.max);
  const many = group.members.length > 1;
  const who = many ? `${group.name} ${memberIdx + 1}` : group.name;

  const xp = creatureXp(raw);
  const line = [
    [stats.size.join(' or '), stats.type ? String(stats.type).replace(/^./, (c) => c.toUpperCase()) : ''].filter(Boolean).join(' '),
    stats.cr != null && `CR ${stats.cr} (${xp.toLocaleString('en-US')} XP)`,
    stats.pb != null && `PB ${signed(stats.pb)}`,
    stats.source,
  ].filter(Boolean).join(' · ');

  const target = () => ({ member, name: who, max: group.max, defenses: group.defenses });
  const roll = (kind, label, bonus, extra = {}) => play.record(testEvent({ label: `${who}: ${label}`, bonus, kind, conditions: v.conditions, ...extra }));
  const hurt = async () => {
    const res = await askHurt({ title: `Hurt ${who}`, vitals: v, defenses: group.defenses });
    if (res) play.record(hurtEvent({ state, targets: [target()], amount: res.amount, type: res.type, save: res.save, affectMax: res.affectMax }));
  };
  const heal = async () => {
    const res = await askHeal({ title: `Heal ${who}`, vitals: v, maxNote: 'Raises the maximum for this scene.' });
    if (res) play.record(healEvent({ state, member, name: who, max: group.max, kind: res.kind, amount: res.amount, replace: res.replace }));
  };
  const mark = (what, name, on) => play.record(markEvent({ member, name: who, what, mark: name, on }));
  const abilityTest = async (ab, label) => {
    const saveBonus = stats.saves?.[ab];
    const check = stats.mods[ab];
    const save = saveBonus != null ? Number(String(saveBonus).replace(/[^-\d]/g, '')) : check;
    const picked = await ask({
      title: `${who}: ${label}`,
      actions: [
        { label: 'Cancel', value: null },
        { label: `Check ${signed(check)}`, value: 'check' },
        { label: `Save ${signed(save)}`, value: 'save', tone: 'primary' },
      ],
      dismissValue: null,
    });
    if (picked === 'check') roll('check', `${label} check`, check, { ability: ab });
    if (picked === 'save') roll('save', `${label} save`, save, { ability: ab });
  };

  const sections = [['actions', 'Actions'], ['bonus', 'Bonus Actions'], ['reactions', 'Reactions'], ['legendary', 'Legendary Actions']]
    .filter(([k]) => stats[k]?.length);
  const doc = play.doc;
  const latest = doc && doc.cursor > 0 ? { ...doc, events: [doc.events[doc.cursor - 1]], cursor: 1 } : null;
  const defenses = defenseLine(stats);
  const skills = Object.entries(stats.skills ?? {}).map(([k, val]) => `${k.replace(/^./, (c) => c.toUpperCase())} ${val}`).join(', ');
  const saves = Object.entries(stats.saves ?? {}).map(([k, val]) => `${k.toUpperCase()} ${val}`).join(', ');
  const spellEntries = stats.spellcasting.flatMap((sc) => [
    { type: 'entries', name: sc.name, entries: sc.headerEntries ?? [] },
    ...(sc.will?.length ? [`At will: ${sc.will.join(', ')}`] : []),
    ...Object.entries(sc.daily ?? {}).map(([k, list]) => `${k.replace('e', '')}/day each: ${list.join(', ')}`),
  ]);
  const legendaryLeft = Math.max(0, stats.legendaryActions - (v.spent.legendary ?? 0));
  const initiative = state.combat.on ? state.initiative[group.id] : null;

  return (
    <div className={styles.sheet}>
      {top}
      <div className={styles.identity}>
        <h1 className={`${styles.name} ornate-rule ornate-rule-center`}>{group.name}</h1>
        <span className={styles.muted}>{line}</span>
        {many && (
          <div className={styles.chips} role="group" aria-label="Members">
            {group.members.map((m, i) => {
              const mv = memberView(state, m, group.max);
              return (
                <Chip key={m} active={i === memberIdx} struck={mv.down} onClick={() => setMemberIdx(i)}>
                  {i + 1} · {mv.down ? 'down' : `${mv.current}/${mv.max}`}
                </Chip>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.tiles} data-tour={TUT.CREATURE_TILES}>
        <div className={styles.tile}>
          <span className={styles.big}>{v.current}<span className={styles.small}>/{v.max}</span>{v.temp > 0 && <span className={styles.temp}> +{v.temp}</span>}</span>
          <span className={styles.tileLabel}>Hit points{v.down ? ' · down' : ''}</span>
          <div className={styles.tileButtons}>
            <Button size="sm" variant="danger" onClick={hurt}>Hurt</Button>
            <Button size="sm" onClick={heal}>Heal</Button>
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
        <button type="button" className={`${styles.tile} ${styles.tileButton}`} onClick={() => roll('initiative', 'initiative', stats.initiative)}>
          <span className={styles.big}>{initiative ?? signed(stats.initiative)}</span>
          <span className={styles.tileLabel}>{initiative != null ? `Initiative · ${signed(stats.initiative)}` : 'Initiative · tap to roll'}</span>
        </button>
      </div>

      {latest && (
        <div aria-live="polite">
          <PlayHistory doc={latest} onDamage={actions.onDamage} live={{ actionsOf: actions.actionsOf }} days={false} />
        </div>
      )}

      {stats.legendaryActions > 0 && (
        <div className={styles.legendary}>
          <span className={styles.tileLabel}>Legendary actions</span>
          <Pips left={legendaryLeft} max={stats.legendaryActions} />
          <Button size="sm" disabled={legendaryLeft === 0} onClick={() => play.record(legendaryEvent({ member, name: who, mode: 'spend' }))}>Spend</Button>
          <Button size="sm" disabled={legendaryLeft === stats.legendaryActions} onClick={() => play.record(legendaryEvent({ member, name: who, mode: 'refill' }))}>Refill</Button>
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
          <span className={styles.cardTitle}>Conditions{many ? ` · ${who}` : ''}</span>
          <div className={styles.chips}>
            {v.conditions.map((c) => <Chip key={c} onRemove={() => mark('condition', c, false)}>{c}</Chip>)}
            <Chip add onClick={() => setPicker('condition')}>Condition</Chip>
          </div>
        </div>
        <div className={styles.card}>
          <span className={styles.cardTitle}>Effects{many ? ` · ${who}` : ''}</span>
          <div className={styles.chips}>
            {v.effects.map((e) => <Chip key={e} onRemove={() => mark('effect', e, false)}>{e}</Chip>)}
            <Chip add onClick={() => setPicker('effect')}>Effect</Chip>
          </div>
        </div>
      </div>

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={setTab} ariaLabel="Creature sections" stick dock />

      <div className={styles.panel} data-tour={TUT.CREATURE_ACTIONS}>
        {tab === 'Actions' && (
          sections.length ? sections.map(([key, label]) => (
            <section key={key} className={styles.section}>
              <span className={styles.sectionTitle}>{label}</span>
              <ul className={styles.actions}>
                {stats[key].map((a, i) => {
                  const attackKey = `${member}|${key}:${i}`;
                  const named = { ...a, name: clean(a.name) };
                  return (
                    <ActionRow
                      key={`${key}-${a.name}-${i}`}
                      action={a}
                      section={key}
                      spent={!!v.spent[`recharge:${key}:${i}`]}
                      used={v.spent[`day:${key}:${i}`] ?? 0}
                      onAttack={() => roll('attack', named.name, a.attack.bonus, { payload: { attackKey, name: named.name } })}
                      onDamage={() => actions.onDamage(attackKey)}
                      onUse={() => play.record(spendEvent({ member, name: who, action: named, section: key, index: i }))}
                      onRecharge={() => play.record(rechargeEvent({ member, name: who, action: named, key: `recharge:${key}:${i}` }))}
                    />
                  );
                })}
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
        {tab === 'Lore' && <EntryContent entries={statBlockEntries(raw, { vitals: true })} />}
        {tab === 'Log' && history}
      </div>

      {picker === 'condition' && (
        <SelectorPanel
          entity={conditionEntity}
          db={db}
          currentId={null}
          heading={`Add a condition to ${who}`}
          exclude={(c) => v.conditions.includes(c.name)}
          onSelect={(c) => {
            setPicker(null);
            mark('condition', c.name, true);
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'effect' && (
        <SelectorPanel
          entity={effectSourceEntity}
          db={db}
          currentId={null}
          heading={`What caused the effect on ${who}?`}
          onSelect={(s) => {
            setPicker(null);
            if (!v.effects.includes(s.name)) mark('effect', s.name, true);
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}
