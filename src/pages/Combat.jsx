// =============================================================================
// Combat: a página de combate de uma cena (o painel de combate do mestre, DDL-0407)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id/play/scene/:sid/combat` (docs/DM-COMBAT-PANEL-PROPOSAL.md, a CP1): o combate fora das abas da
//   cena, no desenho do painel seletor.
//   - A linha de cima: o voltar (à cena, sem acabar o combate), "Combat" e o nome da cena, a rodada, os lembretes fora da
//     vez (Chips) e o menu com "End combat"; todos na altura dos controles (--control-h, DDL-0411).
//   - Os comandos de turno (DDL-0414) são os botões flutuantes do celular também fora dele: End combat, voltar uma vez e
//     Next turn num pod no pé da coluna da lista (TurnDock); no celular, na CombatBar.
//   - A partir de 1140 px, três zonas: a lista de iniciativa (InitiativeList) à esquerda, a ficha do ator em foco no
//     centro (a CreatureSheet no arranjo de turno, ou o cartão do jogador com os quatro botões do turno) e o histórico da
//     cena (SceneLog) à direita.
//   - De 761 a 1139 px (a CP4, DDL-0410), a lista e a ficha; o histórico abre pelo botão "History" da linha de cima na
//     gaveta da direita (PreviewLayer `side`), por cima da ficha, que fica no lugar.
//   - Até 760 px (a CP2, DDL-0408): a ficha na largura toda; em cima, presos ao rolar, a linha de cima (o voltar, o
//     título, a rodada e o menu), a faixa de iniciativa com o PV (InitiativeStrip) e os lembretes numa linha; no pé da
//     tela a CombatBar (DDL-0411): a lista e o histórico à esquerda, End combat, voltar uma vez e Next turn à direita, e
//     olhando outro ator o "Back to <quem age>" centrado logo acima dela (DDL-0414). A lista completa
//     (os membros, quem está de fora com o "Join combat") e o histórico abrem na gaveta de baixo do app (PreviewLayer
//     `drawer`: o puxador, arrastar para fechar).
//   - O histórico leva o alternador "All | <ator>" (a CP3, DDL-0409): ligado, só os cards em que o ator em foco age ou é
//     alvo (eventActors e eventAbout do motor); o membro escolhido de um grupo filtra só ele, o grupo inteiro filtra todos.
//   - O marcador de gasto (DDL-0413): o que cada um já usou desta rodada (ação, ação bônus, reação; o turnEconomy do motor
//     sobre o histórico) nas linhas da lista, nos pontos da faixa do celular e em pílulas no topo da ficha em foco.
//   - Trocar de ator desliza a ficha do lado dele na ordem (o seguinte entra da direita; o Next turn do último para o
//     primeiro também), e no toque arrastar a ficha para o lado passa ao ator seguinte ou ao anterior, dando a volta na
//     ordem (DDL-0413).
//
// FUNÇÕES
//   Combat(): a página. Por dentro: pick(unit, member) (o foco), list(inDrawer) (a lista, na zona ou na gaveta), endCombat() (o resumo e a volta à cena, na aba
//     Treasure quando o mestre pede), isDown(unit).
//   PlayerFocus(props): o cartão do jogador no centro: a iniciativa (o toque abre o painel dele), a concentração em Chip
//     (o X acaba com ela e com o que ela sustentava) e os quatro botões do turno (EconomyButtons, a janela por etapas).
//   SwipeCenter({ onPrev, onNext, can, ...props }): a zona do centro com o arrastar para o lado (useSwipeNav); fica montada
//     enquanto a ficha de dentro troca, para os ouvintes do toque não se perderem.
//   stepOf(order, from, to): 'next' ou 'prev' pelo caminho mais curto na ordem (a volta conta: do último ao primeiro é 'next').
//
// DECISÕES E ARMADILHAS
//   - Selecionar é olhar: o foco guarda a vez E a rodada em que foi escolhido (como o espiar da aba Turn que esta página substitui, DDL-0388), e
//     com a vez nova volta sozinho a quem age; olhando outro, "Back to <quem age>" no topo do centro (no celular, sobre a
//     barra do pé, onde o polegar já está, DDL-0414).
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
//   - Os comandos do pé saíram da linha de cima do celular (o pedido do dono, DDL-0411): ali eram seis controles de três
//     alturas; o pé tem os botões redondos do pod, de uma altura só, e a página ganha o espaço dele embaixo (.withBar).
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0359).
//   - A direção do deslize mora no estado (`shown`, a chave do ator na tela e o lado de onde ele entrou), trocada durante
//     o render quando o ator muda (o padrão do React para guardar o render anterior); a ficha entra com a classe de entrada
//     do motion.css (slideClass), como as abas da ficha. O arrastar vale só para o toque e não pega o que tem gesto
//     próprio (a barra de abas que rola, um carrossel, um campo).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Chip from '../components/common/Chip';
import Icon from '../components/common/Icon';
import PreviewLayer from '../components/common/PreviewLayer';
import Tag from '../components/common/Tag';
import AdventureMenu from '../components/adventures/AdventureMenu';
import CreatureSheet from '../components/adventures/CreatureSheet';
import EconomyButtons from '../components/adventures/EconomyButtons';
import EconomyPips from '../components/adventures/EconomyPips';
import { usedOf } from '../components/adventures/economyOf';
import InitiativeList from '../components/adventures/InitiativeList';
import InitiativeStrip from '../components/adventures/InitiativeStrip';
import SceneLog from '../components/adventures/SceneLog';
import SceneOverlays from '../components/adventures/SceneOverlays';
import { CombatBar, RoundBadge, TurnDock } from '../components/play/CombatControls';
import { getScene, listNpcs } from '../data/adventureRepo';
import { concentrationEvent, eventAbout, eventActors, memberOf, memberView, turnEconomy } from '../engine/sceneState';
import useMediaQuery from '../hooks/useMediaQuery';
import { useSwipeNav } from '../hooks/useSwipeNav';
import useSceneActions from '../hooks/useSceneActions';
import useSceneCast from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import { PHONE_QUERY, WIDE_QUERY } from '../breakpoints';
import { slideClass } from '../motion';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import styles from './Combat.module.css';

