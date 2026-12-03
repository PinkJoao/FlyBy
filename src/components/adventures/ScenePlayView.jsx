// =============================================================================
// ScenePlayView: a cena em Play, a página de jogo do mestre (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O corpo da página da cena em Play (DM-DESIGN-PROPOSAL §4.2), no desenho da página de jogo do
//   jogador:
//   - os tiles pelo que a cena tem (DDL-0397): Players sempre; People com quem não é inimigo; Foes (os vivos dos
//     hostis e o XP deles) e Initiative ("Roll initiative" antes; a vez e a rodada durante) só com inimigo ou em
//     combate; Treasure só com tesouro;
//   - a faixa de iniciativa durante o combate;
//   - os cards Scene conditions (a luz, a visão, o terreno, um perigo do ambiente, pela entity environment) e Scene
//     effects (uma magia ou um efeito próprio, com rodadas em combate), os cards do jogador sobre a cena (DDL-0381);
//   - as abas Scene (com gente que não é inimiga, a seção People do ScenePeople, DDL-0397, ou com segredos, a seção
//     Secrets do SceneSecrets e o tile "x of y found", DDL-0399, ou com armadilhas, a seção Hazards do SceneHazards
//     e o tile "x of y" das que ainda estão lá, DDL-0400) | Combatants | Setting |
//     History | Treasure; no cartão de cada pessoa, o "Influence" abre o askInfluence e grava o influenceEvent (DDL-0398)
//     (o Setting, o texto para ler e as DM notes, é o SettingTab do
//     Build só para ler; antes era um card sempre aberto que empurrava tudo para baixo, DDL-0393); a partir de 1140 px o histórico sai das abas e vira a coluna ao
//     lado, como o histórico da ficha; enquanto o combate dura, a aba Turn entra na frente (TurnTab, o modo de
//     combate, DDL-0388);
//   - o pod de turno (Next turn, End combat, a rodada) enquanto o combate dura: fixo no celular, na base
//     da coluna do log no desktop (como o CombatDock do jogador).
//   Tocar num monstro ou NPC abre a ficha da criatura dentro da cena; num jogador, o painel curto.
//
// FUNÇÕES
//   ScenePlayView(props): o corpo; por dentro, addEffect(name, rounds) e addCustomEffect() (os efeitos da cena),
//     carryOf(g) e carryOver(g, m, c) (o estado de um NPC trazido de outra cena), showIndex(i) (o cartão espiado
//     na aba Turn), readHazard(h) (o texto de uma armadilha do dado), hazardCheck(h, what) (notar ou desarmar, DDL-0400),
//     passTime(seconds) (o relógio da cena, DDL-0401).
//   fmt(n): o número com vírgulas. CLOCK_STEPS: os passos do tile Time. O PV em linha (HpLine) vem do ScenePeople.
//
// DECISÕES E ARMADILHAS
//   - O estado é o do documento de jogo da cena (useScenePlay); nada aqui muda a cena em Build.
//   - A aba inicial é a primeira que existe fora a Turn (Scene se houver gente, senão Combatants); uma aba que deixou de
//     existir (a Turn no fim do combate) cai nela. A atitude não mexe na ordem de iniciativa: todos rolam, aliado também.
//   - Antes do combate a lista segue o elenco; durante, a ordem de iniciativa (o empate pelo bônus).
//   - Um grupo sem bloco na fonte atual aparece com o aviso, sem PV.
//   - Os tiles são os do jogador (ExpandTile e RollTile do PlayTiles, com o CSS da ficha, DDL-0372): cada um abre a lista
//     do que conta (os jogadores, os inimigos, o tesouro) ou os comandos do turno.
//   - As condições e os efeitos da cena são marcas sem conta (quem está dentro é posição); o efeito na criatura é o
//     "Add effect" da ficha dela. Os dois cards ficam lado a lado no desktop (o `.pair` da ficha da criatura).
//   - Reforços e troca de fase (DDL-0384): durante o combate, um grupo fora da ordem (deixado de fora no começo, ou
//     posto no elenco depois) tem "Join combat" logo abaixo da linha dele (actions.joinCombat).
//   - Um NPC desta cena ainda descansado que ficou ferido, caído ou com condição em outra cena da aventura mostra como
//     ficou lá e "Carry over" (useNpcCarry, carryOverEvent): nada muda sem o toque do mestre.
//   - A aba Turn (DDL-0388): começar o combate (ou abrir a cena com ele em curso) seleciona a aba e rola até ela
//     (`scrollSignal` do TabBar); a troca é feita NO RENDER quando `combat` muda (o padrão do React para estado
//     derivado), sem efeito. O cartão espiado guarda a vez E a rodada em que foi escolhido: com a vez nova, volta
//     sozinho ao da vez (só a vez voltava a valer na rodada seguinte, na mesma vez). Espiando, o pod ganha "Back to <da vez>". Na aba Turn a faixa de cima some (a da aba tem o PV).
//   - Fora da vez (DDL-0391): os lembretes (actions.reminders) vão ao pod como Chips: lendárias e reações espiam o cartão
//     da criatura (e voltam à aba Turn), concentração e a salvaguarda que se repete rolam na hora.
//   - Light e Time (DDL-0401) sempre aparecem: a luz troca as condições Dim Light e Darkness da cena (Bright é nenhuma
//     das duas) e lembra a visão obscurecida; o relógio anda à mão fora do combate e pelos rounds no fim dele, e um efeito
//     da cena posto fora do combate com rounds vira tempo no relógio (10 rounds = 1 minuto) e acaba sozinho nele.
//   - Os tours `scene-play` (com o log e o elenco carregados) e `scene-combat` (no primeiro combate) começam aqui.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../common/Button';
import TabBar from '../common/TabBar';
import Tag from '../common/Tag';
import ChoiceChips from '../common/ChoiceChips';
import { TurnDock, TurnFloat } from '../play/CombatControls';
import { ActButton, ExpandTile, RollTile } from '../play/PlayTiles';
import sheet from '../builder/StatsHeader.module.css';
import tiles from '../play/PlayTiles.module.css';
import InitiativeStrip from './InitiativeStrip';
import TurnTab from './TurnTab';
import SceneLog from './SceneLog';
import { SettingTab, TreasureTab } from './SceneTabs';
import ScenePeople, { HpLine } from './ScenePeople';
import SceneSecrets from './SceneSecrets';
import SceneHazards from './SceneHazards';
import trapHazardEntity from '../../selector/entities/trapHazard';
import adv from './AdventureTabs.module.css';
import {
  attitudeEvent, carryOverEvent, groupAttitude, influenceDc, influenceEvent, influenceFailures, isFoe, isFresh, memberOf, memberView, peopleOf,
  sceneConditionEvent, sceneEffectEvent, sceneOf, secretEvent, secretFound, secretTally, snippet,
  hazardCheckEvent, hazardResetEvent, hazardState, hazardStatus,
  LIGHTS, clockEvent, effectLeft, fmtClock, lightEvent, sceneClock, sceneLight,
} from '../../engine/sceneState';
import { askHazardCheck, askInfluence, askSecret } from './sceneDialogs';
import useNpcCarry from '../../hooks/useNpcCarry';
import { roundsOf } from '../../engine/playCombat';
import ConditionsCard from '../play/ConditionsCard';
import EffectsCard from '../play/EffectsCard';
import SelectorPanel from '../../selector/SelectorPanel';
import environmentEntity, { noteOf } from '../../selector/entities/environment';
import effectSourceEntity from '../../selector/entities/effectSource';
import { showDetailPopup } from '../common/detailPopup';
import { ask } from '../common/dialog';
import { useData } from '../../data/dataContext';
import sheetStyles from './CreatureSheet.module.css';
import useMediaQuery from '../../hooks/useMediaQuery';
import { WIDE_QUERY } from '../../breakpoints';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import styles from './ScenePlay.module.css';

