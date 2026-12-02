// =============================================================================
// Creature: a página de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas portas para a mesma ficha (CreatureSheet):
//   - FORA de uma cena: `/adventure/:id/creature/:kind/:ref` (Build) e `/adventure/:id/play/creature/:kind/:ref`
//     (Play), abertas pelas abas NPCs e Monsters. `kind` é `npc` (o `ref` é o id do NPC) ou `monster`
//     (o `ref` é "Nome|Fonte"). Em Build (M5), as abas Edit (CreatureEditor: o patch do bloco) e Stat block
//     (o bloco já mudado) e, no NPC, o nome; em Play, a ficha com o log só na memória (o mestre testa).
//   - DENTRO de uma cena (M4): `/adventure/:id/play/scene/:sid/c/:gid`, aberta pelos combatentes da cena.
//     O grupo `gid` (engine/sceneState) com o estado salvo da cena, a faixa de iniciativa em cima e o
//     pod de turno; o Build leva ao bloco da criatura.
//   A partir de 1140 px o log fica numa coluna ao lado, como o histórico da ficha.
//
// FUNÇÕES
//   Creature(): a página. Por dentro: changeNpc (o nome e o retrato do NPC), pickImage, identityOf (o IdentityBlock
//     do NPC: retrato e nome editáveis nos dois modos, DDL-0372), savePatch (o patch, gravado 400 ms depois),
//     switchMode, pickGroup (a faixa).
//
// DECISÕES E ARMADILHAS
//   - O bloco vem do bestiário da fonte configurada (useBestiary): com o SRD embutido só as criaturas do
//     SRD existem; uma criatura que a fonte não tem mostra o aviso, nunca uma ficha vazia. O NPC feito em branco
//     traz o bloco próprio (`npc.block`, DDL-0377) e não depende do bestiário.
//   - Na cena, o `gid` pode ser um membro separado (`m:Ogre|XMM#2`, DDL-0376): a página abre o grupo dele já nesse
//     membro (`initialMember`).
//   - O modo vem do endereço e fica lembrado como o último do mestre (`setDmMode`, DDL-0393: a aventura não tem
//     Build | Play e abre as criaturas nesse modo); o voltar sobe um nível.
//   - Os hooks rodam sempre (cena ou não): sem `sid`, o useScenePlay vive na memória e o elenco é o
//     de uma criatura só (soloCast).
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0359).
//   - O patch do NPC mora no NPC; o do monstro, na lista de monstros da aventura (withMonsterPatch), que vale
//     em toda cena dela. O do NPC atualiza a lista local na hora (o rename grava o NPC inteiro e não pode
//     levar o patch velho); o do monstro fica num rascunho até a gravação. Sair grava o que esperava.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import EntryContent from '../components/common/EntryContent';
import ModeSwitch from '../components/common/ModeSwitch';
import AdventureMenu from '../components/adventures/AdventureMenu';
import CreatureEditor from '../components/adventures/CreatureEditor';
import IdentityBlock from '../components/builder/IdentityBlock';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import { showImageViewer } from '../store/imageViewerStore';
import CreatureSheet from '../components/adventures/CreatureSheet';
import TabBar from '../components/common/TabBar';
import InitiativeStrip from '../components/adventures/InitiativeStrip';
import SceneLog from '../components/adventures/SceneLog';
import { TurnDock, TurnFloat } from '../components/play/CombatControls';
import { pickCreature, statBlockEntries } from '../selector/entities/creature';
import { getScene, listNpcs, saveNpc } from '../data/adventureRepo';
import { memberView } from '../engine/sceneState';
import { applyCreaturePatch, patchFor, withMonsterPatch } from '../engine/creaturePatch';
import useBestiary from '../hooks/useBestiary';
import useMediaQuery from '../hooks/useMediaQuery';
import useSceneActions from '../hooks/useSceneActions';
import SceneOverlays from '../components/adventures/SceneOverlays';
import useSceneCast, { soloCast } from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { WIDE_QUERY } from '../breakpoints';
import styles from './Adventure.module.css';
import scenePlay from '../components/adventures/ScenePlay.module.css';

const EMPTY = {};

