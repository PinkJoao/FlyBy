// =============================================================================
// Combat: a página de combate de uma cena (o painel de combate do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id/play/scene/:sid/combat` (a CP1): o combate fora das abas da
//   cena, no desenho do painel seletor.
//   - Fora do celular não há linha de cima: o topo da coluna da ordem leva o voltar (à cena, sem acabar o
//     combate), "Combat" e o nome da cena (e o History no laptop) e os lembretes fora da vez (Chips); a lista rola por baixo
//     dele com o esmaecido do histórico. O menu mora na cabeça da ficha do centro (`menu` da CreatureSheet e do
//     PlayerFocus), só com os atalhos do app: "End combat" está no pod do turno.
//   - Os comandos de turno são os botões flutuantes do celular também fora dele: End combat, voltar uma vez, a
//     rodada e Next turn (só o ícone) num pod que FLUTUA no pé da coluna da ordem, por cima da lista (TurnDock); no celular, na CombatBar. Olhando outro ator, o "Back to <quem age>" flutua acima do pod, nos dois.
//   - A vez é de cada membro: a ordem mostra cada membro de um grupo como um lugar (orderPlaces do motor), e o
//     foco, o arrastar e o "Back to" andam por esses lugares (a chave "unidade|membro", placeKey). A ficha do centro abre no
//     membro do lugar, sem seletor de membro; o selo "Turn" mora na lista e na faixa, não mais no centro.
//   - A partir de 1140 px, três zonas: a lista de iniciativa (InitiativeList) à esquerda, a ficha do ator em foco no
//     centro (a CreatureSheet no arranjo de turno, ou o cartão do jogador com os quatro botões do turno) e o histórico da
//     cena (SceneLog) à direita.
//   - De 761 a 1139 px (a CP4), a lista e a ficha; o histórico abre pelo botão History do topo da coluna da ordem na
//     gaveta da direita (PreviewLayer `side`), por cima da ficha, que fica no lugar.
//   - Até 760 px (a CP2): a ficha na largura toda; em cima, presos ao rolar, a linha de cima (o voltar, o
//     título e o menu), a faixa de iniciativa com o PV (InitiativeStrip, um item por lugar) com o botão da lista ancorado à
//     esquerda, fora da rolagem dela (o ícone de expandir), e os lembretes numa linha; no pé da
//     tela a CombatBar: o histórico à esquerda, End combat, voltar uma vez e Next turn à direita, e
//     olhando outro ator o "Back to <quem age>" centrado logo acima dela. A lista completa
//     (os membros, quem está de fora com o "Join combat") e o histórico abrem na gaveta de baixo do app (PreviewLayer
//     `drawer`: o puxador, arrastar para fechar).
//   - O histórico leva o alternador "All | <ator>" (a CP3): ligado, só os cards em que o ator em foco age ou é
//     alvo (eventActors e eventAbout do motor); o membro escolhido de um grupo filtra só ele, o grupo inteiro filtra todos.
//   - O marcador de gasto: o que cada um ainda tem desta rodada (ação, ação bônus, reação; o turnEconomy do
//     motor sobre o histórico) em pontos acesos e apagados nas linhas da lista e da faixa do celular, e nos
//     botões do turno da ficha em foco (`used`, da CreatureSheet e do cartão do jogador).
//   - Os lugares da cena (escuro, vento forte) ficam na linha dos lembretes, depois deles: o toque abre o que fazem, o X os tira.
//   - Trocar de ator desliza a ficha do lado dele na ordem (o seguinte entra da direita; o Next turn do último para o
//     primeiro também), e no toque arrastar a ficha para o lado passa ao ator seguinte ou ao anterior, dando a volta na
//     ordem.
//
// FUNÇÕES
//   Combat(): a página. Por dentro: pick(unit, member) (o foco; sem membro, o da vez ou o primeiro de pé), step(delta) (o
//     lugar seguinte ou o anterior), list(inDrawer) (a lista, na zona ou na gaveta), endCombat() (o resumo e a volta à cena,
//     na aba Treasure quando o mestre pede), isDown(unit).
//   placeKey(place): a chave "unidade|membro" de um lugar da vez.
//   PlayerFocus(props): o cartão do jogador no centro: a iniciativa (o toque abre o painel dele), o `menu` à direita (fora do celular), a concentração em Chip
//     (o X acaba com ela e com o que ela sustentava), os quatro botões do turno (EconomyButtons grandes, a janela por
//     etapas) e a seção In combat com o Leave combat (CombatSection, a mesma da ficha do monstro).
//   SwipeCenter({ onPrev, onNext, can, ...props }): a zona do centro com o arrastar para o lado (useSwipeNav); fica montada
//     enquanto a ficha de dentro troca, para os ouvintes do toque não se perderem.
//   stepOf(keys, from, to): 'next' ou 'prev' pelo caminho mais curto na ordem dos lugares (a volta conta: do último ao
//     primeiro é 'next').
//
// DECISÕES E ARMADILHAS
//   - Selecionar é olhar: o foco guarda a vez E a rodada em que foi escolhido (como o espiar da aba Turn que esta página substitui), e
//     com a vez nova volta sozinho a quem age; olhando outro, "Back to <quem age>" flutua acima dos comandos de turno
//     (no celular sobre a barra do pé; fora dele sobre o pod da coluna da ordem).
//   - Sem combate a página volta à cena, salvo depois do "End combat" daqui (`ending`): a janela do resumo ainda está
//     aberta, e a volta sai depois dela, com `state.tab` 'Treasure' quando o mestre toca Treasure (o ScenePlayView abre
//     nessa aba). Desfazer o "Combat starts" também volta à cena.
//   - Os hooks do jogo (useScenePlay, useSceneCast, useSceneActions) rodam antes dos retornos antecipados, como na cena.
//   - A ficha do centro leva a chave da unidade e do membro: trocar de ator remonta a ficha no membro certo.
//   - As duas gavetas do celular são a gaveta de baixo do app (a do detalhe do seletor), não uma de lado: a dos filtros do
//     seletor no celular também sobe de baixo. Escolher alguém na gaveta da lista fecha a gaveta e mostra a ficha; o botão da
//     lista leva o número de quem ainda não entrou (a faixa não mostra os de fora). A lista da gaveta se chama "Initiative
//     list": a faixa continua na página como "Initiative order".
//   - O alternador do histórico começa em All (C4) e fica como o mestre deixou ao trocar de ator e ao fechar e abrir a
//     gaveta (o estado é desta página, `logFocus`); o nome do lado direito segue o ator em foco.
//   - O tour `scene-combat` começa aqui (a lista, a ficha, o Next turn e o histórico), não mais na cena. O passo do
//     histórico (COMBAT_HISTORY) é a zona da direita a partir de 1140 px e o botão History abaixo disso: a mesma chave nos
//     dois, o tour acende o que está à vista. No celular as chaves do Next turn e do histórico estão na CombatBar.
//   - Os comandos do pé saíram da linha de cima do celular: ali eram seis controles de três
//     alturas; o pé tem os botões redondos do pod, de uma altura só, e a página ganha o espaço dele embaixo (.withBar).
//   - A direção do deslize mora no estado (`shown`, a chave do ator na tela e o lado de onde ele entrou), trocada durante
//     o render quando o ator muda (o padrão do React para guardar o render anterior); a ficha entra com a classe de entrada
//     do motion.css (slideClass), como as abas da ficha. O arrastar vale só para o toque e não pega o que tem gesto
//     próprio (a barra de abas que rola, um carrossel, um campo).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Chip from '../components/common/Chip';
import Icon from '../components/common/Icon';
import PreviewLayer from '../components/common/PreviewLayer';
import Tag from '../components/common/Tag';
import Token from '../components/common/Token';
import { showImageViewer } from '../store/imageViewerStore';
import AppMenu from '../components/common/AppMenu';
import TableButton from '../components/session/TableButton';
import CreatureSheet from '../components/adventures/CreatureSheet';
import CombatSection from '../components/adventures/CombatSection';
import { makeDifferent } from '../components/adventures/ownCreatures';
import EconomyButtons from '../components/adventures/EconomyButtons';
import { usedOf } from '../components/adventures/economyOf';
import InitiativeList from '../components/adventures/InitiativeList';
import InitiativeStrip from '../components/adventures/InitiativeStrip';
import SceneLog from '../components/adventures/SceneLog';
import SceneOverlays from '../components/adventures/SceneOverlays';
import { CombatBar, TurnDock } from '../components/play/CombatControls';
import { getScene, listNpcs } from '../data/adventureRepo';
import { concentrationEvent, eventAbout, eventActors, memberLabel, memberOf, memberView, orderPlaces, sceneConditionEvent, slotName, turnEconomy } from '../engine/sceneState';
import useMediaQuery from '../hooks/useMediaQuery';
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
import SeatLine from '../components/session/SeatLine';
import { SendButtons } from '../components/session/SendPanels';
import { showStatBlock } from '../components/adventures/sceneDialogs';
import { paperMarks } from '../engine/paper';
import useSessionStore, { useSeats } from '../store/sessionStore';
import { useHoldUpdate } from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';

