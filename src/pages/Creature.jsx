// =============================================================================
// Creature: a página de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas portas para a mesma ficha (CreatureSheet):
//   - FORA de uma cena: `/adventure/:id/creature/:kind/:ref` (Build) e `/adventure/:id/play/creature/:kind/:ref`
//     (Play), abertas pelas abas NPCs e Monsters. `kind` é `npc` (o `ref` é o id do NPC) ou `monster`
//     (o `ref` é "Nome|Fonte"). Em Build (M5), as abas Edit (CreatureEditor: o patch do bloco) e Stat block
//     (o bloco já mudado) e, no NPC, o nome; em Play, a ficha com o log só na memória (o mestre testa).
//     Um NPC da campanha abre também por `/campaign/:id/creature/npc/:ref` (e `/play/`), sem aventura (DDL-0454).
//   - DENTRO de uma cena (M4): `/adventure/:id/play/scene/:sid/c/:gid`, aberta pelos combatentes da cena.
//     O grupo `gid` (engine/sceneState) com o estado salvo da cena; durante o combate, o pod "Back to combat" leva à
//     página de combate (DDL-0407); o Build leva ao bloco da criatura.
//   A partir de 1140 px o log fica numa coluna ao lado, como o histórico da ficha.
//
// FUNÇÕES
//   Creature(): a página. Por dentro: changeNpc e changeMonster (os campos do NPC e os do monstro nesta aventura), subject (quem
//     está na página, com a imagem dele), pickImage, identity (o IdentityBlock: a imagem dos dois e o nome do NPC, DDL-0372, DDL-0450), savePatch (o patch, gravado 400 ms depois),
//     switchMode.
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
import AppMenu from '../components/common/AppMenu';
import CreatureEditor from '../components/adventures/CreatureEditor';
import IdentityBlock from '../components/builder/IdentityBlock';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import CreatureSheet from '../components/adventures/CreatureSheet';
import TabBar from '../components/common/TabBar';
import SceneLog from '../components/adventures/SceneLog';
import PreviewLayer from '../components/common/PreviewLayer';
import { showStatBlock } from '../components/adventures/sceneDialogs';
import { CombatBar, CombatReturn } from '../components/play/CombatControls';
import { creatureArt, pickCreature, statBlockEntries } from '../selector/entities/creature';
import { getScene, listCampaignNpcs, listNpcs, saveNpc } from '../data/adventureRepo';
import { applyCreaturePatch, patchFor, withMonsterFields, withMonsterPatch } from '../engine/creaturePatch';
import useBestiary from '../hooks/useBestiary';
import useArtViewer from '../hooks/useArtViewer';
import useMediaQuery from '../hooks/useMediaQuery';
import useSceneActions from '../hooks/useSceneActions';
import SceneOverlays from '../components/adventures/SceneOverlays';
import useSceneCast, { soloCast } from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { WIDE_QUERY } from '../breakpoints';
import useTabSwipe from '../hooks/useTabSwipe';
import styles from './Adventure.module.css';
import scenePlay from '../components/adventures/ScenePlay.module.css';
import PageLoading from '../components/common/PageLoading';
import useWaiting from '../hooks/useWaiting';

const BUILD_TABS = ['Edit', 'Stat block'];

const EMPTY = {};

