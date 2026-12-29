// =============================================================================
// ScenePlayView: a cena em Play, a página de jogo do mestre (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O corpo da página da cena em Play:
//   - a linha do foco, da luz e do que está valendo (SceneLine);
//   - as abas Story, Cast e Finds, as mesmas do Build (sceneParts): o texto para ler, quem está aqui (SceneCast) e o que há para achar
//     (SceneFinds);
//   - a barra do pé (CombatBar): o histórico, o Undo e o Redo, e à direita "Initiative" (ou a volta ao combate) e a próxima cena.
//     A partir de 1140 px o histórico é a coluna ao lado, com os mesmos comandos no alto dela.
//   Tocar num monstro ou NPC abre a ficha da criatura dentro da cena; num jogador, o painel curto. O combate em si mora na página de
//   combate (pages/Combat.jsx).
//
// FUNÇÕES
//   ScenePlayView(props): o corpo; por dentro, addEffect(name, rounds) e addCustomEffect() (os efeitos da cena),
//     carryOf(g) e carryOver(g, m, c) (o estado de um NPC trazido de outra cena), startCombat() (rola a iniciativa e
//     abre a página de combate), readHazard(h) (o texto de uma armadilha do dado), hazardCheck(h, what) (notar ou desarmar);
//     secretActions e hazardActions: o que se faz com um segredo e com uma armadilha.
//
// DECISÕES E ARMADILHAS
//   - O estado é o do documento de jogo da cena (useScenePlay); nada aqui muda a cena em Build, a não ser o foco e a armadilha posta aqui.
//   - As condições e os efeitos da cena são marcas sem conta (quem está dentro é posição); o efeito na criatura é o
//     "Add effect" da ficha dela.
//   - Sair da página de combate não acaba o combate: a barra do pé mostra a rodada e leva de volta.
//   - Light: a luz troca as condições Dim Light e Darkness da cena (Bright é nenhuma das duas). O relógio da cena anda pelos
//     rounds no fim do combate, e um efeito posto fora do combate com rounds vira tempo nele (10 rounds = 1 minuto).
//   - O tour `scene-play` (com o log e o elenco carregados) começa aqui; o `scene-combat`, na página de combate.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useState } from 'react';
import TabBar from '../common/TabBar';
import { CombatBar, ScenePod } from '../play/CombatControls';
import controls from '../play/CombatControls.module.css';
import SceneCast from './SceneCast';
import SceneLine from './SceneLine';
import SceneLog from './SceneLog';
import { undoOf } from './undoOf';
import { DmScenery } from '../chat/Scenery';
import { SceneFinds, SceneStory } from './SceneTabs';
import { SCENE_TABS, sceneTabItems } from './sceneParts';
import trapHazardEntity from '../../selector/entities/trapHazard';
import { hazardRules } from '../../engine/hazards';
import { dimmed } from '../../engine/surroundings';
import { createHazard } from '../../schema/adventure';
import {
  attitudeEvent, carryOverEvent, groupAttitude, influenceDc, influenceEvent, influenceFailures, isFresh, memberOf,
  sceneConditionEvent, sceneEffectEvent, sceneOf, secretEvent,
  hazardCheckEvent, hazardResetEvent,
  LIGHTS, lightEvent, placesOf, sceneClock, sceneLight,
} from '../../engine/sceneState';
import { askHazardCheck, askInfluence, askSecret } from './sceneDialogs';
import useNpcCarry from '../../hooks/useNpcCarry';
import { roundsOf } from '../../engine/playCombat';
import SelectorPanel from '../../selector/SelectorPanel';
import environmentEntity, { noteOf } from '../../selector/entities/environment';
import effectSourceEntity from '../../selector/entities/effectSource';
import { showDetailPopup } from '../common/detailPopup';
import { ask } from '../common/dialog';
import { useData } from '../../data/dataContext';
import useMediaQuery from '../../hooks/useMediaQuery';
import useTabSwipe from '../../hooks/useTabSwipe';
import useTour from '../../hooks/useTour';
import { useSeats } from '../../store/sessionStore';
import { WIDE_QUERY } from '../../breakpoints';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import { useChatDoor } from '../../store/chatStore';
import styles from './ScenePlay.module.css';
import page from '../../pages/Adventure.module.css';
import PageLoading from '../common/PageLoading';
import { useHoldUpdate } from '../../hooks/usePlaced';
import useWaiting from '../../hooks/useWaiting';

/**
 * A cena em Play.
 * @param {{ scene: object, adventure: object, onScene: Function, play: object, cast: object, actions: object, tab: string, onTab: (tab: string) => void, nextScene: object|null,
 *   onNextScene: () => void, onOpen: (group: object) => void, onFocus: (focus: string) => void, onCombat: () => void,
 *   onAddHazard: (hazard: object) => void, onImage: (index: number) => void }} props
 */
