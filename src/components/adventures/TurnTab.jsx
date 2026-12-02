// =============================================================================
// TurnTab: a aba Turn da cena em Play, o modo de combate do mestre (DDL-0388)
// =============================================================================
// O QUE FAZ
//   O combate numa aba da cena (docs/DM-COMBAT-MODE-PROPOSAL.md, v2): a faixa de iniciativa com o PV de cada
//   membro e, embaixo, o Carousel comum com um cartão por lugar da ordem, o da vez no centro. O cartão de um
//   monstro ou NPC é a CreatureSheet no arranjo de turno; o de um jogador, o nome, a iniciativa (o toque abre o painel
//   dele) e os botões Action, Bonus action, Free action e Reaction, cada um abrindo a janela por etapas
//   (PlayerActionPanel, DDL-0394); no fim, "Not in the fight yet", os
//   grupos fora da ordem com o "Join combat". Deslizar ou tocar a faixa só ESPIA: a vez muda pelo Next turn.
//
// FUNÇÕES
//   TurnTab(props): a aba. `order` (as unidades da iniciativa), `index` (o cartão mostrado), `onIndex(i)`,
//     `turnIndex`, `waiting` (os grupos fora da ordem), `cast`, `play`, `actions`, `isDown(group)`.
//   PlayerCard(props): o cartão de um jogador. WaitingCard(props): o dos grupos fora da ordem. Os dois recebem a
//     classe do cartão (`cls`: o do centro leva a borda de accent).
//   unitGroup(cast, unit): o grupo da unidade e o membro em que a ficha abre.
//
// DECISÕES E ARMADILHAS
//   - O índice mostrado mora na cena (ScenePlayView): o pod de turno, fora da aba, precisa saber que o mestre
//     espia para oferecer "Back to <da vez>".
//   - A unidade de um membro separado (`m:Ogre|XMM#2`, DDL-0376) abre a ficha do grupo já nesse membro; a do
//     resto do grupo, no primeiro que ficou.
//   - A ficha não vai por chave de grupo e sim da UNIDADE: duas unidades do mesmo grupo (o separado e o resto)
//     são dois cartões.
//   - O gasto do turno é o botão que o mestre toca (DDL-0394), não a vez: a Reaction grava "(reaction)" e gasta a reação
//     dos monstros só pelo que eles fazem; o jogador não tem gasto guardado (DDL-0364).
//   - A concentração do jogador (DDL-0390) aparece no cartão dele como Chip; o X acaba a concentração e, com ela, os
//     efeitos e as condições que ela sustentava nos monstros (concentrationEvent).
//   - O tour `scene-combat` aponta para esta faixa e para o carrossel (a aba abre sozinha ao começar o combate; DDL-0392).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Carousel from '../common/Carousel';
import Chip from '../common/Chip';
import Tag from '../common/Tag';
import CreatureSheet from './CreatureSheet';
import Icon from '../common/Icon';
import { ECONOMY_NAME } from './composerDraft';
import econ from '../play/econ.module.css';
import InitiativeStrip from './InitiativeStrip';
import { concentrationEvent, memberOf, memberView } from '../../engine/sceneState';
import { TUT } from '../../tutorial/anchors';
import styles from './ScenePlay.module.css';

const ECONOMY = ['action', 'bonus', 'free', 'reaction'];

/** O grupo da unidade e o membro em que a ficha abre. */
function unitGroup(cast, unit) {
  const group = cast.byId.get(unit.groupId ?? unit.id) ?? null;
  const at = group ? Math.max(0, group.members.indexOf(unit.members[0])) : 0;
  return { group, at };
}