/** A chave de um lugar da vez ("unidade|membro"; null sem lugar). */
const placeKey = (x) => (x ? `${x.unit.id}|${x.member ?? ''}` : null);

/** Os lembretes do lugar, que o mestre responde num toque. */
const TRIALS = new Set(['burn', 'choke', 'ice', 'wind', 'fall']);

/** O cartão do jogador no centro. */
function PlayerFocus({ unit, state, play, actions, used = null, menu = null }) {
  const conc = memberOf(state, unit.id).concentration;
  const seat = useSeats()[unit.characterId];
  const hosting = useSessionStore((s) => !!s.host);
  const theirs = seat?.vitals?.conditions ?? [];
  const mine = paperMarks(state, unit).filter((m) => !theirs.includes(m.name));
  const theirConc = seat?.vitals?.concentration === conc?.name ? null : seat?.vitals?.concentration;
  return (
    <div className={styles.player}>
      <div className={styles.playerHead}>
        <button type="button" className={styles.ini} onClick={() => actions.openPlayer(unit)} title="Change the initiative" aria-label={`Initiative ${state.initiative[unit.id] ?? 'not set'}: change`}>
          {state.initiative[unit.id] ?? '-'}
        </button>
        <Token art={unit.art} size={48} side="ally" onClick={unit.art?.src ? () => showImageViewer([{ src: unit.art.src, alt: unit.name }]) : null} label={`View ${unit.name}`} />
        <h2 className={styles.playerName}>{unit.name}</h2>
        <Tag>Player</Tag>
        {menu && <span className={styles.headMenu}>{menu}</span>}
      </div>
      {(seat || hosting) && <SeatLine seat={seat} />}
      {(theirConc || theirs.length + mine.length > 0) && (
        <div className={styles.theirs}>
          {theirConc && <Tag>{`Concentrating: ${theirConc}`}</Tag>}
          {theirs.map((t) => <Chip key={t} size="sm" active onRemove={() => actions.endCondition(unit, t)} removeLabel={`End ${t} on ${unit.name}`}>{t}</Chip>)}
          {mine.map((m) => <Chip key={`${m.what}-${m.name}`} size="sm" active onRemove={() => actions.endMark(unit, m)} removeLabel={`End ${m.name} on ${unit.name}`}>{m.name}</Chip>)}
        </div>
      )}
      {conc && (
        <div>
          <Chip active onRemove={() => play.record(concentrationEvent({ state, member: unit.id, name: unit.name }))} removeLabel={`End ${unit.name}'s concentration`}>
            {`Concentrating: ${conc.name}`}
          </Chip>
        </div>
      )}
      <SendButtons linked={!!seat} onPick={(what) => actions.sendTo(unit, what)} />
      <EconomyButtons size="lg" used={used} onPick={(e) => actions.logPlayerAction(unit, e)} />
      <p className={styles.muted}>Each button opens the step window: what they did, the targets with their AC and hit points, the hit or the save, the damage and the effects.</p>
      <CombatSection name={unit.name} onLeave={() => actions.leaveCombat(unit)} />
    </div>
  );
}

