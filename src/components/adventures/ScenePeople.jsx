// =============================================================================
// ScenePeople: a aba Scene da cena em Play, montada pelo que a cena tem (DDL-0397)
// =============================================================================
// O QUE FAZ
//   A primeira aba de uma cena com gente que não é inimiga (a proposta dos tipos de cena revista, §6 do
//   docs/DM-SCENE-TYPES-PROPOSAL.md): a seção People, um cartão por grupo com o PV, a CA, a atitude num alternador
//   (a troca vai ao histórico) e a ficha a um toque; quem azedou para Hostile fica ali, com "Roll initiative" fora do
//   combate. O cartão mostra o que a criatura quer, sabe e oferece (escrito no Cast) e tem "Influence" (DDL-0398), com as
//   abordagens que já falharam. As seções Secrets e Hazards entram aqui nas fases seguintes.
//
// FUNÇÕES
//   ScenePeople(props): a aba. HpLine(props): o PV de cada membro de um grupo, em linha (também na aba Combatants).
//   TALK: os rótulos de Wants, Knows e Offers.
//
// DECISÕES E ARMADILHAS
//   - O cartão não é um botão inteiro (o alternador fica dentro dele): o nome abre a ficha, e o botão Sheet também.
//   - A ordem é a do elenco (peopleOf mantém a ordem dos grupos).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Tag from '../common/Tag';
import AttitudeSwitch from './AttitudeSwitch';
import { groupAttitude, memberView, sideOf } from '../../engine/sceneState';
import { TALK_FIELDS } from '../../schema/adventure';
import { TUT } from '../../tutorial/anchors';
import Token from '../common/Token';
import styles from './ScenePeople.module.css';
import play from './ScenePlay.module.css';

/** O PV de cada membro de um grupo, em linha. */
export function HpLine({ group, state }) {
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

/**
 * A aba Scene: as pessoas da cena.
 * @param {{ people: object[], state: object, combat: boolean, onAttitude: (group: object, value: string) => void,
 *   onOpen: (group: object) => void, onRollInitiative: () => void, onInfluence: (group: object) => void,
 *   failedOf: (group: object) => string[] }} props
 */
export default function ScenePeople({ people, state, combat, onAttitude, onOpen, onRollInitiative, onInfluence, failedOf }) {
  return (
    <section className={styles.section} aria-label="People" data-tour={TUT.SCENE_PEOPLE}>
      <h3 className={styles.heading}>People</h3>
      <ul className={styles.list}>
        {people.map((g) => {
          const attitude = groupAttitude(state, g);
          return (
            <li key={g.id} className={attitude === 'hostile' ? `${styles.person} ${styles.hostile}` : styles.person}>
              <div className={styles.head}>
                <Token art={g.art} size={36} side={sideOf(state, g)} />
                <button type="button" className={styles.name} onClick={() => onOpen(g)}>
                  {g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}
                </button>
                <Tag>{g.kind === 'npc' ? 'NPC' : 'Monster'}</Tag>
                {g.ac != null && <span className={play.ac}>AC {g.ac}</span>}
              </div>
              <HpLine group={g} state={state} />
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
              {failedOf(g).length > 0 && (
                <p className={play.muted}>{`${failedOf(g).join(', ')} failed here: wait 24 hours before trying that way again.`}</p>
              )}
              <div className={styles.foot}>
                <AttitudeSwitch value={attitude} name={g.name} onChange={(v) => v !== attitude && onAttitude(g, v)} />
                <div className={styles.actions}>
                  {attitude === 'hostile' && !combat && <Button size="sm" variant="primary" onClick={onRollInitiative}>Roll initiative</Button>}
                  <Button size="sm" variant={attitude === 'hostile' ? 'default' : 'primary'} onClick={() => onInfluence(g)}>Influence</Button>
                  <Button size="sm" onClick={() => onOpen(g)}>Sheet</Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
