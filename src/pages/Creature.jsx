// =============================================================================
// Creature: a página de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas portas para a mesma ficha (CreatureSheet):
//   - FORA de uma cena: `/adventure/:id/creature/:kind/:ref` (Build) e `/adventure/:id/play/creature/:kind/:ref`
//     (Play), abertas pelas abas NPCs e Monsters. `kind` é `npc` (o `ref` é o id do NPC) ou `monster`
//     (o `ref` é "Nome|Fonte"). Em Build, a mesma ficha em que o toque muda
//     (CreatureBuild), com Undo e Redo das mudanças feitas desde que a página abriu; em Play, a ficha com o log só na memória (o mestre testa).
//     Um NPC da campanha abre também por `/campaign/:id/creature/npc/:ref` (e `/play/`), sem aventura.
//   - DENTRO de uma cena (M4): `/adventure/:id/play/scene/:sid/c/:gid`, aberta pelos combatentes da cena.
//     O grupo `gid` (engine/sceneState) com o estado salvo da cena; durante o combate, o pod "Back to combat" leva à
//     página de combate; o Build leva ao bloco da criatura.
//   A partir de 1140 px o log fica numa coluna ao lado; abaixo, no botão do pé com Undo e Redo (CombatBar), como no combate.
//
// FUNÇÕES
//   Creature(): a página. Por dentro: changeNpc e changeMonster (os campos do NPC e os do monstro nesta aventura), subject (quem
//     está na página, com a imagem dele), pickImage, identity (a imagem dos dois e o nome do NPC), savePatch (o patch, gravado 400 ms depois),
//     changeOwn (os campos de uma criatura do mestre), keepCopy, dropOwn, changeMonsterList (guardar uma cópia, apagar, a lista da
//     aventura), different (um membro da cena vira outra criatura), changePatch, stepBack, stepOn (uma mudança, o Undo e o Redo dela),
//     switchMode.
//
// DECISÕES E ARMADILHAS
//   - O bloco vem do bestiário da fonte configurada (useBestiary): com o SRD embutido só as criaturas do
//     SRD existem; uma criatura que a fonte não tem mostra o aviso, nunca uma ficha vazia. O NPC feito em branco
//     traz o bloco próprio (`npc.block`) e não depende do bestiário.
//   - A criatura do mestre (`mine-<id>`) grava o patch, o nome, a imagem e as notas nela mesma, e não na aventura: vale em
//     toda campanha.
//   - Na cena, o `gid` pode ser um membro separado (`m:Ogre|XMM#2`): a página abre o grupo dele já nesse
//     membro (`initialMember`).
//   - O modo vem do endereço e fica lembrado como o último do mestre (`setDmMode`: a aventura não tem
//     Build | Play e abre as criaturas nesse modo); o voltar sobe um nível.
//   - Os hooks rodam sempre (cena ou não): sem `sid`, o useScenePlay vive na memória e o elenco é o
//     de uma criatura só (soloCast).
//   - O patch do NPC mora no NPC; o do monstro, na lista de monstros da aventura (withMonsterPatch), que vale
//     em toda cena dela. O do NPC atualiza a lista local na hora (o rename grava o NPC inteiro e não pode
//     levar o patch velho); o do monstro fica num rascunho até a gravação. Sair grava o que esperava.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Reshape from '../components/common/Reshape';
import TopRow from '../components/common/TopRow';
import ModeSwitch from '../components/common/ModeSwitch';
import AppMenu from '../components/common/AppMenu';
import TableButton from '../components/session/TableButton';
import CreatureBuild from '../components/adventures/CreatureBuild';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import { useData } from '../data/dataContext';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import CreatureSheet from '../components/adventures/CreatureSheet';
import SceneLog from '../components/adventures/SceneLog';
import { undoOf } from '../components/adventures/undoOf';
import { showStatBlock } from '../components/adventures/sceneDialogs';
import { CombatBar, CombatReturn } from '../components/play/CombatControls';
import { creatureArt, pickCreature } from '../selector/entities/creature';
import { getScene, listCampaignNpcs, listNpcs, patchNpc, saveNpc } from '../data/adventureRepo';
import { applyCreaturePatch, patchFor, withMonsterFields, withMonsterPatch } from '../engine/creaturePatch';
import useAllies from '../hooks/useAllies';
import useBestiary from '../hooks/useBestiary';
import useArtViewer from '../hooks/useArtViewer';
import useMediaQuery from '../hooks/useMediaQuery';
import useSceneActions from '../hooks/useSceneActions';
import SceneOverlays from '../components/adventures/SceneOverlays';
import useSceneCast, { soloCast } from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import useCreatureStore from '../store/creatureStore';
import { baseOf, ownId, sourceLabel } from '../schema/ownCreature';
import { memberLabel } from '../engine/sceneState';
import { askDeleteOwn, keepOwn, makeDifferent } from '../components/adventures/ownCreatures';
import { notify } from '../components/common/notify';
import { WIDE_QUERY } from '../breakpoints';
import styles from './Adventure.module.css';
import scenePlay from '../components/adventures/ScenePlay.module.css';
import PageLoading from '../components/common/PageLoading';
import { useHoldUpdate } from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';

