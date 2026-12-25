// =============================================================================
// ScenePlayView: a cena em Play, a página de jogo do mestre (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O corpo da página da cena em Play (DM-DESIGN-PROPOSAL §4.2), no desenho da página de jogo do
//   jogador:
//   - os tiles (SceneTiles, DDL-0405): Focus, XP dos hostis (com "Roll initiative") e Light; no foco Combat, o tile Roll
//     initiative (DDL-0411);
//   - os cards (SceneCards, DDL-0414): Secrets, Hazards e Treasure quando a cena tem, no desenho de Conditions e Effects e
//     na mesma grade deles; cada linha abre a janela do que ela é; Hazards sempre, mesmo vazio, com o seletor de
//     armadilhas que grava na cena (`onAddHazard`, DDL-0416);
//   - durante o combate, o pod "Back to combat" (CombatReturn), que leva à página de combate (pages/Combat.jsx, DDL-0407),
//     e o mesmo botão no topo da aba Combatants;
//   - os cards Scene conditions (a luz, a visão, o terreno, um perigo do ambiente, pela entity environment) e Scene
//     effects (uma magia ou um efeito próprio, com rodadas em combate), os cards do jogador sobre a cena (DDL-0381), na
//     grade dos cards: dois por linha quando cabem, e o último de um número ímpar na linha inteira (`.cards`, DDL-0414);
//   - as abas Scene (com gente que não é inimiga, a seção People do ScenePeople, DDL-0397, ou com segredos, a seção
//     Secrets do SceneSecrets e o tile "x of y found", DDL-0399, ou com armadilhas, a seção Hazards do SceneHazards
//     e o tile "x of y" das que ainda estão lá, DDL-0400) | Combatants | Setting |
//     History | Treasure; no cartão de cada pessoa, o "Influence" abre o askInfluence e grava o influenceEvent (DDL-0398)
//     (o Setting, o texto para ler e as DM notes, é o SettingTab do
//     Build só para ler; antes era um card sempre aberto que empurrava tudo para baixo, DDL-0393); a partir de 1140 px o histórico sai das abas e vira a coluna ao
//     lado, como o histórico da ficha. O combate em si mora na página de combate (a aba Turn saiu, DDL-0407).
//   Tocar num monstro ou NPC abre a ficha da criatura dentro da cena; num jogador, o painel curto.
//
// FUNÇÕES
//   ScenePlayView(props): o corpo; por dentro, addEffect(name, rounds) e addCustomEffect() (os efeitos da cena),
//     carryOf(g) e carryOver(g, m, c) (o estado de um NPC trazido de outra cena), startCombat() (rola a iniciativa e
//     abre a página de combate), readHazard(h) (o texto de uma armadilha do dado), hazardCheck(h, what) (notar ou desarmar, DDL-0400);
//     secretActions e hazardActions: o que se faz com um segredo e com uma armadilha, da seção da aba Scene e da janela
//     do tile (os mesmos handlers nos dois lugares, DDL-0405).
//   O PV em linha (HpLine) vem do ScenePeople.
//
// DECISÕES E ARMADILHAS
//   - O estado é o do documento de jogo da cena (useScenePlay); nada aqui muda a cena em Build.
//   - A aba inicial é `initialTab` (a Treasure pedida no resumo do fim do combate, DDL-0407), senão a primeira que existe
//     (Scene se houver gente, senão Combatants), ou Combatants numa cena com foco em combate (DDL-0405). A atitude não mexe na ordem de iniciativa: todos rolam, aliado também.
//   - Antes do combate a lista segue o elenco; durante, a ordem de iniciativa (o empate pelo bônus).
//   - Um grupo sem bloco na fonte atual aparece com o aviso, sem PV.
//   - As condições e os efeitos da cena são marcas sem conta (quem está dentro é posição); o efeito na criatura é o
//     "Add effect" da ficha dela. Os dois cards ficam lado a lado no desktop (o `.pair` da ficha da criatura).
//   - Reforços e troca de fase (DDL-0384): durante o combate, um grupo fora da ordem (deixado de fora no começo, ou
//     posto no elenco depois) tem "Join combat" logo abaixo da linha dele (actions.joinCombat).
//   - Um NPC desta cena ainda descansado que ficou ferido, caído ou com condição em outra cena da aventura mostra como
//     ficou lá e "Carry over" (useNpcCarry, carryOverEvent): nada muda sem o toque do mestre.
//   - O combate (DDL-0407): "Roll initiative" confirmado abre a página de combate (`onCombat`); sair dela não acaba o
//     combate, e a cena mostra o pod "Back to combat" com a rodada. A vez, o Next turn, os lembretes fora da vez e o End
//     combat ficam só lá.
//   - Light (DDL-0401) sempre aparece: a luz troca as condições Dim Light e Darkness da cena (Bright é nenhuma das duas) e
//     lembra a visão obscurecida. O relógio da cena anda pelos rounds no fim do combate, e um efeito da cena posto fora
//     do combate com rounds vira tempo nele (10 rounds = 1 minuto); o tile Time, que o avançava à mão, saiu (DDL-0405).
//   - O tour `scene-play` (com o log e o elenco carregados) começa aqui; o `scene-combat`, na página de combate.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import Button from '../common/Button';
import TabBar from '../common/TabBar';
import Tag from '../common/Tag';
import SeatLine from '../session/SeatLine';
import { useSeats } from '../../store/sessionStore';
import { CombatReturn } from '../play/CombatControls';
import SceneTiles, { SceneCards } from './SceneTiles';
import SceneLog from './SceneLog';
import { SettingTab, TreasureTab } from './SceneTabs';
import ScenePeople, { HpLine } from './ScenePeople';
import SceneSecrets from './SceneSecrets';
import SceneHazards from './SceneHazards';
import trapHazardEntity from '../../selector/entities/trapHazard';
import { hazardRules } from '../../engine/hazards';
import { createHazard } from '../../schema/adventure';
import adv from './AdventureTabs.module.css';
import {
  attitudeEvent, carryOverEvent, groupAttitude, influenceDc, influenceEvent, influenceFailures, isFoe, isFresh, memberOf, memberView, peopleOf,
  sceneConditionEvent, sceneEffectEvent, sceneOf, secretEvent,
  hazardCheckEvent, hazardResetEvent,
  LIGHTS, lightEvent, sceneClock, sceneLight,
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
import card from '../builder/ProficienciesCard.module.css';
import sheetStyles from './CreatureSheet.module.css';
import useMediaQuery from '../../hooks/useMediaQuery';
import useTabSwipe from '../../hooks/useTabSwipe';
import useListMotion from '../../hooks/useListMotion';
import { WIDE_QUERY } from '../../breakpoints';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import styles from './ScenePlay.module.css';
import page from '../../pages/Adventure.module.css';
import PageLoading from '../common/PageLoading';
import useWaiting from '../../hooks/useWaiting';

/**
 * A cena em Play.
 * @param {{ scene: object, play: object, cast: object, actions: object, onOpen: (group: object) => void, onFocus: (focus: string) => void,
 *   onCombat: () => void, onAddHazard: (hazard: object) => void, initialTab?: string|null }} props
 */
export default function ScenePlayView({ scene, play, cast, actions, onOpen, onFocus, onCombat, onAddHazard, initialTab = null }) {
  const wide = useMediaQuery(WIDE_QUERY);
  const { db } = useData();
  const seats = useSeats();
  const [tab, setTab] = useState(initialTab);
  const [picker, setPicker] = useState(null);
  const { state } = play;
  const wait = useWaiting(!state);
  const carry = useNpcCarry({ scene, groups: cast.groups });
  const ready = !!state && !cast.loading;
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-play'), 400);
    return () => clearTimeout(t);
  }, [ready]);
  const sceneTab = !!state && (peopleOf(state, cast.groups).length > 0 || (scene.secrets ?? []).length > 0 || (scene.hazards ?? []).length > 0);
  const tabs = [...(sceneTab ? ['Scene'] : []), 'Combatants', 'Setting', ...(wide ? [] : ['History']), 'Treasure'];
  const shown = tabs.includes(tab) ? tab : scene.focus === 'combat' ? 'Combatants' : tabs[0];
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(tabs, shown, setTab);
  const listRef = useRef(null);
  useListMotion(listRef);
  if (wait.on) return <PageLoading wait={wait} shape="tiles" n={2} label="Loading the scene…" />;

  const creatures = cast.groups.filter((g) => g.kind !== 'player');
  const foes = creatures.filter((g) => isFoe(state, g));
  const people = peopleOf(state, cast.groups);
  const players = cast.groups.filter((g) => g.kind === 'player');
  const secrets = scene.secrets ?? [];
  const hazards = scene.hazards ?? [];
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
  /** O que se faz com um segredo, pela seção da aba Scene ou pela janela do tile. */
  const secretActions = {
    check: async (x) => {
      const r = await askSecret({ secret: x, players });
      if (r) play.record(secretEvent({ secret: x, ...r }));
    },
    reveal: (x, fromName) => play.record(secretEvent({ secret: x, outcome: 'found', fromName })),
    found: (x) => play.record(secretEvent({ secret: x, outcome: 'found' })),
    hide: (x) => play.record(secretEvent({ secret: x, outcome: 'hidden' })),
  };
  /** O que se faz com uma armadilha, pela seção ou pela janela do tile. */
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
  const isDown = (g) => g.members.length > 0 && g.members.every((m) => memberView(state, m, g.max).down);
  const pick = (g) => (g.kind === 'player' ? actions.openPlayer(g) : onOpen(g));
  /** Rola a iniciativa e, com o combate começado, abre a página de combate. */
  const startCombat = async () => {
    if (await actions.startCombat()) onCombat();
  };
  const marks = sceneOf(state);
  const conditionIds = Object.fromEntries(Object.keys(marks.conditions).map((id) => [id, 1]));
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

  const main = (
    <div className={styles.main}>
      <SceneTiles
        scene={scene}
        state={state}
        foes={foes}
        combat={combat}
        loading={cast.loading}
        onFocus={onFocus}
        onOpen={onOpen}
        onStartCombat={startCombat}
        turnName={actions.current ? (actions.turnMember && actions.current.members.length > 1 ? actions.nameOf(actions.turnMember) : actions.current.name) : null}
        onCombat={onCombat}
        light={light}
        vision={vision}
        onLight={(v) => play.record(lightEvent({ state, light: v, note: noteOf(LIGHTS.find((l) => l.value === v)?.condition) }))}
        dataTour={TUT.SCENE_TILES}
      />

      <div className={`${sheetStyles.pair} ${styles.cards} ${card.side}`} data-tour={TUT.SCENE_MARKS}>
        <SceneCards scene={scene} state={state} db={db} groups={cast.groups} secret={secretActions} hazard={hazardActions} onAddHazard={() => setPicker('hazard')} />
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

      <TabBar items={tabs.map((t) => ({ id: t, label: t, tour: t === 'History' ? TUT.SCENE_LOG : undefined }))} active={shown} onChange={openTab} ariaLabel="Scene sections" stick dock className={page.tabBar} />

      <div ref={tabsRef}>
      <div key={shown} className={`${styles.panel} ${tabSlide}`}>
        {shown === 'Scene' && (
          <div className={adv.stack}>
            {people.length > 0 && (
              <ScenePeople
                people={people}
                state={state}
                combat={combat}
                onAttitude={(g, value) => play.record(attitudeEvent({ state, group: g, value }))}
                onOpen={onOpen}
                onRollInitiative={startCombat}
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
                onCheck={secretActions.check}
                onReveal={secretActions.reveal}
                onHide={secretActions.hide}
              />
            )}
            {hazards.length > 0 && (
              <SceneHazards
                hazards={hazards}
                state={state}
                onRead={hazardActions.read}
                onSpot={hazardActions.spot}
                onDisarm={hazardActions.disarm}
                onTrigger={hazardActions.trigger}
                onReset={hazardActions.reset}
              />
            )}
          </div>
        )}
        {combat && shown === 'Combatants' && (
          <Button onPage variant="primary" onClick={onCombat}>Back to combat</Button>
        )}
        {shown === 'Combatants' && (
          list.length ? (
            <ul ref={listRef} className={styles.combatants} data-tour={TUT.SCENE_COMBATANTS}>
              {list.map((g) => (
                <li key={g.id} data-motion-key={g.id}>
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
                        ? seats[g.characterId] ? <SeatLine seat={seats[g.characterId]} /> : <span className={styles.muted}>Tap to log what they did{combat ? ' or set the initiative' : ''}</span>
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
          ) : <p className={styles.muted}>Nobody in this scene yet. Add players in the Party of the campaign and creatures in the Cast of the scene (Build).</p>
        )}
        {shown === 'History' && <SceneLog play={play} actions={actions} />}
        {shown === 'Setting' && <SettingTab scene={scene} play />}
        {shown === 'Treasure' && <TreasureTab scene={scene} play />}
        {!combat && shown === 'Combatants' && list.length > 0 && (
          <Button onPage variant="primary" onClick={startCombat} disabled={cast.loading}>Roll initiative</Button>
        )}
      </div>
      </div>

      {combat && <CombatReturn round={state.combat.round} label={`Back to the combat in ${scene.name || 'this scene'}`} onClick={onCombat} />}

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
        <SceneLog play={play} actions={actions} boxed />
      </aside>
    </div>
  );
}
