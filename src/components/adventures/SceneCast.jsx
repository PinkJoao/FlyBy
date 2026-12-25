// =============================================================================
// SceneCast: quem está na cena em Play, cada um uma vez só
// =============================================================================
// O QUE FAZ
//   A aba Cast da cena em Play (DDL-0476), no lugar de People e Combatants: um cartão por criatura, com o PV, a CA, a atitude num
//   alternador (a troca vai ao histórico), "Influence" e o que ela quer, sabe e oferece; e um por jogador. Em cima, o XP dos hostis e
//   quantos estão de pé.
//
// FUNÇÕES
//   SceneCast(props): a aba. HpLine({ group, state }): o PV de cada membro de um grupo, em linha. CastHead(props): a cabeça do cartão, que
//     abre a ficha da criatura ou o painel do jogador. FoesLine({ groups, state }): o XP e os que estão de pé.
//   TALK: os rótulos de Wants, Knows e Offers.
//
// DECISÕES E ARMADILHAS
//   - Fora do combate, as criaturas antes dos jogadores; durante, a ordem de iniciativa (o empate pelo bônus).
//   - Reforços e troca de fase (DDL-0384): durante o combate, quem está fora da ordem tem "Join combat".
//   - Um NPC ainda descansado que ficou ferido noutra cena mostra como ficou lá, e "Carry over": nada muda sem o toque do mestre.
//   - Um grupo sem bloco na fonte atual aparece com o aviso, sem PV.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { groupAttitude, isFoe, memberView, sideOf } from '../../engine/sceneState';
import useListMotion from '../../hooks/useListMotion';
import { TALK_FIELDS } from '../../schema/adventure';
import { useSeats } from '../../store/sessionStore';
import { TUT } from '../../tutorial/anchors';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Tag from '../common/Tag';
import Token from '../common/Token';
import SeatLine from '../session/SeatLine';
import AttitudeSwitch from './AttitudeSwitch';
import styles from './SceneCast.module.css';
import play from './ScenePlay.module.css';

/** O PV de cada membro de um grupo, em linha. */
function HpLine({ group, state }) {
  if (!group.stats) return <span className={play.muted}>Not in the current game data</span>;
  return (
    <span className={play.hpLine}>
      {group.members.map((m, i) => {
        const v = memberView(state, m, group.max);
        const marks = [...(v.concentration ? [`Concentrating on ${v.concentration.name}`] : []), ...v.conditions, ...v.effects];
        return (
          <span key={m} className={v.down ? `${play.hp} ${play.hpDown}` : play.hp} title={marks.join(', ') || undefined}>
            {group.members.length > 1 ? `${i + 1}: ` : ''}{v.down ? 'down' : `${v.current}/${v.max}`}{v.temp ? ` +${v.temp}` : ''}{marks.length ? ' *' : ''}
          </span>
        );
      })}
    </span>
  );
}

const TALK = { wants: 'Wants', knows: 'Knows', offers: 'Offers' };

/** O XP dos hostis e quantos estão de pé. */
function FoesLine({ groups, state }) {
  const foes = groups.filter((g) => g.kind !== 'player' && isFoe(state, g));
  const members = foes.flatMap((g) => g.members.map((m) => memberView(state, m, g.max)));
  if (!members.length) return null;
  const xp = foes.reduce((s, g) => s + (g.xp ?? 0) * g.members.length, 0);
  return <p className={play.muted}>{`${xp.toLocaleString('en-US')} XP · ${members.filter((v) => !v.down).length} of ${members.length} foes standing`}</p>;
}

/** A cabeça do cartão, que abre a ficha ou o painel do jogador. */
function CastHead({ group: g, state, combat, onOpen, children }) {
  return (
    <button type="button" className={styles.head} data-press onClick={() => onOpen(g)} title={g.kind === 'player' ? `Log what ${g.name} did` : `Open the sheet of ${g.name}`}>
      {combat && <span className={styles.init}>{state.initiative[g.id] ?? '-'}</span>}
      <Token art={g.art} size={40} side={g.kind === 'player' ? 'ally' : sideOf(state, g)} />
      <span className={styles.info}>
        <span className={styles.name}>
          {g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}
          <Tag>{{ player: 'Player', npc: 'NPC', monster: 'Monster' }[g.kind]}</Tag>
          {g.id === state.combat.turn && <Tag tone="accent">Turn</Tag>}
        </span>
        {children}
      </span>
      {g.ac != null && <span className={play.ac}>AC {g.ac}</span>}
      <Icon name="chevronRight" className={styles.go} />
    </button>
  );
}

