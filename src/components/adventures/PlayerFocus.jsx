// =============================================================================
// PlayerFocus: a ficha de um jogador no centro do combate do mestre
// =============================================================================
// O QUE FAZ
//   O que o mestre vê de um jogador que está em foco, com os mesmos cartões das outras fichas: os PV (que abrem a janela deles), a CA, a
//   Perception passiva e a iniciativa; as salvaguardas, em que tocar pede aquela; as outras passivas; as condições; o que mandar a ele; e a
//   última coisa que fez. Um jogador sem ligação tem o que a mesa disser: a iniciativa, as marcas do mestre e os mesmos botões.
//
// FUNÇÕES
//   PlayerFocus(props): `unit` (o lugar dele na ordem), `state`, `play`, `actions` (useSceneActions), `used` (os gastos da vez), `last` (o último
//     evento dele), `aside` (o que vai à direita do nome) e `fold` ({ slot, head }), o topo que se recolhe.
//   signed(n): "+3".
//
// DECISÕES E ARMADILHAS
//   - O retrato é um token redondo, como o do monstro: a ficha inteira, com o retrato grande, é a do aparelho dele.
//   - Os números são os últimos que chegaram: com a ligação caída, a linha de cima diz há quanto tempo.
//   - Uma marca que a ficha dele já diz (a condição, a concentração) não se repete.
// -----------------------------------------------------------------------------

import { createPortal } from 'react-dom';
import { abilityName } from '../../engine/abilityNames';
import { conditionId } from '../../engine/playEffects';
import { concentrationEvent, memberOf } from '../../engine/sceneState';
import { paperMarks } from '../../engine/paper';
import { vitalsView } from '../../engine/session';
import useSessionStore, { useSeats } from '../../store/sessionStore';
import { showImageViewer } from '../../store/imageViewerStore';
import { FIGHT_FACE } from '../combat/fightFace';
import SpendPod from '../combat/SpendPod';
import { spendSlots } from '../combat/orderRows';
import Chip from '../common/Chip';
import FoldedSheet from '../common/FoldedSheet';
import { StatCard, StatGrid } from '../common/StatCard';
import Tag from '../common/Tag';
import Token from '../common/Token';
import { AcCard, HpCard } from '../play/PlayTiles';
import SeatLine from '../session/SeatLine';
import { SendButtons } from '../session/SendPanels';
import CombatSection from './CombatSection';
import { FactLine, SkillRow } from './CreatureParts';
import styles from './PlayerFocus.module.css';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const HUE = 210;

const signed = (n) => (n >= 0 ? `+${n}` : String(n));

/**
 * A ficha do jogador em foco.
 * @param {{ unit: object, state: object, play: object, actions: object, used?: object|null, last?: object|null, aside?: any, fold?: { slot: Element|null, head: Function }|null }} props
 */
export default function PlayerFocus({ unit, state, play, actions, used = null, last = null, aside = null, fold = null }) {
  const conc = memberOf(state, unit.id).concentration;
  const seat = useSeats()[unit.characterId];
  const hosting = useSessionStore((s) => !!s.host);
  const vitals = seat?.vitals ?? null;
  const hp = vitals ? vitalsView(vitals) : null;
  const theirs = vitals?.conditions ?? [];
  const mine = paperMarks(state, unit).filter((m) => !theirs.includes(m.name));
  const theirConc = vitals?.concentration === conc?.name ? null : vitals?.concentration;
  const passive = vitals?.passives ?? {};
  const saves = vitals?.saves ? ABILITIES.map((code) => ({ code, label: abilityName(code), bonus: vitals.saves[code] })) : [];
  const openHp = (options) => actions.openHp(unit, null, options);
  const status = [
    ...(conc || theirConc ? [{ id: 'concentration', label: `concentration on ${conc?.name ?? theirConc}` }] : []),
    ...[...theirs, ...mine.map((m) => m.name)].map((name) => ({ id: conditionId(name.replace(/ \d+$/, '')) ?? name, label: name })),
  ];
  return (
    <div className={styles.player}>
      {fold?.slot && createPortal(
        <FoldedSheet src={unit.art?.src} icon={unit.art?.icon ?? 'portrait'} hue={HUE} seed={unit.name} name={unit.name} sub="Player" hp={hp} live onHp={openHp} ac={vitals?.ac ?? null} acEmpty="From their sheet." status={status} turn={state.combat.turn === unit.id} />,
        fold.slot,
      )}
      <div ref={fold?.head} className={styles.head} data-fold-from="">
        <Token art={unit.art} size={FIGHT_FACE} side="ally" onClick={unit.art?.src ? () => showImageViewer([{ src: unit.art.src, alt: unit.name }]) : null} label={`View ${unit.name}`} />
        <div className={styles.who}>
          <h2 className={styles.name}>{unit.name}</h2>
          <span className={styles.line}><Tag>Player</Tag>{(seat || hosting) && <SeatLine seat={seat} bare />}</span>
        </div>
        {aside && <span className={styles.aside}>{aside}</span>}
      </div>
      <SpendPod slots={[...spendSlots(used), { slot: 'free' }]} round={state.combat.round} onPick={(e) => actions.logPlayerAction(unit, e)} />

      <StatGrid>
        {hp && <HpCard hp={hp} note={hp.down ? 'Down' : null} onTap={() => openHp()} />}
        {vitals?.ac != null && <AcCard ac={vitals.ac} baseAc={vitals.ac} rows={[]} empty="From their sheet." />}
        {passive.prc != null && <StatCard value={passive.prc} label="Passive Perception" title="Ask for a check" onTap={() => actions.sendTo(unit, 'check')} />}
        <StatCard value={state.initiative[unit.id] ?? '-'} label="Initiative" mark="dice" title="Change the initiative" onTap={() => actions.openPlayer(unit)} />
      </StatGrid>

      {status.length > 0 && (
        <div className={styles.marks} role="group" aria-label={`Conditions of ${unit.name}`}>
          {conc && <Chip active onRemove={() => play.record(concentrationEvent({ state, member: unit.id, name: unit.name }))} removeLabel={`End ${unit.name}'s concentration`}>{`Concentrating: ${conc.name}`}</Chip>}
          {theirConc && <Tag>{`Concentrating: ${theirConc}`}</Tag>}
          {theirs.map((t) => <Chip key={t} active onRemove={() => actions.endCondition(unit, t)} removeLabel={`End ${t} on ${unit.name}`}>{t}</Chip>)}
          {mine.map((m) => <Chip key={`${m.what}-${m.name}`} active onRemove={() => actions.endMark(unit, m)} removeLabel={`End ${m.name} on ${unit.name}`}>{m.name}</Chip>)}
        </div>
      )}

      <SendButtons linked={!!seat} onPick={(what) => actions.sendTo(unit, what)} />

      {saves.length > 0 && (
        <section className={styles.group}>
          <h3 className={styles.heading}>Saving throws</h3>
          <SkillRow label="Saving throws" titleOf={(s) => `Ask for a ${s.label} save (${signed(s.bonus)})`} skills={saves} onSkill={(ability) => actions.sendTo(unit, 'save', { ability })} />
        </section>
      )}
      <FactLine facts={[['Passive Insight', passive.ins], ['Passive Investigation', passive.inv]].map(([label, n]) => [label, n == null ? '' : String(n)])} />
      {last && <p className={styles.last}><strong>Last thing they did</strong> {last.label}</p>}
      <CombatSection name={unit.name} onLeave={() => actions.leaveCombat(unit)} />
    </div>
  );
}