/** O cartão do jogador no centro. */
function PlayerFocus({ unit, state, play, actions }) {
  const conc = memberOf(state, unit.id).concentration;
  return (
    <div className={styles.player}>
      <div className={styles.playerHead}>
        <button type="button" className={styles.ini} onClick={() => actions.openPlayer(unit)} title="Change the initiative" aria-label={`Initiative ${state.initiative[unit.id] ?? 'not set'}: change`}>
          {state.initiative[unit.id] ?? '-'}
        </button>
        <h2 className={styles.playerName}>{unit.name}</h2>
        <Tag>Player</Tag>
      </div>
      {conc && (
        <div>
          <Chip active onRemove={() => play.record(concentrationEvent({ state, member: unit.id, name: unit.name }))} removeLabel={`End ${unit.name}'s concentration`}>
            {`Concentrating: ${conc.name}`}
          </Chip>
        </div>
      )}
      <EconomyButtons onPick={(e) => actions.logPlayerAction(unit, e)} />
      <p className={styles.muted}>Each button opens the step window: what they did, the targets with their AC and hit points, the hit or the save, the damage and the effects.</p>
    </div>
  );
}

/** 'next' ou 'prev' pelo caminho mais curto na ordem. */
function stepOf(order, from, to) {
  const n = order.length;
  const a = order.findIndex((u) => u.id === from);
  const b = order.findIndex((u) => u.id === to);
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
  const navigate = useNavigate();
  const experimental = useSettingsStore((s) => s.experimental);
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
  const [shown, setShown] = useState({ key: null, unit: null, dir: null });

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

  const doc = useScenePlay(sid);
  const cast = useSceneCast(scene ?? null, adventure, npcs);
  const actions = useSceneActions({ play: doc, cast });
  const wide = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  const state = doc.state;
  const combatOn = !!state?.combat.on;
  const ready = combatOn && !cast.loading;

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-combat'), 400);
    return () => clearTimeout(t);
  }, [ready]);

  if (!experimental) return <Navigate to="/" replace />;
  if (!loaded || scene === undefined || !state) return <div className={styles.page}><p className={styles.muted}>Loading…</p></div>;
  if (!adventure || !scene || scene.adventureId !== id) return <Navigate to={`/adventure/${id}`} replace />;
  const scenePath = `/adventure/${id}/play/scene/${sid}`;
  if (!combatOn) return ending ? <div className={styles.page}><p className={styles.muted}>The combat is over.</p></div> : <Navigate to={scenePath} replace />;

  const order = actions.order;
  const turnKey = `${state.combat.round}|${state.combat.turn}`;
  const turnUnit = order.find((u) => u.id === state.combat.turn) ?? null;
  const picked = focus && focus.turn === turnKey ? order.find((u) => u.id === focus.unit) ?? null : null;
  const unit = picked ?? turnUnit ?? order[0] ?? null;
  const member = picked ? focus.member : null;
  const looking = !!(unit && turnUnit && unit.id !== turnUnit.id);
  /** O ator em foco (e, num grupo, o membro). */
  const pick = (u, m = null) => {
    setFocus({ unit: u.id, member: m, turn: turnKey });
  };
  const isDown = (u) => u.members.length > 0 && u.members.every((m) => memberView(state, m, u.max).down);
  const showKey = unit ? `${unit.id}|${member ?? ''}` : null;
  if (showKey !== shown.key) {
    setShown({ key: showKey, unit: unit?.id ?? null, dir: shown.key == null || !unit ? null : shown.unit === unit.id ? null : stepOf(order, shown.unit, unit.id) });
  }
  const at0 = unit ? order.findIndex((u) => u.id === unit.id) : -1;
  /** O ator seguinte ou o anterior na ordem, dando a volta (o arrastar do centro). */
  const step = (delta) => {
    if (at0 === -1 || order.length < 2) return;
    pick(order[(at0 + delta + order.length) % order.length]);
  };
  const economy = turnEconomy(doc.doc, cast.groups);
  const focusActor = !unit ? null : unit.kind === 'player' ? unit.id : member ?? (unit.members.length === 1 ? unit.members[0] : null);
  const waiting = cast.groups.filter((g) => state.initiative[g.id] == null && !order.some((u) => u.groupId === g.id)
    && (g.kind === 'player' || g.members.some((m) => !memberView(state, m, g.max).down)));
  const reminders = actions.reminders().map((x) => ({
    key: x.key,
    label: x.label,
    onClick: x.kind === 'concentration' ? () => actions.concentrationSave(x.member, x.dc)
      : x.kind === 'repeat' ? () => actions.rollRepeatSave(x.member, x.effect, x.name)
        : () => {
          const u = order.find((o) => o.id === x.unit.id);
          if (u) pick(u);
        },
  }));
  /** End combat: o resumo e a volta à cena (na aba Treasure quando o mestre pede). */
  const endCombat = async () => {
    setEnding(true);
    const r = await actions.endCombat();
    if (r === null) {
      setEnding(false);
      return;
    }
    navigate(scenePath, { replace: true, state: r === 'treasure' ? { tab: 'Treasure' } : null });
  };

  const group = unit && unit.kind !== 'player' ? cast.byId.get(unit.groupId ?? unit.id) ?? null : null;
  const at = group ? Math.max(0, group.members.indexOf(member ?? unit.members[0])) : 0;
  const center = !unit ? <p className={styles.muted}>Nobody in the initiative order.</p>
    : unit.kind === 'player' ? <PlayerFocus unit={unit} state={state} play={doc} actions={actions} />
      : group?.stats ? <CreatureSheet key={`${unit.id}|${member ?? ''}`} layout="turn" group={group} initialMember={at} play={doc} actions={actions} />
        : <p className={styles.muted}>{unit.name} is not in the current game data.</p>;
  const chips = reminders.map((r) => <Chip key={r.key} className="motion-pop" size="sm" tone="warning" onClick={r.onClick}>{r.label}</Chip>);
  const logFilter = unit ? {
    name: member ? actions.nameOf(member) : unit.name,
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

  const top = (
    <header className={styles.top}>
      <BackButton to={scenePath} label="scene" />
      <span className={styles.title}>
        <span className={styles.titleMain}>Combat</span>
        <span className={styles.titleSub}>{scene.name || 'Untitled scene'}</span>
      </span>
      <span className={styles.keep}><RoundBadge round={state.combat.round} className={styles.round} /></span>
      {phone ? <span className={styles.grow} /> : <span className={styles.chips} data-wheel-x>{chips}</span>}
      {!phone && !wide && (
        <span className={styles.keep} data-tour={TUT.COMBAT_HISTORY}>
          <Button onClick={() => setDrawer('history')}>
            <Icon name="history" />
            History
          </Button>
        </span>
      )}
      <AdventureMenu items={[{ label: 'End combat', sub: 'A summary: who fell, the XP and the hit points of the NPCs', onClick: endCombat }]} />
    </header>
  );

  return (
    <div className={`${styles.page} ${phone ? `${styles.withBar}${looking ? ` ${styles.withBack}` : ''}` : styles.fixed} motion-page`}>
      {phone ? (
        <div className={styles.phoneHead}>
          {top}
          <InitiativeStrip order={order} state={state} turn={state.combat.turn} selected={looking ? unit.id : null} isDown={isDown} onPick={(u) => pick(u)} tour={TUT.SCENE_STRIP} hp economy={economy} />
          {chips.length > 0 && <div className={styles.chipRow} data-wheel-x>{chips}</div>}
        </div>
      ) : top}

      <div className={wide ? styles.zones3 : phone ? styles.zones1 : styles.zones2}>
        {!phone && (
          <div className={styles.listZone}>
            <div className={styles.listScroll}>{list(false)}</div>
            <TurnDock onNextTurn={actions.nextTurn} onPrev={actions.previousTurn} canPrev={actions.canPreviousTurn} onEndCombat={endCombat} tour={TUT.SCENE_TURN_POD} />
          </div>
        )}
        <SwipeCenter className={styles.center} aria-label="Combatant" data-tour={TUT.SCENE_TURN_CARDS} onPrev={() => step(-1)} onNext={() => step(1)} can={order.length > 1}>
          <div key={shown.key ?? 'none'} className={`${styles.slide} ${slideClass(shown.dir)}`}>
            {unit && (
              <div className={styles.focusHead}>
                {looking ? <Tag dim>Not their turn</Tag> : <Tag tone="accent">Their turn</Tag>}
                {focusActor && <EconomyPips labels used={usedOf(economy, state, focusActor)} />}
                {looking && !phone && (
                  <>
                    <span className={styles.grow} />
                    <Button onClick={() => setFocus(null)}>{`Back to ${turnUnit.name}`}</Button>
                  </>
                )}
              </div>
            )}
            {center}
          </div>
        </SwipeCenter>
        {wide && (
          <aside className={styles.logZone} data-tour={TUT.COMBAT_HISTORY}>
            <SceneLog play={doc} actions={actions} focus={logFilter} />
          </aside>
        )}
      </div>

      {phone && drawer === 'list' && (
        <PreviewLayer drawer title="Initiative" onClose={() => setDrawer(null)}>
          {list(true)}
        </PreviewLayer>
      )}
      {!wide && drawer === 'history' && (
        <PreviewLayer drawer side maxWidth={380} title="History" onClose={() => setDrawer(null)}>
          <SceneLog play={doc} actions={actions} title={null} focus={logFilter} />
        </PreviewLayer>
      )}
      {phone && (
        <CombatBar
          waiting={waiting.length}
          onList={() => setDrawer('list')}
          onHistory={() => setDrawer('history')}
          onNextTurn={actions.nextTurn}
          onPrev={actions.previousTurn}
          canPrev={actions.canPreviousTurn}
          onEndCombat={endCombat}
          back={looking ? { label: `Back to ${turnUnit.name}`, onClick: () => setFocus(null) } : null}
          historyTour={TUT.COMBAT_HISTORY}
          turnTour={TUT.SCENE_TURN_POD}
        />
      )}
      <SceneOverlays actions={actions} />
    </div>
  );
}
