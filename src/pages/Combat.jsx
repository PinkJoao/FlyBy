// =============================================================================
// Combat: a página de combate de uma cena (o painel de combate do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id/play/scene/:sid/combat`: o combate fora das abas da
//   cena, com as mesmas peças da ficha do jogador.
//   - A partir de 1140 px, três colunas: a ordem com o controle da vez no pé (OrderPanel), a ficha de quem está em foco e o histórico (SceneLog). As
//     dos lados têm a mesma largura (--fight-side), como na ficha do jogador.
//   - De 761 a 1139 px, a ordem e a ficha; o histórico abre pelo botão do alto da ordem, na gaveta da direita.
//   - Até 760 px, a ficha na largura toda: em cima a linha do topo (TopRow) e a ordem no HUD (OrderHud); no pé a CombatBar.
//   - Os botões de ação flutuam à esquerda da ficha em qualquer tela (SpendPod), os do monstro e os do jogador, que tem um quarto, "Something else".
//   - A vez é de cada membro: a ordem mostra cada membro de um grupo como um lugar (orderPlaces do motor), e o
//     foco, o arrastar e o "Back to" andam por esses lugares (a chave "unidade|membro", placeKey).
//   - O histórico leva o filtro "All | Talk | <ator>" (a CP3): no terceiro, só os cards em que o ator em foco age ou é
//     alvo (eventActors e eventAbout do motor); o membro escolhido de um grupo filtra só ele, o grupo inteiro filtra todos.
//   - Os pontos de gasto: o que cada um ainda tem desta rodada (o turnEconomy do motor sobre o histórico; de um jogador ligado, a ficha dele).
//   - Os lugares da cena (escuro, vento forte) ficam com os lembretes, depois deles: o toque abre o que fazem, o X os tira.
//   - Trocar de ator desliza a ficha do lado dele na ordem (o seguinte entra da direita; o Next turn do último para o
//     primeiro também), e no toque arrastar a ficha para o lado passa ao ator seguinte ou ao anterior, dando a volta na
//     ordem.
//
// FUNÇÕES
//   Combat(): a página. Por dentro: pick(unit, member) (o foco; sem membro, o da vez ou o primeiro de pé), step(delta) (o
//     lugar seguinte ou o anterior), endCombat() (o resumo e a volta à cena, na aba Treasure quando o mestre pede).
//   placeKey(place): a chave "unidade|membro" de um lugar da vez.
//   SwipeCenter({ onPrev, onNext, can, at, ...props }): a zona do centro com o arrastar para o lado (useSwipeNav), que volta ao alto quando `at` muda; fica montada
//     enquanto a ficha de dentro troca, para os ouvintes do toque não se perderem.
//   stepOf(keys, from, to): 'next' ou 'prev' pelo caminho mais curto na ordem dos lugares (a volta conta: do último ao
//     primeiro é 'next').
//
// DECISÕES E ARMADILHAS
//   - Selecionar é olhar: o foco guarda a vez E a rodada em que foi escolhido, e com a vez nova volta sozinho a quem age; olhando outro, "Back to <quem
//     age>" flutua no pé da ficha (no celular, sobre a barra do pé).
//   - Sem combate a página volta à cena, salvo depois do "End combat" daqui (`ending`): a janela do resumo ainda está
//     aberta, e a volta sai depois dela, com `state.tab` 'Finds' quando o mestre toca Treasure. Desfazer o "Combat starts" também volta à cena.
//   - Os hooks do jogo (useScenePlay, useSceneCast, useSceneActions) rodam antes dos retornos antecipados, como na cena.
//   - A ficha do centro leva a chave da unidade e do membro: trocar de ator remonta a ficha no membro certo.
//   - O filtro do histórico começa em All (C4) e fica como o mestre deixou ao trocar de ator (store/chatStore); o terceiro segue o ator em foco.
//   - O efeito que rola a coluna (SwipeCenter) não devolve nada: `scrollTo` devolve uma promessa no Chromium novo, e o React a chamaria como limpeza, derrubando a
//     página ao trocar de ator.
//   - O tour `scene-combat` começa aqui. O passo do histórico (COMBAT_HISTORY) é a zona da direita a partir de 1140 px, o botão History do alto da ordem
//     abaixo disso e o da CombatBar no celular: a mesma chave, o tour acende o que está à vista.
//   - A direção do deslize mora no estado (`shown`, a chave do ator na tela e o lado de onde ele entrou), trocada durante
//     o render quando o ator muda (o padrão do React para guardar o render anterior); a ficha entra com a classe de entrada
//     do motion.css (slideClass), como as abas da ficha. O arrastar vale só para o toque e não pega o que tem gesto
//     próprio (a barra de abas que rola, um carrossel, um campo).
//   - Fora do celular cada coluna rola sozinha, e a do centro é a que o resto do app chama de página (--flyby-page): nela a mesma linha do topo da ficha do
//     jogador (TopRow, `over`) guarda a mesa e o menu, e ao rolar o retrato com os PV se dobra nela. Parada, ela fica por cima do nome, sem ocupar altura.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Chip from '../components/common/Chip';
import AppMenu from '../components/common/AppMenu';
import TableButton from '../components/session/TableButton';
import CreatureSheet from '../components/adventures/CreatureSheet';
import PlayerFocus from '../components/adventures/PlayerFocus';
import { makeDifferent } from '../components/adventures/ownCreatures';
import { usedOf } from '../components/adventures/economyOf';
import OrderHud from '../components/combat/OrderHud';
import OrderPanel, { PanelHead } from '../components/combat/OrderPanel';
import { dmRows, lastLine } from '../components/combat/orderRows';
import TopRow from '../components/common/TopRow';
import SceneLog from '../components/adventures/SceneLog';
import { undoOf } from '../components/adventures/undoOf';
import { ChatButton } from '../components/chat/ChatPanel';
import { DmScenery } from '../components/chat/Scenery';
import { useShowScenery } from '../hooks/useScenery';
import SceneOverlays from '../components/adventures/SceneOverlays';
import { BackPod, CombatBar } from '../components/play/CombatControls';
import { getScene, listNpcs, saveScene } from '../data/adventureRepo';
import { eventAbout, eventActors, memberLabel, memberView, orderPlaces, sceneConditionEvent, slotName, turnEconomy } from '../engine/sceneState';
import useMediaQuery from '../hooks/useMediaQuery';
import { scrollParent } from '../hooks/useStuck';
import { useSwipeNav } from '../hooks/useSwipeNav';
import useHostScene from '../hooks/useHostScene';
import useSceneActions from '../hooks/useSceneActions';
import useAllies from '../hooks/useAllies';
import useSceneCast from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import { PHONE_QUERY, WIDE_QUERY } from '../breakpoints';
import { slideClass } from '../motion';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import styles from './Combat.module.css';
import PageLoading from '../components/common/PageLoading';
import { showStatBlock } from '../components/adventures/sceneDialogs';
import useSessionStore, { useSeats } from '../store/sessionStore';
import { useChatDoor } from '../store/chatStore';
import { PassSweep } from '../components/play/TurnSweep';
import { useHoldUpdate } from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';