/** Os passos do relógio da cena no tile Time. */
const CLOCK_STEPS = [
  { label: '+1 minute', seconds: 60 },
  { label: '+10 minutes', seconds: 600 },
  { label: '+1 hour', seconds: 3600 },
  { label: '+8 hours', seconds: 28800 },
];

const fmt = (n) => Number(n).toLocaleString('en-US');

/**
 * A cena em Play.
 * @param {{ scene: object, play: object, cast: object, actions: object, onOpen: (group: object) => void }} props
 */
export default function ScenePlayView({ scene, play, cast, actions, onOpen }) {
  const wide = useMediaQuery(WIDE_QUERY);
  const { db } = useData();
  const [tab, setTab] = useState(null);
  const [picker, setPicker] = useState(null);
  const [peek, setPeek] = useState(null);
  const [seenCombat, setSeenCombat] = useState(false);
  const [scrollSignal, setScrollSignal] = useState(0);
  const { state } = play;
  const carry = useNpcCarry({ scene, groups: cast.groups });
  const combatOn = !!state?.combat.on;
  if (combatOn !== seenCombat) {
    setSeenCombat(combatOn);
    if (combatOn) {
      setTab('Turn');
      setScrollSignal((n) => n + 1);
    }
  }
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
  const foes = creatures.filter((g) => isFoe(state, g));
  const people = peopleOf(state, cast.groups);
  const members = foes.flatMap((g) => g.members.map((m) => memberView(state, m, g.max)));
  const alive = members.filter((v) => !v.down).length;
  const xp = foes.reduce((s, g) => s + (g.xp ?? 0) * g.members.length, 0);
  const moods = ['friendly', 'indifferent', 'hostile']
    .map((a) => [a, people.filter((g) => groupAttitude(state, g) === a).length])
    .filter(([, n]) => n)
    .map(([a, n]) => `${n} ${a}`)
    .join(' · ');
  const players = cast.groups.filter((g) => g.kind === 'player');
  const items = scene.items.reduce((s, i) => s + (i.quantity ?? 1), 0);
  const secrets = scene.secrets ?? [];
  const tally = secretTally(state, secrets);
  const hazards = scene.hazards ?? [];
  const armed = hazards.filter((h) => !hazardState(state, h.id)?.disarmed).length;
  /** O texto de uma armadilha do dado, aberto no toque, ou null. */
  const readHazard = (h) => {
    const raw = h.ref ? trapHazardEntity.list(db).find((x) => x.name === h.ref.name && x.source === h.ref.source) : null;
    return raw ? () => showDetailPopup({ entity: trapHazardEntity, raw, db }) : null;
  };
  /** Notar ou desarmar: os totais contra a CD, ou na hora quando desarmar não pede teste. */
  const hazardCheck = async (h, what) => {
    const rule = what === 'spot' ? h.spot : h.disarm;
    const r = rule ? await askHazardCheck({ hazard: h, what, players }) : { outcome: 'pass', by: [], checks: [] };
    if (r) play.record(hazardCheckEvent({ state, hazard: h, what, ...r }));
  };
  const combat = state.combat.on;
  const list = combat ? [...actions.order, ...cast.groups.filter((g) => state.initiative[g.id] == null)] : cast.groups;
  /** O estado de outra cena que um NPC desta ainda não tem (o membro daqui descansado). */
  const carryOf = (g) => (g.kind === 'npc' ? g.members.map((m) => ({ m, c: carry[m] })).filter(({ m, c }) => c && isFresh(memberOf(state, m))) : []);
  const carryOver = (g, m, c) => play.record(carryOverEvent({ state, member: m, name: g.name, max: g.max, from: { scene: c.scene, state: c.state } }));
  const isDown = (g) => g.members.length > 0 && g.members.every((m) => memberView(state, m, g.max).down);
  const pick = (g) => (g.kind === 'player' ? actions.openPlayer(g) : onOpen(g));
  const tabs = [...(combat ? ['Turn'] : []), ...(people.length || secrets.length || hazards.length ? ['Scene'] : []), 'Combatants', 'Setting', ...(wide ? [] : ['History']), 'Treasure'];
  const marks = sceneOf(state);
  const conditionIds = Object.fromEntries(Object.keys(marks.conditions).map((id) => [id, 1]));
  /** Um efeito da cena pelo nome e as rodadas (o efeito próprio só com o nome). */
  const addEffect = (name, rounds = null) => play.record(sceneEffectEvent({ name, on: true, rounds, combat: state.combat, clock: sceneClock(state) }));
  const light = sceneLight(state);
  const lightRule = LIGHTS.find((l) => l.value === light)?.condition;
  const vision = ['Heavily Obscured', 'Lightly Obscured'].find((n) => Object.values(marks.conditions).some((c) => c.name === n)) ?? null;
  const timed = marks.effects.map((e) => ({ e, left: effectLeft(state, e) })).filter((x) => x.left);
  /** Avança o relógio da cena (fora do combate). */
  const passTime = (seconds) => play.record(clockEvent({ state, seconds }));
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
  const shown = tabs.includes(tab) ? tab : tabs.find((t) => t !== 'Turn');
  const order = actions.order;
  const turnIndex = Math.max(0, order.findIndex((u) => u.id === state.combat.turn));
  const waiting = combat
    ? cast.groups.filter((g) => state.initiative[g.id] == null && !order.some((u) => u.groupId === g.id)
      && (g.kind === 'player' || g.members.some((m) => !memberView(state, m, g.max).down)))
    : [];
  const turnKey = `${state.combat.round}|${state.combat.turn}`;
  const peekIndex = peek && peek.turn === turnKey ? peek.index : null;
  const turnShown = peekIndex ?? turnIndex;
  const showIndex = (i) => setPeek(i === turnIndex ? null : { index: i, turn: turnKey });
  const reminders = combat ? actions.reminders().map((x) => ({
    key: x.key,
    label: x.label,
    onClick: x.kind === 'concentration' ? () => actions.concentrationSave(x.member, x.dc)
      : x.kind === 'repeat' ? () => actions.rollRepeatSave(x.member, x.effect, x.name)
        : () => {
          setTab('Turn');
          showIndex(order.findIndex((u) => u.id === x.unit.id));
        },
  })) : [];
  /** End combat e, depois do resumo, a aba Treasure quando o mestre pede. */
  const endCombat = async () => {
    if ((await actions.endCombat()) !== 'treasure') return;
    setTab('Treasure');
    setScrollSignal((k) => k + 1);
  };
  const back = combat && shown === 'Turn' && peekIndex != null && order[turnIndex]
    ? { label: `Back to ${order[turnIndex].name}`, onClick: () => setPeek(null) }
    : null;

  const main = (
    <div className={styles.main}>
      <div className={`${sheet.tiles} ${tiles.playTiles}`} data-tour={TUT.SCENE_TILES}>
        <ExpandTile value={players.length} label="Players" title="Who is at the table">
          {players.length ? players.map((p) => (
            <div className={sheet.breakRow} key={p.id}>
              <span className={sheet.bName}>{p.name}</span>
              <span className={sheet.bVal}>{state.initiative[p.id] ?? ''}</span>
            </div>
          )) : <p className={sheet.emptyNote}>Add players in the Party tab.</p>}
        </ExpandTile>
        {people.length > 0 && (
          <ExpandTile value={people.length} label="People" note={moods || null} title="Who is here and how they feel">
            {people.map((g) => (
              <div className={sheet.breakRow} key={g.id}>
                <span className={sheet.bName}>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
                <span className={sheet.bVal}>{groupAttitude(state, g)}</span>
              </div>
            ))}
          </ExpandTile>
        )}
        {secrets.length > 0 && (
          <ExpandTile value={`${tally.found} of ${tally.total}`} label="Secrets" title="The clues found so far">
            {secrets.map((x) => (
              <div className={sheet.breakRow} key={x.id}>
                <span className={sheet.bName}>{snippet(x.text, 32)}</span>
                <span className={sheet.bVal}>{secretFound(state, x.id) ? 'found' : ''}</span>
              </div>
            ))}
          </ExpandTile>
        )}
        {hazards.length > 0 && (
          <ExpandTile value={`${armed} of ${hazards.length}`} label="Hazards" title="The traps and hazards still there">
            {hazards.map((h) => (
              <div className={sheet.breakRow} key={h.id}>
                <span className={sheet.bName}>{h.name || 'A trap'}</span>
                <span className={sheet.bVal}>{hazardStatus(state, h)}</span>
              </div>
            ))}
          </ExpandTile>
        )}
        {(foes.length > 0 || combat) && (
        <ExpandTile value={cast.loading ? '…' : `${alive} of ${members.length}`} label="Foes" note={xp ? `${fmt(xp)} XP` : null} title="The hostile creatures still standing">
          {foes.length ? foes.map((g) => (
            <div className={sheet.breakRow} key={g.id}>
              <span className={sheet.bName}>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
              <span className={sheet.bVal}>{g.members.filter((m) => memberView(state, m, g.max).down).length ? `${g.members.filter((m) => memberView(state, m, g.max).down).length} down` : ''}</span>
            </div>
          )) : <p className={sheet.emptyNote}>Nobody hostile right now.</p>}
        </ExpandTile>
        )}
        {items > 0 && (
        <ExpandTile value={items} label="Treasure" title="What can be found here">
          {scene.items.length ? scene.items.map((it, i) => (
            <div className={sheet.breakRow} key={`${it.name}-${i}`}>
              <span className={sheet.bName}>{it.name}</span>
              <span className={sheet.bVal}>{(it.quantity ?? 1) > 1 ? `x${it.quantity}` : ''}</span>
            </div>
          )) : <p className={sheet.emptyNote}>Add treasure in Build.</p>}
        </ExpandTile>
        )}
        <ExpandTile value={LIGHTS.find((l) => l.value === light)?.label} label="Light" note={vision} title="The light in the scene">
          <div className={tiles.acts}>
            <ChoiceChips
              options={LIGHTS.map((l) => ({ value: l.value, label: l.label }))}
              value={light}
              onChange={(v) => v !== light && play.record(lightEvent({ state, light: v, note: noteOf(LIGHTS.find((l) => l.value === v)?.condition) }))}
              clearable={false}
              ariaLabel="Light in the scene"
            />
            <p className={sheet.emptyNote}>{lightRule ? noteOf(lightRule) : 'Everyone sees normally.'}{vision ? ` ${vision}: ${noteOf(vision)}.` : ''}</p>
          </div>
        </ExpandTile>
        <ExpandTile value={fmtClock(sceneClock(state))} label="Time" note={combat ? `round ${state.combat.round}` : null} title="How long the scene has run">
          <div className={tiles.acts}>
            {CLOCK_STEPS.map((c) => (
              <ActButton key={c.seconds} icon="history" label={c.label} onClick={() => passTime(c.seconds)} disabled={combat} title={combat ? 'In combat the time runs by rounds' : `${c.label} passes`} />
            ))}
          </div>
          {timed.map(({ e, left }) => (
            <div className={sheet.breakRow} key={e.label}>
              <span className={sheet.bName}>{e.label}</span>
              <span className={sheet.bVal}>{left.rounds != null ? `${left.rounds} rd left` : `${fmtClock(left.seconds)} left`}</span>
            </div>
          ))}
        </ExpandTile>
        {combat ? (
          <ExpandTile value={actions.current ? state.initiative[actions.current.id] : '-'} label={`${actions.current?.name ?? 'Initiative'} · round ${state.combat.round}`} title="The turn">
            <div className={tiles.acts}>
              <ActButton icon="nextTurn" label="Next turn" onClick={actions.nextTurn} />
              <ActButton icon="endCombat" tone="hurt" label="End combat" onClick={endCombat} />
            </div>
          </ExpandTile>
        ) : foes.length > 0 && (
          <RollTile value="d20" label="Roll initiative" title="Roll initiative and start combat" onRoll={actions.startCombat} />
        )}
      </div>

      {combat && shown !== 'Turn' && (
        <InitiativeStrip order={actions.order} state={state} turn={state.combat.turn} isDown={isDown} onPick={pick} />
      )}

      <div className={sheetStyles.pair} data-tour={TUT.SCENE_MARKS}>
        <ConditionsCard
          title="Scene conditions"
          conditions={conditionIds}
          concentration={null}
          combat={null}
          levels={false}
          nameOf={(id) => marks.conditions[id]?.name ?? id}
          noteOf={(id) => noteOf(marks.conditions[id]?.name)}
          onAdd={() => setPicker('condition')}
          onSet={(id, level) => !level && play.record(sceneConditionEvent({ name: marks.conditions[id]?.name ?? id, on: false }))}
          onInfo={(id) => {
            const c = environmentEntity.list(db).find((x) => x.name === marks.conditions[id]?.name);
            if (c) showDetailPopup({ entity: environmentEntity, raw: c, db });
          }}
        />
        <EffectsCard
          title="Scene effects"
          modifiers={marks.effects.map((e) => ({ ...e, id: e.label }))}
          combat={state.combat.on ? state.combat : null}
          onAdd={() => setPicker('effect')}
          onAddCustom={addCustomEffect}
          onRemove={(name) => play.record(sceneEffectEvent({ name, on: false }))}
        />
      </div>

      <TabBar items={tabs.map((t) => ({ id: t, label: t, tour: t === 'History' ? TUT.SCENE_LOG : undefined }))} active={shown} onChange={setTab} ariaLabel="Scene sections" stick dock scrollSignal={scrollSignal} />

      <div className={styles.panel}>
        {shown === 'Turn' && (
          <TurnTab
            order={order}
            index={turnShown}
            onIndex={showIndex}
            turnIndex={turnIndex}
            waiting={waiting}
            cast={cast}
            play={play}
            actions={actions}
            isDown={isDown}
          />
        )}
        {shown === 'Scene' && (
          <div className={adv.stack}>
            {people.length > 0 && (
              <ScenePeople
                people={people}
                state={state}
                combat={combat}
                onAttitude={(g, value) => play.record(attitudeEvent({ state, group: g, value }))}
                onOpen={onOpen}
                onRollInitiative={actions.startCombat}
                failedOf={(g) => influenceFailures(play.doc, g)}
                onInfluence={async (g) => {
                  const r = await askInfluence({ group: g, attitude: groupAttitude(state, g), players, dc: influenceDc(g.raw), failed: influenceFailures(play.doc, g) });
                  if (r) play.record(influenceEvent({ group: g, ...r }));
                }}
              />
            )}
            {secrets.length > 0 && (
              <SceneSecrets
                secrets={secrets}
                groups={cast.groups}
                state={state}
                onCheck={async (x) => {
                  const r = await askSecret({ secret: x, players });
                  if (r) play.record(secretEvent({ secret: x, ...r }));
                }}
                onReveal={(x, fromName) => play.record(secretEvent({ secret: x, outcome: 'found', fromName }))}
                onHide={(x) => play.record(secretEvent({ secret: x, outcome: 'hidden' }))}
              />
            )}
            {hazards.length > 0 && (
              <SceneHazards
                hazards={hazards}
                state={state}
                onRead={readHazard}
                onSpot={(h) => hazardCheck(h, 'spot')}
                onDisarm={(h) => hazardCheck(h, 'disarm')}
                onTrigger={(h, quick) => actions.triggerHazard(h, quick)}
                onReset={(h) => play.record(hazardResetEvent({ hazard: h }))}
              />
            )}
          </div>
        )}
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
                        {g.kind !== 'player' && !isFoe(state, g) && <Tag tone="success">{groupAttitude(state, g)}</Tag>}
                        {g.id === state.combat.turn && <Tag tone="accent">Turn</Tag>}
                      </span>
                      {g.kind === 'player'
                        ? <span className={styles.muted}>Tap to log what they did{combat ? ' or set the initiative' : ''}</span>
                        : <HpLine group={g} state={state} />}
                    </span>
                    {g.ac != null && <span className={styles.ac}>AC {g.ac}</span>}
                  </button>
                  {combat && state.initiative[g.id] == null && (g.kind === 'player' || g.members.some((m) => !memberView(state, m, g.max).down)) && (
                    <div className={styles.rowActions}>
                      <span className={styles.muted}>Not in the initiative order</span>
                      <Button size="sm" variant="primary" onClick={() => actions.joinCombat(g)}>Join combat</Button>
                    </div>
                  )}
                  {carryOf(g).map(({ m, c }) => {
                    const v = memberView({ ...state, members: { [m]: c.state } }, m, g.max);
                    return (
                      <div key={m} className={styles.rowActions}>
                        <span className={styles.muted}>{`In ${c.scene}: ${v.down ? 'down' : `${v.current}/${v.max}`}${c.state.conditions.length ? `, ${c.state.conditions.join(', ')}` : ''}`}</span>
                        <Button size="sm" onClick={() => carryOver(g, m, c)} title={`Bring ${g.name} as they were in ${c.scene}`}>Carry over</Button>
                      </div>
                    );
                  })}
                </li>
              ))}
            </ul>
          ) : <p className={styles.muted}>Nobody in this scene yet. Add players in the Party tab and creatures in the Cast of the scene (Build).</p>
        )}
        {shown === 'History' && <SceneLog play={play} actions={actions} />}
        {shown === 'Setting' && <SettingTab scene={scene} play />}
        {shown === 'Treasure' && <TreasureTab scene={scene} play />}
        {!combat && shown === 'Combatants' && list.length > 0 && (
          <Button onPage variant="primary" onClick={actions.startCombat} disabled={cast.loading}>Roll initiative</Button>
        )}
      </div>

      {combat && !wide && <TurnFloat round={state.combat.round} onNextTurn={actions.nextTurn} onEndCombat={endCombat} back={back} reminders={reminders} dataTour={TUT.SCENE_TURN_POD} />}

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
        <SceneLog play={play} actions={actions} foot={combat ? <TurnDock onNextTurn={actions.nextTurn} onEndCombat={endCombat} back={back} reminders={reminders} dataTour={TUT.SCENE_TURN_POD} /> : null} />
      </aside>
    </div>
  );
}