export default function Creature() {
  const { id, kind, ref, sid, gid } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const inScene = !!sid;
  const inCampaign = pathname.startsWith('/campaign/');
  const root = `/${inCampaign ? 'campaign' : 'adventure'}/${id}`;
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [buildTab, setBuildTab] = useState('Edit');
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(BUILD_TABS, buildTab, setBuildTab);
  const timer = useRef(null);
  const fileRef = useRef(null);
  const pendingSave = useRef(null);
  const showArt = useArtViewer();

  useEffect(() => () => {
    clearTimeout(timer.current);
    pendingSave.current?.();
  }, []);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    let live = true;
    (inCampaign ? listCampaignNpcs(id) : listNpcs(id)).then((list) => live && setNpcs(list));
    if (sid) getScene(sid).then((s) => live && setScene(s));
    return () => {
      live = false;
    };
  }, [id, sid, inCampaign]);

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
  const img = kind === 'npc' ? npc?.img : adventure?.monsters.find((m) => m.name === target?.name && m.source === target?.source)?.img;
  const notes = kind === 'npc' ? npc?.notes : adventure?.monsters.find((m) => m.name === target?.name && m.source === target?.source)?.notes;
  const solo = soloCast(raw, name, img, notes);
  const cast = inScene ? sceneCast : solo;
  const doc = useScenePlay(inScene ? sid : null);
  const actions = useSceneActions({ play: doc, cast });
  const wait = useWaiting(bestiary.loading || npcs === undefined || (inScene && (scene === undefined || !loaded || !doc.state)));

  if (!experimental) return <Navigate to="/" replace />;
  if (kind === 'npc' && npc === null) return <Navigate to={root} replace />;
  if (inScene && scene === null) return <Navigate to={root} replace />;

  const unitId = inScene ? decodeURIComponent(gid ?? '') : 'solo';
  const groupId = cast.byId.has(unitId) ? unitId : unitId.replace(/#\d+$/, '');
  const group = cast.byId.get(groupId) ?? null;
  const memberAt = group ? Math.max(0, group.members.indexOf(unitId)) : 0;
  const waiting = wait.on;

  const changeNpc = async (target, change) => {
    const next = { ...(npcs.find((n) => n.id === target.id) ?? target), ...change };
    setNpcs(npcs.map((n) => (n.id === next.id ? next : n)));
    await saveNpc(next);
  };
  const changeMonster = (monster, change) => {
    const adv = useAdventureStore.getState().getById(id);
    if (adv) return useAdventureStore.getState().save({ ...adv, monsters: withMonsterFields(adv, monster, change) });
    return null;
  };
  /** Quem está na página: o NPC ou o monstro, com a imagem dele e o jeito de mudá-la. */
  const subject = (() => {
    const kindNow = inScene ? group?.kind : kind;
    if (kindNow === 'npc') {
      const who = inScene ? npcs?.find((n) => n.id === group.npcId) : npc;
      return who && { ...who, change: (c) => changeNpc(who, c) };
    }
    const who = inScene ? group?.ref : target;
    const kept = who && adventure?.monsters.find((m) => m.name === who.name && m.source === who.source);
    return who && { id: `${who.name}|${who.source}`, name: who.name, img: kept?.img ?? null, hideArt: !!kept?.hideArt, change: (c) => changeMonster(who, c) };
  })();
  const block = inScene ? group?.raw : raw;
  const art = creatureArt(block, subject?.img);
  const pickImage = () =>
    showImageSource({
      title: subject.img ? 'Change picture' : 'Add a picture',
      onUpload: () => fileRef.current?.click(),
      onUseUrl: async (text) => subject.change({ img: (await portraitFromText(text)).portrait ?? null }),
      onImage: async (file) => subject.change({ img: await fileToPortrait(file).catch(() => subject.img) }),
      ...(subject.img ? { onRemove: () => subject.change({ img: null }) } : {}),
    });
  const identity = subject ? {
    name: subject.name,
    ...(group?.kind === 'npc' || kind === 'npc' ? { onName: (next) => subject.change({ name: next }), placeholder: 'Unnamed NPC', nameLabel: 'NPC name' } : {}),
    image: art.src,
    icon: art.icon,
    imageAlt: 'Picture',
    imageTitle: art.src ? 'View picture' : 'Add a picture',
    onImage: art.src
      ? () => showArt(block, {
        img: subject.img,
        name: subject.name,
        actions: [
          { label: subject.img ? 'Change' : 'Use another', onClick: pickImage },
          ...(subject.img ? [{ label: 'Remove', tone: 'danger', onClick: () => subject.change({ img: null }) }] : []),
          { label: subject.hideArt ? 'Stop hiding it' : 'Hide it from players', onClick: () => subject.change({ hideArt: !subject.hideArt }) },
        ],
      })
      : pickImage,
  } : {};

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
    if (!inScene) return `${root}/creature/${kind}/${ref}`;
    if (group?.kind === 'npc') return `${root}/creature/npc/${group.npcId}`;
    return `${root}/creature/monster/${encodeURIComponent(`${group?.ref?.name}|${group?.ref?.source}`)}`;
  };
  const switchMode = (next) => {
    if (next === 'play' && !inScene) navigate(`${root}/play/creature/${kind}/${ref}`, { replace: true });
    if (next !== 'play') navigate(buildPath(), { replace: !inScene });
  };
  const back = inScene ? `${root}/play/scene/${sid}` : root;

  const state = doc.state;
  const combat = inScene && state?.combat.on;
  const sheet = group?.stats && state ? (
    <CreatureSheet
      key={unitId}
      initialMember={memberAt}
      group={group}
      play={doc}
      actions={actions}
      identity={identity}
    />
  ) : null;

  return (
    <div className={`${styles.page} ${play && wide ? styles.pageWide : ''} motion-page`}>
      <header className={styles.top}>
        <BackButton to={back} label={inScene ? 'scene' : inCampaign ? 'campaign' : 'adventure'} />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} />
        </div>
        <AppMenu subject={group?.name ?? ''} items={block ? [{ label: 'Full stat block', onClick: () => showStatBlock(block) }] : []} />
      </header>

      {waiting && <PageLoading wait={wait} shape="sheet" top={false} portrait={false} stats={play} cards={play ? 1 : 0} tiles={play ? 4 : 0} side={play && wide} label="Loading the creature…" />}
      {!waiting && !group?.stats && !(!play && raw) && (
        <p className={styles.muted}>This creature is not in the current game data. Change the source in Settings, or pick another stat block.</p>
      )}

      {!waiting && play && sheet && (wide ? (
        <div className={scenePlay.columns}>
          <div className={scenePlay.main}>{sheet}</div>
          <aside className={scenePlay.side}>
            <SceneLog play={doc} actions={actions} boxed />
          </aside>
        </div>
      ) : sheet)}
      {!waiting && play && sheet && !wide && (
        <CombatBar
          quiet
          onHistory={() => setHistoryOpen(true)}
          undo={{ onUndo: doc.undo, onRedo: doc.redo, canUndo: doc.canUndo, canRedo: doc.canRedo, last: doc.doc?.events[doc.doc.cursor - 1]?.label, next: doc.doc?.events[doc.doc.cursor]?.label }}
        />
      )}
      {!wide && historyOpen && (
        <PreviewLayer quiet drawer side fill maxWidth={380} title="History" onClose={() => setHistoryOpen(false)}>
          <SceneLog play={doc} actions={actions} title={null} boxed />
        </PreviewLayer>
      )}
      {combat && <CombatReturn round={state.combat.round} label="Back to the combat" onClick={() => navigate(`${root}/play/scene/${sid}/combat`)} />}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) subject?.change({ img: await fileToPortrait(file).catch(() => subject.img) });
        }}
      />

      {!waiting && raw && !play && (
        <>
          <IdentityBlock
            {...identity}
            sub={kind === 'npc' ? (npc?.block ? 'Custom stat block' : `${raw.name} · ${raw.source}`) : raw.source}
          />
          <TabBar items={BUILD_TABS.map((t) => ({ id: t, label: t }))} active={buildTab} onChange={openTab} ariaLabel="Creature sections" stick dock className={styles.tabBar} />
          <div ref={tabsRef}>
            <div key={buildTab} className={`${styles.panel} ${tabSlide}`}>
              {buildTab === 'Edit' && <CreatureEditor raw={base} patch={patch} onChange={savePatch} />}
              {buildTab === 'Stat block' && <EntryContent entries={statBlockEntries(raw, { vitals: true })} />}
            </div>
          </div>
        </>
      )}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