/** A chave de um lugar da vez ("unidade|membro"; null sem lugar). */
const placeKey = (x) => (x ? `${x.unit.id}|${x.member ?? ''}` : null);

/** Os lembretes do lugar, que o mestre responde num toque. */
const TRIALS = new Set(['burn', 'choke', 'ice', 'wind', 'fall']);

/** 'next' ou 'prev' pelo caminho mais curto na ordem. */
function stepOf(keys, from, to) {
  const n = keys.length;
  const a = keys.indexOf(from);
  const b = keys.indexOf(to);
  if (a === -1 || b === -1 || n < 2) return 'next';
  return (b - a + n) % n <= n / 2 ? 'next' : 'prev';
}

/** A zona do centro com o arrastar para o lado (só toque). */
function SwipeCenter({ onPrev, onNext, can, at, children, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    scrollParent(ref.current?.firstElementChild)?.scrollTo({ top: 0, behavior: 'instant' });
  }, [at]);
  useSwipeNav(ref, { onPrev, onNext, canPrev: can, canNext: can });
  return <section ref={ref} {...props}>{children}</section>;
}

export default function Combat() {
  const { id, sid } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const setDmMode = useSettingsStore((s) => s.setDmMode);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const [scene, setScene] = useState(undefined);
  const [npcs, setNpcs] = useState([]);
  const [focus, setFocus] = useState(null);
  const [ending, setEnding] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shown, setShown] = useState({ key: null, dir: null });
  const [foldSlot, setFoldSlot] = useState(null);
  const [headEl, setHeadEl] = useState(null);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    setDmMode('play');
  }, [setDmMode]);

  useEffect(() => {
    let live = true;
    getScene(sid).then((s) => live && setScene(s));
    listNpcs(id).then((list) => live && setNpcs(list));
    return () => {
      live = false;
    };
  }, [id, sid]);

  const { play: doc, cast } = useAllies(useScenePlay(sid), useSceneCast(scene ?? null, adventure, npcs));
  const actions = useSceneActions({ play: doc, cast });
  const seats = useSeats();
  useHostScene(sid, doc.state, adventure?.campaignId);
  const wide = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  const state = doc.state;
  const combatOn = !!state?.combat.on;
  useHoldUpdate(combatOn);
  const passed = useSessionStore((s) => s.host?.passed ?? null);
  const openLog = useCallback(() => setHistoryOpen(true), []);
  const chat = { side: 'host', owner: adventure?.campaignId };
  useShowScenery(scene, adventure, combatOn);
  useChatDoor(wide ? null : chat.owner, openLog);
  const wait = useWaiting(!loaded || scene === undefined || !state || cast.loading);
  const ready = combatOn && !cast.loading;

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-combat'), 400);
    return () => clearTimeout(t);
  }, [ready]);

  if (wait.on) return <div className={styles.page}><PageLoading wait={wait} shape="combat" label="Loading the combat…" /></div>;
  if (!adventure || !scene || scene.adventureId !== id) return <Navigate to={`/adventure/${id}`} replace />;
  const scenePath = `/adventure/${id}/play/scene/${sid}`;
  if (!combatOn) return ending ? <div className={styles.page}><p className={styles.muted}>The combat is over.</p></div> : <Navigate to={scenePath} replace />;

  const order = actions.order;
  const places = orderPlaces(order);
  const keys = places.map(placeKey);
  const turnUnit = order.find((u) => u.id === state.combat.turn) ?? null;
  const turnPlace = turnUnit ? { unit: turnUnit, member: actions.turnMember } : null;
  const turnKey = `${state.combat.round}|${placeKey(turnPlace)}`;
  const picked = focus && focus.turn === turnKey ? places.find((x) => placeKey(x) === focus.key) ?? null : null;
  const place = picked ?? turnPlace ?? places[0] ?? null;
  const unit = place?.unit ?? null;
  const member = place?.member ?? null;
  const looking = !!(place && turnPlace && placeKey(place) !== placeKey(turnPlace));
  const turnName = turnPlace ? slotName(turnPlace) : '';
  /** O lugar em foco: a unidade e o membro (sem membro, o da vez quando é a unidade da vez, senão o primeiro de pé). */
  const pick = (u, m = null) => {
    const mm = m ?? (u.kind === 'player' ? null : u.id === turnUnit?.id ? actions.turnMember : u.members.find((x) => !memberView(state, x, u.max).down) ?? u.members[0] ?? null);
    setFocus({ key: placeKey({ unit: u, member: mm }), turn: turnKey });
  };
  const showKey = placeKey(place);
  if (showKey !== shown.key) {
    setShown({ key: showKey, dir: shown.key == null || !place ? null : stepOf(keys, shown.key, showKey) });
  }
  const at0 = keys.indexOf(showKey);
  /** O lugar seguinte ou o anterior na ordem, dando a volta (o arrastar do centro). */
  const step = (delta) => {
    if (at0 === -1 || places.length < 2) return;
    const next = places[(at0 + delta + places.length) % places.length];
    pick(next.unit, next.member);
  };
  const economy = turnEconomy(doc.doc, cast.groups);
  const focusActor = !unit ? null : unit.kind === 'player' ? unit.id : member;
  const waiting = cast.groups.filter((g) => state.initiative[g.id] == null && !order.some((u) => u.groupId === g.id)
    && (g.kind === 'player' || g.members.some((m) => !memberView(state, m, g.max).down)));
  const reminders = actions.reminders().map((x) => ({
    key: x.key,
    label: x.label,
    onClick: x.kind === 'concentration' ? () => actions.concentrationSave(x.member, x.dc)
      : x.kind === 'zone' ? () => actions.catchInZone(x.zone, x.member)
        : x.kind === 'repeat' ? () => actions.rollRepeatSave(x.member, x.effect, x.name)
        : TRIALS.has(x.kind) ? () => actions.answerTrial(x)
        : () => {
          const u = order.find((o) => o.id === x.unit.id);
          if (u) pick(u);
        },
  }));
  /** End combat: o resumo e a volta à cena (na aba Treasure quando o mestre pede). */
  const endCombat = async () => {
    setEnding(true);
    const r = await actions.endCombat({ treasure: !!scene?.items?.length });
    if (r === null) {
      setEnding(false);
      return;
    }
    navigate(scenePath, { replace: true, state: r === 'treasure' ? { tab: 'Finds' } : null });
  };

  const group = unit && unit.kind !== 'player' ? cast.byId.get(unit.groupId ?? unit.id) ?? null : null;
  const at = group ? Math.max(0, group.members.indexOf(member ?? unit.members[0])) : 0;
  const used = focusActor ? usedOf(economy, state, focusActor) : null;
  const turnActor = !turnUnit ? null : turnUnit.kind === 'player' ? turnUnit.id : actions.turnMember;
  const acted = !!(turnActor && usedOf(economy, state, turnActor)?.action);
  const shownMember = member ?? unit?.members[0];
  const different = async () => {
    const ref = await makeDifferent({ adventure, sceneId: sid, group, member: shownMember, state });
    navigate(`/adventure/${id}/creature/monster/${encodeURIComponent(`${ref.name}|${ref.source}`)}`, { state: { back: pathname } });
  };
  const sheetItems = group?.raw ? [
    { label: 'Full stat block', onClick: () => showStatBlock(group.raw) },
    ...(group.kind === 'monster' && group.members.length > 1 ? [{ label: `Make ${memberLabel(group, shownMember)} different`, sub: 'A sheet of its own', onClick: different }] : []),
  ] : [];
  const appMenu = (
    <>
      <TableButton campaignId={adventure.campaignId} />
      <AppMenu subject={unit ? slotName(place) : ''} items={sheetItems} />
    </>
  );
  const fold = { slot: foldSlot, head: setHeadEl };
  const space = phone ? null : <span className={styles.menuRoom} aria-hidden="true" />;
  const center = !unit ? <p className={styles.muted}>Nobody in the initiative order.</p>
    : unit.kind === 'player' ? <PlayerFocus unit={unit} state={state} play={doc} actions={actions} used={used} last={doc.doc?.events.slice(0, doc.doc.cursor).findLast((e) => e.kind !== 'combat' && eventActors(e, cast.groups).includes(unit.id))} aside={space} fold={fold} />
      : group?.stats ? <CreatureSheet key={showKey} layout="turn" group={group} initialMember={at} play={doc} actions={actions} used={used} menu={space} fold={fold} />
        : <p className={styles.muted}>{unit.name} is not in the current game data.</p>;
  const chips = [
    ...reminders.map((r) => <Chip key={r.key} className="motion-pop" size="sm" tone="warning" onClick={r.onClick}>{r.label}</Chip>),
    ...actions.places.map((name) => <Chip key={`place-${name}`} size="sm" title="What it does here" onClick={() => actions.openPlace(name)} onRemove={() => doc.record(sceneConditionEvent({ name, on: false }))} removeLabel={`Remove ${name}`}>{name}</Chip>),
  ];
  const logFilter = unit ? {
    name: slotName(place),
    event: (e) => eventAbout(eventActors(e, cast.groups), unit, member),
    line: (l) => unit.kind === 'player' && l.who === unit.name,
  } : null;
  const setting = {
    scene,
    adventure,
    onScene: (patch) => {
      const next = { ...scene, ...patch };
      setScene(next);
      saveScene(next);
    },
  };
  const back = looking ? { label: `Back to ${turnName}`, onClick: () => setFocus(null) } : null;
  const orderProps = {
    rows: dmRows({ order, state, turn: state.combat.turn, turnMember: actions.turnMember, economy, seats, focus: { shown: showKey, selected: looking ? showKey : null } }),
    title: turnPlace ? `${turnName}'s turn` : `Round ${state.combat.round}`,
    news: lastLine(doc.doc),
    onPick: (r) => pick(r.unit, r.member),
    onHp: (r) => actions.openHp(r.unit.kind === 'player' ? r.unit : cast.byId.get(r.unit.groupId ?? r.unit.id), r.member),
    waiting,
    onJoin: actions.joinCombat,
    chips,
    tour: TUT.SCENE_STRIP,
  };
  const turn = { round: state.combat.round, ready: acted, onNextTurn: actions.nextTurn, onPrev: actions.previousTurn, canPrev: actions.canPreviousTurn, onEndCombat: endCombat };
  const sceneName = scene.name || 'Untitled scene';

  return (
    <div className={`${styles.page} ${phone ? `${styles.withBar}${looking ? ` ${styles.withBack}` : ''}` : styles.fixed} motion-page`}>
      {phone && (
        <>
          <TopRow
            back={<><BackButton to={scenePath} label="scene" /><span className={styles.title}><b>Combat</b><small>{sceneName}</small></span></>}
            end={appMenu}
            watch={headEl}
            foldRef={setFoldSlot}
          />
          <OrderHud {...orderProps} />
        </>
      )}

      <div className={wide ? styles.zones3 : phone ? styles.zones1 : styles.zones2}>
        {!phone && (
          <OrderPanel
            {...orderProps}
            head={(
              <PanelHead back={<BackButton to={scenePath} label="scene" />} sub={sceneName}>
                {!wide && (
                  <>
                    <DmScenery {...setting} />
                    <ChatButton {...chat} onClick={openLog} tour={TUT.COMBAT_HISTORY} />
                  </>
                )}
              </PanelHead>
            )}
            turn={turn}
            turnTour={TUT.SCENE_TURN_POD}
          />
        )}
        <SwipeCenter className={phone ? styles.center : `${styles.center} fade-scroll-bottom`} aria-label="Combatant" data-tour={TUT.SCENE_TURN_CARDS} at={shown.key} onPrev={() => step(-1)} onNext={() => step(1)} can={places.length > 1}>
          {!phone && <TopRow over back={null} end={appMenu} watch={headEl} foldRef={setFoldSlot} />}
          <div key={shown.key ?? 'none'} className={`${styles.slide} ${slideClass(shown.dir)}`}>
            {center}
          </div>
        </SwipeCenter>
        {wide && (
          <aside className={styles.logZone} data-tour={TUT.COMBAT_HISTORY}>
            <SceneLog play={doc} actions={actions} scene={sid} campaignId={adventure.campaignId} focus={logFilter} tools={<DmScenery {...setting} />} />
          </aside>
        )}
      </div>

      {!wide && historyOpen && <SceneLog play={doc} actions={actions} scene={sid} campaignId={adventure.campaignId} focus={logFilter} tools={<DmScenery {...setting} />} onClose={() => setHistoryOpen(false)} />}
      {phone && (
        <CombatBar
          onHistory={openLog}
          chat={chat}
          scenery={<DmScenery {...setting} float />}
          undo={undoOf(doc)}
          turn={turn}
          back={back}
          historyTour={TUT.COMBAT_HISTORY}
          turnTour={TUT.SCENE_TURN_POD}
        />
      )}
      <PassSweep passed={passed} round={state.combat.round} />
      {!phone && back && createPortal(<BackPod back={back} float />, document.body)}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