/** 'next' ou 'prev' pelo caminho mais curto na ordem. */
function stepOf(keys, from, to) {
  const n = keys.length;
  const a = keys.indexOf(from);
  const b = keys.indexOf(to);
  if (a === -1 || b === -1 || n < 2) return 'next';
  return (b - a + n) % n <= n / 2 ? 'next' : 'prev';
}

/** A zona do centro com o arrastar para o lado (só toque). */
function SwipeCenter({ onPrev, onNext, can, children, ...props }) {
  const ref = useRef(null);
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
  const [drawer, setDrawer] = useState(null);
  const [logFocus, setLogFocus] = useState(false);
  const [shown, setShown] = useState({ key: null, dir: null });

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
  useHostScene(sid, doc.state, adventure?.campaignId);
  const wide = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  const state = doc.state;
  const combatOn = !!state?.combat.on;
  useHoldUpdate(combatOn);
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
  const isDown = (u) => u.members.length > 0 && u.members.every((m) => memberView(state, m, u.max).down);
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
  const menu = phone ? null : appMenu;
  const center = !unit ? <p className={styles.muted}>Nobody in the initiative order.</p>
    : unit.kind === 'player' ? <PlayerFocus unit={unit} state={state} play={doc} actions={actions} used={used} menu={menu} />
      : group?.stats ? <CreatureSheet key={showKey} layout="turn" group={group} initialMember={at} play={doc} actions={actions} used={used} menu={menu} />
        : <p className={styles.muted}>{unit.name} is not in the current game data.</p>;
  const chips = [
    ...reminders.map((r) => <Chip key={r.key} className="motion-pop" size="sm" tone="warning" onClick={r.onClick}>{r.label}</Chip>),
    ...actions.places.map((name) => <Chip key={`place-${name}`} size="sm" title="What it does here" onClick={() => actions.openPlace(name)} onRemove={() => doc.record(sceneConditionEvent({ name, on: false }))} removeLabel={`Remove ${name}`}>{name}</Chip>),
  ];
  const logFilter = unit ? {
    name: slotName(place),
    show: (e) => eventAbout(eventActors(e, cast.groups), unit, member),
    on: logFocus,
    onToggle: setLogFocus,
  } : null;
  /** A lista de iniciativa (na zona da esquerda, ou na gaveta do celular, que fecha ao escolher). */
  const list = (inDrawer) => (
    <InitiativeList
      order={order}
      state={state}
      turn={state.combat.turn}
      turnMember={actions.turnMember}
      focus={unit ? { unit: unit.id, member } : null}
      onPick={(u, m) => {
        pick(u, m);
        if (inDrawer) setDrawer(null);
      }}
      waiting={waiting}
      onJoin={actions.joinCombat}
      nameOf={actions.nameOf}
      isDown={isDown}
      label={inDrawer ? 'Initiative list' : 'Initiative order'}
      economy={economy}
      tour={inDrawer ? undefined : TUT.SCENE_STRIP}
    />
  );

  const title = (
    <span className={styles.title}>
      <span className={styles.titleMain}>Combat</span>
      <span className={styles.titleSub}>{scene.name || 'Untitled scene'}</span>
    </span>
  );
  const back = looking ? { label: `Back to ${turnName}`, onClick: () => setFocus(null) } : null;
  const dock = <TurnDock round={state.combat.round} ready={acted} onNextTurn={actions.nextTurn} onPrev={actions.previousTurn} canPrev={actions.canPreviousTurn} onEndCombat={endCombat} back={back} tour={TUT.SCENE_TURN_POD} />;

  return (
    <div className={`${styles.page} ${phone ? `${styles.withBar}${looking ? ` ${styles.withBack}` : ''}` : styles.fixed} motion-page`}>
      {phone && (
        <div className={styles.phoneHead}>
          <header className={styles.top}>
            <BackButton to={scenePath} label="scene" />
            {title}
            <span className={styles.grow} />
            {appMenu}
          </header>
          <div className={styles.stripRow}>
            <button type="button" className={styles.stripList} onClick={() => setDrawer('list')} aria-label="Initiative list" title={waiting.length ? `Initiative list (${waiting.length} not in the fight yet)` : 'Initiative list'}>
              <Icon name="fullscreen" />
              {waiting.length > 0 && <span className={styles.stripBadge} aria-hidden="true">{waiting.length}</span>}
            </button>
            <InitiativeStrip order={order} state={state} turn={state.combat.turn} turnMember={actions.turnMember} selected={looking ? showKey : null} shown={showKey} onPick={pick} tour={TUT.SCENE_STRIP} hp economy={economy} />
          </div>
          {chips.length > 0 && <div className={styles.chipRow} data-wheel-x>{chips}</div>}
        </div>
      )}

      <div className={wide ? styles.zones3 : phone ? styles.zones1 : styles.zones2}>
        {!phone && (
          <div className={styles.listZone}>
            <div className={styles.listHead}>
              <div className={styles.top}>
                <BackButton to={scenePath} label="scene" />
                {title}
                <span className={styles.grow} />
                {!wide && (
                  <Button icon onClick={() => setDrawer('history')} title="History" aria-label="History" data-tour={TUT.COMBAT_HISTORY}>
                    <Icon name="history" />
                  </Button>
                )}
              </div>
              {chips.length > 0 && <div className={styles.listChips}>{chips}</div>}
            </div>
            <div className={`${styles.listScroll} fade-scroll`}>{list(false)}</div>
            {dock}
          </div>
        )}
        <SwipeCenter className={phone ? styles.center : `${styles.center} fade-scroll`} aria-label="Combatant" data-tour={TUT.SCENE_TURN_CARDS} onPrev={() => step(-1)} onNext={() => step(1)} can={places.length > 1}>
          <div key={shown.key ?? 'none'} className={`${styles.slide} ${slideClass(shown.dir)}`}>
            {center}
          </div>
        </SwipeCenter>
        {wide && (
          <aside className={styles.logZone} data-tour={TUT.COMBAT_HISTORY}>
            <SceneLog play={doc} actions={actions} focus={logFilter} boxed />
          </aside>
        )}
      </div>

      {phone && drawer === 'list' && (
        <PreviewLayer drawer title="Initiative" onClose={() => setDrawer(null)}>
          {list(true)}
        </PreviewLayer>
      )}
      {!wide && drawer === 'history' && (
        <PreviewLayer quiet drawer side fill maxWidth={380} title="History" onClose={() => setDrawer(null)}>
          <SceneLog play={doc} actions={actions} title={null} focus={logFilter} boxed />
        </PreviewLayer>
      )}
      {phone && (
        <CombatBar
          onHistory={() => setDrawer('history')}
          undo={{ onUndo: doc.undo, onRedo: doc.redo, canUndo: doc.canUndo, canRedo: doc.canRedo, last: doc.doc?.events[doc.doc.cursor - 1]?.label, next: doc.doc?.events[doc.doc.cursor]?.label }}
          turn={{ round: state.combat.round, ready: acted, onNextTurn: actions.nextTurn, onPrev: actions.previousTurn, canPrev: actions.canPreviousTurn, onEndCombat: endCombat }}
          back={back}
          historyTour={TUT.COMBAT_HISTORY}
          turnTour={TUT.SCENE_TURN_POD}
        />
      )}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
