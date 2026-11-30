// =============================================================================
// ScenePlayView: a cena em Play, a página de jogo do mestre (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O corpo da página da cena em Play (DM-DESIGN-PROPOSAL §4.2), no desenho da página de jogo do
//   jogador:
//   - os tiles Players, Foes (os vivos de todos e o XP), Treasure e Initiative ("Roll initiative"
//     antes; a vez e a rodada durante);
//   - a faixa de iniciativa durante o combate;
//   - o card Setting (o texto para ler e as DM notes);
//   - as abas Combatants | Log | Treasure; a partir de 1140 px o log sai das abas e vira a coluna ao
//     lado, como o histórico da ficha;
//   - o pod de turno (Next turn, End combat, a rodada) enquanto o combate dura: fixo no celular, na base
//     da coluna do log no desktop (como o CombatDock do jogador).
//   Tocar num monstro ou NPC abre a ficha da criatura dentro da cena; num jogador, o painel curto.
//
// FUNÇÕES
//   ScenePlayView(props): o corpo. HpLine(props): o PV de cada membro de um grupo. fmt(n): o número com vírgulas.
//
// DECISÕES E ARMADILHAS
//   - O estado é o do documento de jogo da cena (useScenePlay); nada aqui muda a cena em Build.
//   - Antes do combate a lista segue o elenco; durante, a ordem de iniciativa (o empate pelo bônus).
//   - Um grupo sem bloco na fonte atual aparece com o aviso, sem PV.
//   - Os tours `scene-play` (com o log e o elenco carregados) e `scene-combat` (no primeiro combate) começam aqui.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../common/Button';
import TabBar from '../common/TabBar';
import Tag from '../common/Tag';
import { TurnDock, TurnFloat } from '../play/CombatControls';
import InitiativeStrip from './InitiativeStrip';
import SceneLog from './SceneLog';
import { TreasureTab } from './SceneTabs';
import { memberView } from '../../engine/sceneState';
import useMediaQuery from '../../hooks/useMediaQuery';
import { WIDE_QUERY } from '../../breakpoints';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import styles from './ScenePlay.module.css';

const fmt = (n) => Number(n).toLocaleString('en-US');

/** O PV de cada membro de um grupo, em linha. */
function HpLine({ group, state }) {
  if (!group.stats) return <span className={styles.muted}>Not in the current game data</span>;
  return (
    <span className={styles.hpLine}>
      {group.members.map((m, i) => {
        const v = memberView(state, m, group.max);
        const marks = [...v.conditions, ...v.effects];
        return (
          <span key={m} className={v.down ? `${styles.hp} ${styles.hpDown}` : styles.hp} title={marks.join(', ') || undefined}>
            {group.members.length > 1 ? `${i + 1}: ` : ''}{v.down ? 'down' : `${v.current}/${v.max}`}{v.temp ? ` +${v.temp}` : ''}{marks.length ? ' *' : ''}
          </span>
        );
      })}
    </span>
  );
}

/**
 * A cena em Play.
 * @param {{ scene: object, play: object, cast: object, actions: object, onOpen: (group: object) => void }} props
 */