export default function Creature() {
  const { id, kind, ref, sid, gid } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const inScene = !!sid;
  const play = inScene || pathname.includes('/play/');
  const experimental = useSettingsStore((s) => s.experimental);
  const setDmMode = useSettingsStore((s) => s.setDmMode);
  useEffect(() => {
    setDmMode(play ? 'play' : 'build');
  }, [play, setDmMode]);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const bestiary = useBestiary(true);
  const wide = useMediaQuery(WIDE_QUERY);
  const [npcs, setNpcs] = useState(undefined);
  const [scene, setScene] = useState(inScene ? undefined : null);
  const [monsterDraft, setMonsterDraft] = useState(null);
  const [buildTab, setBuildTab] = useState('Edit');
  const timer = useRef(null);
  const fileRef = useRef(null);
  const imageTarget = useRef(null);
  const pendingSave = useRef(null);

  useEffect(() => () => {
    clearTimeout(timer.current);
    pendingSave.current?.();
  }, []);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    let live = true;
    listNpcs(id).then((list) => live && setNpcs(list));
    if (sid) getScene(sid).then((s) => live && setScene(s));
    return () => {
      live = false;
    };
  }, [id, sid]);

  const npc = kind === 'npc' && npcs ? npcs.find((n) => n.id === ref) ?? null : undefined;
  const target = kind === 'npc' ? npc?.creature : kind === 'monster' ? (() => {
    const [name, source] = decodeURIComponent(ref ?? '').split('|');
    return { name, source };
  })() : null;
  const base = inScene ? null
    : npc?.block ? { ...npc.block, name: npc.name || npc.block.name }
      : target && !bestiary.loading ? pickCreature(bestiary.list, target.name, target.source) : null;
  const stored = kind === 'npc' ? npc?.patch : patchFor({ kind: 'monster', ref: target }, adventure);
  const patch = (kind === 'monster' ? monsterDraft : null) ?? stored ?? EMPTY;
  const raw = base ? applyCreaturePatch(base, patch) : null;
  const name = kind === 'npc' ? npc?.name : target?.name;

  const sceneCast = useSceneCast(inScene ? scene : null, inScene ? adventure : null, npcs ?? []);
  const solo = soloCast(raw, name);
  const cast = inScene ? sceneCast : solo;
  const doc = useScenePlay(inScene ? sid : null);
  const actions = useSceneActions({ play: doc, cast });

  if (!experimental) return <Navigate to="/" replace />;
  if (kind === 'npc' && npc === null) return <Navigate to={`/adventure/${id}`} replace />;
  if (inScene && scene === null) return <Navigate to={`/adventure/${id}`} replace />;

  const unitId = inScene ? decodeURIComponent(gid ?? '') : 'solo';
  const groupId = cast.byId.has(unitId) ? unitId : unitId.replace(/#\d+$/, '');
  const group = cast.byId.get(groupId) ?? null;
  const memberAt = group ? Math.max(0, group.members.indexOf(unitId)) : 0;
  const waiting = bestiary.loading || npcs === undefined || (inScene && (scene === undefined || !loaded || !doc.state));

  const changeNpc = async (target, change) => {
    const next = { ...(npcs.find((n) => n.id === target.id) ?? target), ...change };
    setNpcs(npcs.map((n) => (n.id === next.id ? next : n)));
    await saveNpc(next);
  };
  const pickImage = (target) =>
    showImageSource({
      title: target.img ? 'Change portrait' : 'Add a portrait',
      onUpload: () => {
        imageTarget.current = target.id;
        fileRef.current?.click();
      },
      onUseUrl: async (text) => changeNpc(target, { img: (await portraitFromText(text)).portrait ?? null }),
      onImage: async (file) => changeNpc(target, { img: await fileToPortrait(file).catch(() => target.img) }),
      ...(target.img ? { onRemove: () => changeNpc(target, { img: null }) } : {}),
    });
  const identityOf = (target) => (target ? {
    name: target.name,
    onName: (name) => changeNpc(target, { name }),
    placeholder: 'Unnamed NPC',
    nameLabel: 'NPC name',
    image: target.img,
    imageAlt: 'Portrait',
    imageTitle: target.img ? 'View portrait' : 'Add a portrait',
    onImage: target.img
      ? () => showImageViewer([{ src: target.img, alt: target.name }], 0, [
        { label: 'Change', onClick: () => pickImage(target) },
        { label: 'Remove', tone: 'danger', onClick: () => changeNpc(target, { img: null }) },
      ])
      : () => pickImage(target),
  } : {});

  const savePatch = (next) => {
    let write;
    if (kind === 'npc') {
      const updated = { ...npc, patch: next };
      setNpcs(npcs.map((n) => (n.id === updated.id ? updated : n)));
      write = () => saveNpc(updated);
    } else {
      setMonsterDraft(next);
      write = () => {
        const adv = useAdventureStore.getState().adventures.find((a) => a.id === id);
        if (adv) useAdventureStore.getState().save({ ...adv, monsters: withMonsterPatch(adv, target, next) });
      };
    }
    clearTimeout(timer.current);
    pendingSave.current = write;
    timer.current = setTimeout(() => {
      pendingSave.current = null;
      write();
    }, 400);
  };

  const buildPath = () => {
    if (!inScene) return `/adventure/${id}/creature/${kind}/${ref}`;
    if (group?.kind === 'npc') return `/adventure/${id}/creature/npc/${group.npcId}`;
    return `/adventure/${id}/creature/monster/${encodeURIComponent(`${group?.ref?.name}|${group?.ref?.source}`)}`;
  };
  const switchMode = (next) => {
    if (next === 'play' && !inScene) navigate(`/adventure/${id}/play/creature/${kind}/${ref}`, { replace: true });
    if (next !== 'play') navigate(buildPath(), { replace: !inScene });
  };
  const pickGroup = (g) => {
    if (g.kind === 'player') actions.openPlayer(g);
    else if (g.id !== unitId) navigate(`/adventure/${id}/play/scene/${sid}/c/${encodeURIComponent(g.id)}`, { replace: true });
  };
  const back = inScene ? `/adventure/${id}/play/scene/${sid}` : `/adventure/${id}`;

  const state = doc.state;
  const combat = inScene && state?.combat.on;
  const isDown = (g) => g.members.length > 0 && g.members.every((m) => memberView(state, m, g.max).down);
  const strip = combat ? (
    <InitiativeStrip order={actions.order} state={state} turn={state.combat.turn} selected={unitId} isDown={isDown} onPick={pickGroup} />
  ) : null;
  const sheet = group?.stats && state ? (
    <CreatureSheet
      key={unitId}
      initialMember={memberAt}
      group={group}
      play={doc}
      actions={actions}
      top={strip}
      identity={identityOf(inScene ? (group.kind === 'npc' ? npcs?.find((n) => n.id === group.npcId) : null) : npc)}
      history={<SceneLog play={doc} actions={actions} />}
    />
  ) : null;

  return (
    <div className={`${styles.page} ${play && wide ? styles.pageWide : ''} motion-page`}>
      <header className={styles.top}>
        <BackButton to={back} label={inScene ? 'scene' : 'adventure'} />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} />
        </div>
        <AdventureMenu />
      </header>

      {waiting && <p className={styles.muted}>Loading the creature…</p>}
      {!waiting && !group?.stats && !(!play && raw) && (
        <p className={styles.muted}>This creature is not in the current game data. Change the source in Settings, or pick another stat block.</p>
      )}

      {!waiting && play && sheet && (wide ? (
        <div className={scenePlay.columns}>
          <div className={scenePlay.main}>{sheet}</div>
          <aside className={scenePlay.side}>
            <SceneLog play={doc} actions={actions} foot={combat ? <TurnDock onNextTurn={actions.nextTurn} onEndCombat={actions.endCombat} /> : null} />
          </aside>
        </div>
      ) : sheet)}
      {combat && !wide && <TurnFloat round={state.combat.round} onNextTurn={actions.nextTurn} onEndCombat={actions.endCombat} />}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const target = npcs?.find((n) => n.id === imageTarget.current);
          if (file && target) changeNpc(target, { img: await fileToPortrait(file).catch(() => null) });
        }}
      />

      {!waiting && raw && !play && (
        <>
          <IdentityBlock
            {...(kind === 'npc' ? identityOf(npc) : { name: raw.name })}
            sub={kind === 'npc' ? (npc?.block ? 'Custom stat block' : `${raw.name} · ${raw.source}`) : raw.source}
          />
          <TabBar items={['Edit', 'Stat block'].map((t) => ({ id: t, label: t }))} active={buildTab} onChange={setBuildTab} ariaLabel="Creature sections" stick dock />
          <div className={styles.panel}>
            {buildTab === 'Edit' && <CreatureEditor raw={base} patch={patch} onChange={savePatch} />}
            {buildTab === 'Stat block' && <EntryContent entries={statBlockEntries(raw, { vitals: true })} />}
          </div>
        </>
      )}
      <SceneOverlays actions={actions} />
    </div>
  );
}