const EMPTY = {};

export default function Creature() {
  const { id, kind, ref, sid, gid } = useParams();
  const { pathname, state: state0 } = useLocation();
  const navigate = useNavigate();
  const inScene = !!sid;
  const inCampaign = pathname.startsWith('/campaign/');
  const root = `/${inCampaign ? 'campaign' : 'adventure'}/${id}`;
  const play = inScene || pathname.includes('/play/');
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
  const [foldSlot, setFoldSlot] = useState(null);
  const [headEl, setHeadEl] = useState(null);
  const [memberNow, setMemberNow] = useState(null);
  const [trail, setTrail] = useState({ past: [], next: [] });
  const { db } = useData();
  const timer = useRef(null);
  const fileRef = useRef(null);
  const rootRef = useRef(null);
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
  const own = useCreatureStore((s) => (kind === 'monster' && target ? s.items.find((x) => x.id === ownId(target.source)) ?? null : null));
  const base = inScene ? null
    : own ? baseOf(own, bestiary.list)
    : npc?.block ? { ...npc.block, name: npc.name || npc.block.name }
      : target && !bestiary.loading ? pickCreature(bestiary.list, target.name, target.source) : null;
  const stored = kind === 'npc' ? npc?.patch : own ? own.patch : patchFor({ kind: 'monster', ref: target }, adventure);
  const patch = (kind === 'monster' ? monsterDraft : null) ?? stored ?? EMPTY;
  const raw = base ? applyCreaturePatch(base, patch) : null;
  const name = kind === 'npc' ? npc?.name : own?.name ?? target?.name;

  const sceneCast = useSceneCast(inScene ? scene : null, inScene ? adventure : null, npcs ?? []);
  const img = kind === 'npc' ? npc?.img : own ? own.img : adventure?.monsters.find((m) => m.name === target?.name && m.source === target?.source)?.img;
  const notes = kind === 'npc' ? npc?.notes : own ? own.notes : adventure?.monsters.find((m) => m.name === target?.name && m.source === target?.source)?.notes;
  const solo = soloCast(raw, name, img, notes);
  const { play: doc, cast } = useAllies(useScenePlay(inScene ? sid : null), inScene ? sceneCast : solo, inScene);
  useHoldUpdate(!!(inScene && doc.state?.combat.on));
  const actions = useSceneActions({ play: doc, cast });
  const wait = useWaiting(bestiary.loading || npcs === undefined || (inScene && (scene === undefined || !loaded || !doc.state)));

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
  const changeOwn = (ownNow, { hideArt, ...change }) => {
    if (hideArt !== undefined) return changeMonster(inScene ? group.ref : target, { hideArt });
    const { getById, save } = useCreatureStore.getState();
    return save({ ...(getById(ownNow.id) ?? ownNow), ...change });
  };
  /** Quem está na página: o NPC ou o monstro, com a imagem dele e o jeito de mudá-la. */
  const subject = (() => {
    const kindNow = inScene ? group?.kind : kind;
    if (kindNow === 'npc') {
      const who = inScene ? npcs?.find((n) => n.id === group.npcId) : npc;
      return who && { ...who, change: (c) => changeNpc(who, c) };
    }
    const who = inScene ? group?.ref : target;
    const mine = inScene ? group?.raw?.own && { ...group.raw.own, name: group.name } : own;
    const kept = who && adventure?.monsters.find((m) => m.name === who.name && m.source === who.source);
    if (mine) return { id: mine.id, name: mine.name, img: mine.img, hideArt: !!kept?.hideArt, own: true, change: (c) => changeOwn(mine, c) };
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
  const npcHere = group?.kind === 'npc' || kind === 'npc';
  const identity = subject ? {
    name: subject.name,
    ...(npcHere ? { dice: { species: `${block?.name} ${(block?.type?.tags ?? []).map((t) => t.tag ?? t).join(' ')}`, db, quiet: !!subject.name && !['New NPC', npc?.creature?.name, group?.ref?.name].includes(subject.name) } } : {}),
    ...(npcHere || (own && !play) ? { onName: (next) => subject.change({ name: next }), placeholder: own ? 'Unnamed creature' : 'Unnamed NPC', nameLabel: own ? 'Creature name' : 'NPC name' } : {}),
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

  /** Uma mudança em Build é um passo do Undo desta página. */
  const changePatch = (next) => {
    setTrail({ past: [...trail.past, patch], next: [] });
    savePatch(next);
  };
  const stepBack = () => {
    setTrail({ past: trail.past.slice(0, -1), next: [patch, ...trail.next] });
    savePatch(trail.past.at(-1));
  };
  const stepOn = () => {
    setTrail({ past: [...trail.past, patch], next: trail.next.slice(1) });
    savePatch(trail.next[0]);
  };
  const savePatch = (next) => {
    let write;
    if (kind === 'npc') {
      const updated = { ...npc, patch: next };
      setNpcs(npcs.map((n) => (n.id === updated.id ? updated : n)));
      write = () => patchNpc(npc.id, next);
    } else {
      setMonsterDraft(next);
      write = own ? () => changeOwn(own, { patch: next }) : () => {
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
  /** O que está na tela vira uma criatura do mestre: o monstro também entra na lista da aventura e abre. */
  const keepCopy = async () => {
    const copy = kind === 'npc'
      ? { name: npc.name || base.name, base: npc.creature, block: npc.block ?? null, patch, img: npc.img, notes: npc.notes }
      : { name: `${name} (copy)`, base: own ? own.base : { name: base.name, source: base.source }, block: own?.block ?? null, patch, img: subject.img, notes };
    const ref0 = await keepOwn(copy);
    notify(`${ref0.name} is now in your creatures`);
    if (kind === 'npc') return;
    const adv = useAdventureStore.getState().getById(id);
    await useAdventureStore.getState().save({ ...adv, monsters: [...adv.monsters, ref0] });
    setMonsterDraft(null);
    setTrail({ past: [], next: [] });
    navigate(`${root}/creature/monster/${encodeURIComponent(`${ref0.name}|${ref0.source}`)}`, { replace: true });
  };
  const dropOwn = () => askDeleteOwn(own, () => {
    clearTimeout(timer.current);
    pendingSave.current = null;
    changeMonsterList((list) => list.filter((m) => m.source !== target.source));
    navigate(back, { replace: true });
  });
  const changeMonsterList = (fn) => {
    const adv = useAdventureStore.getState().getById(id);
    if (adv) useAdventureStore.getState().save({ ...adv, monsters: fn(adv.monsters) });
  };
  /** Um dos membros do grupo da cena passa a ter a ficha dele. */
  const different = async () => {
    const ref0 = await makeDifferent({ adventure, sceneId: sid, group, member: shownMember, state });
    navigate(`${root}/creature/monster/${encodeURIComponent(`${ref0.name}|${ref0.source}`)}`, { replace: true, state: { back } });
  };
  const switchMode = (next) => {
    if (next === 'play' && !inScene) navigate(`${root}/play/creature/${kind}/${ref}`, { replace: true });
    if (next !== 'play') navigate(buildPath(), { replace: !inScene, ...(inScene ? { state: { back: pathname } } : {}) });
  };
  const back = inScene ? `${root}/play/scene/${sid}` : state0?.back ?? root;

  const state = doc.state;
  const combat = inScene && state?.combat.on;
  const campaignId = inCampaign ? id : adventure?.campaignId;
  const shownMember = group ? memberNow ?? group.members[memberAt] : null;
  const items = [
    ...(block ? [{ label: 'Full stat block', onClick: () => showStatBlock(block) }] : []),
    ...(inScene && group?.kind === 'monster' && group.members.length > 1 ? [{ label: `Make ${memberLabel(group, shownMember)} different`, sub: 'A sheet of its own', onClick: different }] : []),
    ...(!inScene && base ? [{ label: 'Save as a new creature', sub: 'For any campaign', onClick: keepCopy }] : []),
    ...(own && !inScene ? [{ label: 'Delete this creature', danger: true, onClick: dropOwn }] : []),
  ];
  const fold = { slot: foldSlot, head: setHeadEl };
  const sheet = group?.stats && state ? (
    <CreatureSheet
      key={unitId}
      initialMember={memberAt}
      group={group}
      play={doc}
      actions={actions}
      identity={identity}
      onMember={setMemberNow}
      fold={fold}
    />
  ) : null;

  return (
    <div ref={rootRef} className={`${styles.page} ${play && wide ? styles.pageWide : ''} motion-page`} data-page-ready={waiting ? undefined : ''}>
      <Reshape at={play} root={() => rootRef.current} />
      <TopRow
        watch={headEl}
        foldRef={setFoldSlot}
        back={<BackButton to={back} label={inScene ? 'scene' : inCampaign ? 'campaign' : 'adventure'} />}
        center={<ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} />}
        end={<><TableButton campaignId={campaignId} /><AppMenu subject={group?.name ?? ''} items={items} /></>}
      />

      {waiting && <PageLoading wait={wait} shape="sheet" top={false} portrait={false} stats={play} cards={play ? 1 : 0} tiles={play ? 4 : 0} side={play && wide} label="Loading the creature…" />}
      {!waiting && !group?.stats && !(!play && raw) && (
        <p className={styles.muted}>This creature is not in the current game data. Change the source in Settings, or pick another stat block.</p>
      )}

      {!waiting && play && sheet && (wide ? (
        <div className={scenePlay.columns}>
          <div className={scenePlay.main}>{sheet}</div>
          <aside className={scenePlay.side} data-log="" data-flip="side" data-flip-from="right">
            <SceneLog play={doc} actions={actions} scene={sid} campaignId={campaignId} />
          </aside>
        </div>
      ) : sheet)}
      {!waiting && play && sheet && !wide && (
        <CombatBar
          quiet
          onHistory={() => setHistoryOpen(true)}
          chat={{ side: 'host', owner: campaignId }}
          undo={undoOf(doc)}
        />
      )}
      {!wide && historyOpen && <SceneLog play={doc} actions={actions} scene={sid} campaignId={campaignId} onClose={() => setHistoryOpen(false)} />}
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
        <CreatureBuild
          raw={base}
          patch={patch}
          onChange={changePatch}
          identity={identity}
          sub={kind === 'npc' ? (npc?.block ? 'A stat block of your own' : `From ${base.name} (${sourceLabel(raw.source)})`) : own ? `One of your creatures${own.base ? `, from ${own.base.name} (${own.base.source})` : ''}. Changes apply in every campaign.` : ''}
          notes={notes ?? ''}
          onNotes={(text) => subject.change({ notes: text })}
          spellsDb={db}
          bestiary={bestiary.list}
          fold={fold}
          tools={(
            <>
              <Button size="sm" icon onClick={stepBack} disabled={!trail.past.length} aria-label="Undo"><Icon name="undo" /></Button>
              <Button size="sm" icon onClick={stepOn} disabled={!trail.next.length} aria-label="Redo"><Icon name="redo" /></Button>
            </>
          )}
        />
      )}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