/** O cartão de um jogador: o nome, a iniciativa (que abre o painel dele) e os quatro botões do turno. */
function PlayerCard({ unit, state, play, actions, turn, cls }) {
  const conc = memberOf(state, unit.id).concentration;
  return (
    <div className={cls}>
      <div className={styles.turnHead}>
        <button type="button" className={styles.initBadge} onClick={() => actions.openPlayer(unit)} title="Change the initiative" aria-label={`Initiative ${state.initiative[unit.id] ?? 'not set'}: change`}>
          {state.initiative[unit.id] ?? '-'}
        </button>
        <span className={styles.turnName}>{unit.name}</span>
        <Tag>Player</Tag>
        {turn && <Tag tone="accent">Turn</Tag>}
      </div>
      {conc && (
        <div className={styles.turnRow}>
          <Chip active onRemove={() => play.record(concentrationEvent({ state, member: unit.id, name: unit.name }))} removeLabel={`End ${unit.name}'s concentration`}>
            {`Concentrating: ${conc.name}`}
          </Chip>
        </div>
      )}
      <div className={styles.econGrid}>
        {ECONOMY.map((e) => (
          <Button key={e} className={`${styles.econBtn} ${econ[e] ?? ''}`} onClick={() => actions.logPlayerAction(unit, e)}>
            <Icon name="plus" />
            {ECONOMY_NAME[e]}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** O cartão dos grupos fora da ordem: reforços e a fase seguinte de um chefe. */
function WaitingCard({ waiting, state, actions, cls }) {
  return (
    <div className={cls}>
      <div className={styles.turnHead}>
        <span className={styles.turnName}>Not in the fight yet</span>
      </div>
      <ul className={styles.waitList}>
        {waiting.map((g) => (
          <li key={g.id} className={styles.rowActions}>
            <span>
              {g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}
              {g.kind !== 'player' && g.max != null && (
                <span className={styles.muted}> · {g.members.map((m) => {
                  const v = memberView(state, m, g.max);
                  return v.down ? 'down' : `${v.current}/${v.max}`;
                }).join(', ')}</span>
              )}
            </span>
            <Button size="sm" variant="primary" onClick={() => actions.joinCombat(g)}>Join combat</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A aba Turn.
 * @param {{ order: object[], index: number, onIndex: (i: number) => void, turnIndex: number, waiting: object[],
 *   cast: object, play: object, actions: object, isDown: (group: object) => boolean }} props
 */
export default function TurnTab({ order, index, onIndex, turnIndex, waiting, cast, play, actions, isDown }) {
  const { state } = play;
  const count = order.length + (waiting.length ? 1 : 0);
  const shownId = order[index]?.id ?? null;

  const renderSlot = (i, active) => {
    const cls = active ? `${styles.turnCard} ${styles.turnActive}` : styles.turnCard;
    if (i >= order.length) return <WaitingCard waiting={waiting} state={state} actions={actions} cls={cls} />;
    const unit = order[i];
    if (unit.kind === 'player') return <PlayerCard unit={unit} state={state} play={play} actions={actions} turn={i === turnIndex} cls={cls} />;
    const { group, at } = unitGroup(cast, unit);
    if (!group?.stats) return <div className={cls}><p className={styles.muted}>{unit.name} is not in the current game data.</p></div>;
    return (
      <div className={cls}>
        <CreatureSheet key={unit.id} layout="turn" group={group} initialMember={at} play={play} actions={actions} />
      </div>
    );
  };

  return (
    <div className={styles.turn}>
      <InitiativeStrip
        order={order}
        state={state}
        turn={state.combat.turn}
        selected={shownId !== state.combat.turn ? shownId : null}
        isDown={isDown}
        onPick={(u) => onIndex(order.findIndex((x) => x.id === u.id))}
        tour={TUT.SCENE_STRIP}
        hp
      />
      {count > 0 ? (
        <div data-tour={TUT.SCENE_TURN_CARDS}>
        <Carousel
          count={count}
          index={index}
          onIndex={onIndex}
          fit="content"
          near={1}
          arrows={false}
          label="Turn order"
          slotKey={(i) => (i < order.length ? order[i].id : 'waiting')}
          coverLabel={(i) => (i < order.length ? `Show ${order[i].name}` : 'Show who is not in the fight yet')}
          renderSlot={renderSlot}
        />
        </div>
      ) : <p className={styles.muted}>Nobody in the initiative order.</p>}
    </div>
  );
}