export default function ScenePlayView({ scene, play, cast, actions, onOpen }) {
  const wide = useMediaQuery(WIDE_QUERY);
  const [tab, setTab] = useState('Combatants');
  const { state } = play;
  const combatOn = !!state?.combat.on;
  const ready = !!state && !cast.loading;
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-play'), 400);
    return () => clearTimeout(t);
  }, [ready]);
  useEffect(() => {
    if (!combatOn) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-combat'), 400);
    return () => clearTimeout(t);
  }, [combatOn]);
  if (!state) return <p className={styles.muted}>Loading…</p>;

  const creatures = cast.groups.filter((g) => g.kind !== 'player');
  const members = creatures.flatMap((g) => g.members.map((m) => memberView(state, m, g.max)));
  const alive = members.filter((v) => !v.down).length;
  const xp = creatures.reduce((s, g) => s + (g.xp ?? 0) * g.members.length, 0);
  const players = cast.groups.filter((g) => g.kind === 'player');
  const items = scene.items.reduce((s, i) => s + (i.quantity ?? 1), 0);
  const combat = state.combat.on;
  const list = combat ? [...actions.order, ...cast.groups.filter((g) => state.initiative[g.id] == null)] : cast.groups;
  const isDown = (g) => g.members.length > 0 && g.members.every((m) => memberView(state, m, g.max).down);
  const pick = (g) => (g.kind === 'player' ? actions.openPlayer(g) : onOpen(g));
  const tabs = wide ? ['Combatants', 'Treasure'] : ['Combatants', 'Log', 'Treasure'];
  const shown = wide && tab === 'Log' ? 'Combatants' : tab;

  const main = (
    <div className={styles.main}>
      <div className={styles.tiles} data-tour={TUT.SCENE_TILES}>
        <div className={styles.tile}>
          <span className={styles.big}>{players.length}</span>
          <span className={styles.tileLabel}>Players</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.big}>{cast.loading ? '…' : `${alive} of ${members.length}`}</span>
          <span className={styles.tileLabel}>Foes{xp ? ` · ${fmt(xp)} XP` : ''}</span>
        </div>
        <button type="button" className={`${styles.tile} ${styles.tileButton}`} onClick={() => setTab('Treasure')}>
          <span className={styles.big}>{items}</span>
          <span className={styles.tileLabel}>Treasure</span>
        </button>
        {combat ? (
          <div className={styles.tile}>
            <span className={styles.big}>{actions.current ? state.initiative[actions.current.id] : '-'}</span>
            <span className={styles.tileLabel}>{actions.current?.name ?? 'Initiative'} · Round {state.combat.round}</span>
          </div>
        ) : (
          <button type="button" className={`${styles.tile} ${styles.tileButton} ${styles.tileCall}`} onClick={actions.startCombat} disabled={cast.loading || !cast.groups.length}>
            <span className={styles.big}>d20</span>
            <span className={styles.tileLabel}>Roll initiative</span>
          </button>
        )}
      </div>

      {combat && (
        <InitiativeStrip order={actions.order} state={state} turn={state.combat.turn} isDown={isDown} onPick={pick} tour={TUT.SCENE_STRIP} />
      )}

      {(scene.setting || scene.notes) && (
        <div className={styles.card}>
          <span className={styles.cardTitle}>Setting</span>
          {scene.setting && <p className={styles.reading}>{scene.setting}</p>}
          {scene.notes && <p className={styles.notes}><strong>DM notes:</strong> {scene.notes}</p>}
        </div>
      )}

      <TabBar items={tabs.map((t) => ({ id: t, label: t, tour: t === 'Log' ? TUT.SCENE_LOG : undefined }))} active={shown} onChange={setTab} ariaLabel="Scene sections" stick dock />

      <div className={styles.panel}>
        {shown === 'Combatants' && (
          list.length ? (
            <ul className={styles.combatants} data-tour={TUT.SCENE_COMBATANTS}>
              {list.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    className={[styles.combatant, g.id === state.combat.turn && styles.combatantTurn, isDown(g) && styles.combatantDown].filter(Boolean).join(' ')}
                    onClick={() => pick(g)}
                  >
                    <span className={styles.initBadge}>{state.initiative[g.id] ?? '-'}</span>
                    <span className={styles.combatantInfo}>
                      <span className={styles.combatantName}>
                        {g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}
                        {g.kind === 'player' ? <Tag>Player</Tag> : g.kind === 'npc' ? <Tag>NPC</Tag> : null}
                        {g.id === state.combat.turn && <Tag tone="accent">Turn</Tag>}
                      </span>
                      {g.kind === 'player'
                        ? <span className={styles.muted}>Tap to log what they did{combat ? ' or set the initiative' : ''}</span>
                        : <HpLine group={g} state={state} />}
                    </span>
                    {g.ac != null && <span className={styles.ac}>AC {g.ac}</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={styles.muted}>Nobody in this scene yet. Add players in the Party tab and creatures in the Cast of the scene (Build).</p>
        )}
        {shown === 'Log' && <SceneLog play={play} actions={actions} />}
        {shown === 'Treasure' && <TreasureTab scene={scene} play />}
        {!combat && shown === 'Combatants' && list.length > 0 && (
          <Button onPage variant="primary" onClick={actions.startCombat} disabled={cast.loading}>Roll initiative</Button>
        )}
      </div>

      {combat && !wide && <TurnFloat round={state.combat.round} onNextTurn={actions.nextTurn} onEndCombat={actions.endCombat} />}
    </div>
  );

  if (!wide) return main;
  return (
    <div className={styles.columns}>
      {main}
      <aside className={styles.side} data-tour={TUT.SCENE_LOG}>
        <SceneLog play={play} actions={actions} foot={combat ? <TurnDock onNextTurn={actions.nextTurn} onEndCombat={actions.endCombat} /> : null} />
      </aside>
    </div>
  );
}