/**
 * A aba Cast da cena em Play.
 * @param {{ list: object[], state: object, combat: boolean, onOpen: (group: object) => void, onAttitude: (group: object, value: string) => void,
 *   onInfluence: (group: object) => void, failedOf: (group: object) => string[], onJoin: (group: object) => void,
 *   carryOf: (group: object) => object[], onCarry: Function }} props
 */
export default function SceneCast({ list, state, combat, onOpen, onAttitude, onInfluence, failedOf, onJoin, carryOf, onCarry }) {
  const seats = useSeats();
  const listRef = useRef(null);
  useListMotion(listRef);
  if (!list.length) return <p className={play.muted}>Nobody in this scene yet. Add players in the Party of the campaign and creatures in Cast, in Build.</p>;
  const shown = combat ? list : [...list.filter((g) => g.kind !== 'player'), ...list.filter((g) => g.kind === 'player')];
  const alive = (g) => g.kind === 'player' || g.members.some((m) => !memberView(state, m, g.max).down);

  return (
    <div className={styles.section}>
      <FoesLine groups={list} state={state} />
      <ul ref={listRef} className={styles.list} aria-label="Cast" data-tour={TUT.SCENE_CAST}>
        {shown.map((g) => {
          const attitude = g.kind === 'player' ? null : groupAttitude(state, g);
          const cls = [styles.person, attitude === 'hostile' && styles.hostile, g.id === state.combat.turn && styles.turn, !alive(g) && styles.down];
          const seat = g.kind === 'player' ? seats[g.characterId] : null;
          return (
            <li key={g.id} data-motion-key={g.id} className={cls.filter(Boolean).join(' ')}>
              <CastHead group={g} state={state} combat={combat} onOpen={onOpen}>
                {g.kind !== 'player' && <HpLine group={g} state={state} />}
                {g.kind === 'player' && (seat ? <SeatLine seat={seat} /> : <span className={play.muted}>Tap to log what they did</span>)}
              </CastHead>
              {TALK_FIELDS.some((k) => g.talk?.[k]) && (
                <dl className={styles.talk}>
                  {TALK_FIELDS.filter((k) => g.talk?.[k]).map((k) => (
                    <div key={k} className={styles.talkRow}>
                      <dt>{TALK[k]}</dt>
                      <dd>{g.talk[k]}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {attitude && failedOf(g).length > 0 && (
                <p className={play.muted}>{`${failedOf(g).join(', ')} failed here: wait 24 hours before trying that way again.`}</p>
              )}
              {attitude && (
                <div className={styles.foot}>
                  <AttitudeSwitch value={attitude} name={g.name} onChange={(v) => v !== attitude && onAttitude(g, v)} />
                  <span className={styles.actions}><Button size="sm" onClick={() => onInfluence(g)}>Influence</Button></span>
                </div>
              )}
              {combat && state.initiative[g.id] == null && alive(g) && (
                <div className={styles.extra}>
                  <span className={play.muted}>Not in the initiative order</span>
                  <Button size="sm" variant="primary" onClick={() => onJoin(g)}>Join combat</Button>
                </div>
              )}
              {carryOf(g).map(({ m, c }) => {
                const v = memberView({ ...state, members: { [m]: c.state } }, m, g.max);
                return (
                  <div key={m} className={styles.extra}>
                    <span className={play.muted}>{`In ${c.scene}: ${v.down ? 'down' : `${v.current}/${v.max}`}${c.state.conditions.length ? `, ${c.state.conditions.join(', ')}` : ''}`}</span>
                    <Button size="sm" onClick={() => onCarry(g, m, c)} title={`Bring ${g.name} as they were in ${c.scene}`}>Carry over</Button>
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