export default function ScenePlayView({ scene, adventure, onScene, play, cast, actions, tab, onTab, nextScene, onNextScene, onOpen, onFocus, onCombat, onAddHazard, onImage }) {
  const wide = useMediaQuery(WIDE_QUERY);
  const { db } = useData();
  const [picker, setPicker] = useState(null);
  const { campaignId } = adventure;
  const setting = { scene, adventure, onScene };
  const [history, setHistory] = useState(false);
  const openLog = useCallback(() => setHistory(true), []);
  useChatDoor(wide ? null : campaignId, openLog);
  const { state } = play;
  useHoldUpdate(!!state?.combat.on);
  const wait = useWaiting(!state);
  const seats = useSeats();
  const seated = cast.groups.some((g) => seats[g.characterId]?.state === 'connected');
  const carry = useNpcCarry({ scene, groups: cast.groups });
  const ready = !!state && !cast.loading;
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-play'), 400);
    return () => clearTimeout(t);
  }, [ready]);
  useTour('session-scene', ready && tab === 'Cast' && seated);
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(SCENE_TABS, tab, onTab);
  if (wait.on) return <PageLoading wait={wait} shape="tiles" n={2} label="Loading the scene…" />;

  const players = cast.groups.filter((g) => g.kind === 'player');
  const vitalsOf = (p) => dimmed(seats[p.characterId]?.vitals, placesOf(state));
  /** O texto de uma armadilha do dado, aberto no toque, ou null. */
  const readHazard = (h) => {
    const raw = h.ref ? trapHazardEntity.list(db).find((x) => x.name === h.ref.name && x.source === h.ref.source) : null;
    return raw ? () => showDetailPopup({ entity: trapHazardEntity, raw, db }) : null;
  };
  /** Notar ou desarmar: os totais contra a CD, ou na hora quando desarmar não pede teste. */
  const hazardCheck = async (h, what) => {
    const rule = what === 'spot' ? h.spot : h.disarm;
    const r = rule ? await askHazardCheck({ hazard: h, what, players, vitalsOf }) : { outcome: 'pass', by: [], checks: [] };
    if (r) play.record(hazardCheckEvent({ state, hazard: h, what, ...r }));
  };
  /** O que se faz com um segredo, na aba Finds. */
  const secretActions = {
    check: async (x) => {
      const r = await askSecret({ secret: x, players, vitalsOf });
      if (r) play.record(secretEvent({ secret: x, ...r }));
    },
    reveal: (x, fromName) => play.record(secretEvent({ secret: x, outcome: 'found', fromName })),
    found: (x) => play.record(secretEvent({ secret: x, outcome: 'found' })),
    hide: (x) => play.record(secretEvent({ secret: x, outcome: 'hidden' })),
  };
  /** O que se faz com uma armadilha, na aba Finds. */
  const hazardActions = {
    read: readHazard,
    spot: (h) => hazardCheck(h, 'spot'),
    disarm: (h) => hazardCheck(h, 'disarm'),
    trigger: (h, quick) => actions.triggerHazard(h, quick),
    reset: (h) => play.record(hazardResetEvent({ hazard: h })),
  };
  const combat = state.combat.on;
  const list = combat ? [...actions.order, ...cast.groups.filter((g) => state.initiative[g.id] == null)] : cast.groups;
  /** O estado de outra cena que um NPC desta ainda não tem (o membro daqui descansado). */
  const carryOf = (g) => (g.kind === 'npc' ? g.members.map((m) => ({ m, c: carry[m] })).filter(({ m, c }) => c && isFresh(memberOf(state, m))) : []);
  const carryOver = (g, m, c) => play.record(carryOverEvent({ state, member: m, name: g.name, max: g.max, from: { scene: c.scene, state: c.state } }));
  const pick = (g) => (g.kind === 'player' ? actions.openPlayer(g) : onOpen(g));
  /** Rola a iniciativa e, com o combate começado, abre a página de combate. */
  const startCombat = async () => {
    if (await actions.startCombat()) onCombat();
  };
  const marks = sceneOf(state);
  const lights = LIGHTS.map((l) => l.condition);
  /** Um efeito da cena pelo nome e as rodadas (o efeito próprio só com o nome). */
  const addEffect = (name, rounds = null) => play.record(sceneEffectEvent({ name, on: true, rounds, combat: state.combat, clock: sceneClock(state) }));
  const light = sceneLight(state);
  const vision = ['Heavily Obscured', 'Lightly Obscured'].find((n) => Object.values(marks.conditions).some((c) => c.name === n)) ?? null;
  const addCustomEffect = async () => {
    const r = await ask({
      title: 'Scene effect',
      message: 'Something on the whole scene or an area of it, like a fog, a spell zone or a collapsing ceiling.',
      fields: [
        { type: 'text', name: 'name', label: 'Name', placeholder: 'e.g. Thick fog' },
        { type: 'text', name: 'rounds', label: 'Rounds (optional; 10 rounds is 1 minute)', placeholder: 'e.g. 10' },
      ],
      actions: [{ label: 'Cancel', value: false }, { label: 'Add', value: true, tone: 'primary' }],
    });
    const name = String(r?.values?.name ?? '').trim();
    const rounds = Number.parseInt(r?.values?.rounds, 10);
    if (r?.action && name) addEffect(name, Number.isFinite(rounds) && rounds > 0 ? rounds : null);
  };

  const onAdd = (what) => (what === 'custom' ? addCustomEffect() : setPicker(what));
  const pod = (
    <ScenePod
      round={combat ? state.combat.round : null}
      creatures={list.length > 0 && !cast.loading}
      onCombat={onCombat}
      onStart={startCombat}
      next={nextScene}
      onNext={onNextScene}
      tour={TUT.SCENE_NEXT}
    />
  );

  const main = (
    <div className={wide ? styles.main : `${styles.main} ${styles.foot}`}>
      <SceneLine
        focus={scene.focus ?? ''}
        onFocus={onFocus}
        light={light}
        vision={vision}
        onLight={(v) => play.record(lightEvent({ state, light: v, note: noteOf(LIGHTS.find((l) => l.value === v)?.condition) }))}
        conditions={Object.values(marks.conditions).map((c) => c.name).filter((n) => !lights.includes(n))}
        effects={marks.effects}
        round={combat ? state.combat.round : null}
        onInfo={actions.openPlace}
        clock={sceneClock(state)}
        onTime={combat ? null : actions.passTime}
        onRemoveCondition={(name) => play.record(sceneConditionEvent({ name, on: false }))}
        onRemoveEffect={(name) => play.record(sceneEffectEvent({ name, on: false }))}
        onAdd={onAdd}
        onCheck={players.length ? () => actions.askCheckOf(players) : null}
        dataTour={TUT.SCENE_LINE}
      />

      <TabBar items={sceneTabItems(scene, cast.groups.length)} active={tab} onChange={openTab} ariaLabel="Scene sections" stick dock className={page.tabBar} data-tour={TUT.SCENE_TABS} />

      <div ref={tabsRef}>
        <div key={tab} className={`${styles.panel} ${tabSlide}`}>
          {tab === 'Story' && <SceneStory scene={scene} play onImage={onImage} />}
          {tab === 'Cast' && (
            <SceneCast
              list={list}
              state={state}
              combat={combat}
              onOpen={pick}
              onAttitude={(g, value) => play.record(attitudeEvent({ state, group: g, value }))}
              onInfluence={async (g) => {
                const r = await askInfluence({ group: g, attitude: groupAttitude(state, g), players, dc: influenceDc(g.raw), failed: influenceFailures(play.doc, g) });
                if (r) play.record(influenceEvent({ group: g, ...r }));
              }}
              failedOf={(g) => influenceFailures(play.doc, g)}
              onJoin={actions.joinCombat}
              carryOf={carryOf}
              onCarry={carryOver}
            />
          )}
          {tab === 'Finds' && <SceneFinds scene={scene} groups={cast.groups} state={state} secret={secretActions} hazard={hazardActions} />}
        </div>
      </div>

      {!wide && (
        <CombatBar
          onHistory={openLog}
          chat={{ side: 'host', owner: campaignId }}
          undo={undoOf(play)}
          aside={pod}
          scenery={<DmScenery {...setting} float />}
          historyTour={TUT.SCENE_LOG}
        />
      )}
      {!wide && history && <SceneLog play={play} actions={actions} scene={scene.id} campaignId={campaignId} tools={<DmScenery {...setting} />} onClose={() => setHistory(false)} />}

      {picker === 'condition' && (
        <SelectorPanel
          entity={environmentEntity}
          db={db}
          currentId={null}
          heading="Add a condition to the scene"
          exclude={(c) => !!marks.conditions[c.name.toLowerCase()]}
          onSelect={(c) => {
            setPicker(null);
            play.record(sceneConditionEvent({ name: c.name, source: c.source, on: true }));
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'hazard' && (
        <SelectorPanel
          entity={trapHazardEntity}
          db={db}
          currentId={null}
          heading="Add a trap or a hazard"
          onSelect={(raw) => {
            setPicker(null);
            onAddHazard(createHazard({ ...hazardRules(raw), name: raw.name, ref: { name: raw.name, source: raw.source } }));
            onTab('Finds');
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'effect' && (
        <SelectorPanel
          entity={effectSourceEntity}
          db={db}
          currentId={null}
          heading="What is on the scene?"
          onSelect={(source) => {
            setPicker(null);
            addEffect(source.name, source.kind === 'entity' ? roundsOf(source.raw?.duration) : null);
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );

  if (!wide) return main;
  return (
    <div className={styles.columns}>
      {main}
      <aside className={styles.side} data-tour={TUT.SCENE_LOG}>
        <div className={controls.sceneDock}>{pod}</div>
        <SceneLog play={play} actions={actions} scene={scene.id} campaignId={campaignId} tools={<DmScenery {...setting} />} />
      </aside>
    </div>
  );
}
