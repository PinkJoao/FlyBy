// =============================================================================
// Scene: a página de uma cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rotas `/adventure/:id/scene/:sid` (Build) e `/adventure/:id/play/scene/:sid` (Play), abertas pela aba Scenes da aventura: o topo com o
//   voltar, o Build | Play, a mesa e o menu; a identidade (a primeira imagem, o nome e o caminho); e as abas Story, Cast e Finds, as mesmas nos
//   dois modos (sceneParts). Em Play, a página de jogo da cena (ScenePlayView), sobre o documento de jogo dela (useScenePlay).
//
// FUNÇÕES
//   Scene(): a página de uma cena, nova a cada cena. ScenePage(): por dentro, update (texto, gravação adiada), saveNow (listas, na hora),
//     addImage, openImage (o escolhedor), viewImages(i) (o visualizador com todas), forget (solta o que esperava para gravar), switchMode e
//     setTab (que lembra a aba).
//   SceneMenu({ scene, ...hooks }): o menu do app com os sceneItems.
//
// DECISÕES E ARMADILHAS
//   - As imagens vão como a capa da aventura: a primeira no topo, com o número delas no canto; o toque abre o visualizador com
//     todas (Add image, Remove), ou o escolhedor sem nenhuma. A Story mostra todas em miniatura.
//   - A cena só é editada aqui, então o estado local é a verdade e o banco recebe a cena inteira:
//     o texto espera 400 ms parado (como a aventura), o resto grava na hora, e sair grava o que esperava.
//   - O modo vem do endereço e fica lembrado como o último do mestre (`setDmMode`): a aventura não tem Build | Play
//     e abre a próxima cena nesse modo; o voltar leva à aventura.
//   - O tour `scene-build` começa aqui; o `scene-play` no ScenePlayView, só com o log e o elenco carregados (antes,
//     o tour media os tiles ainda sem a página de jogo e acendia o lugar errado).
//   - A aba fica ao trocar de modo, e ao ir à ficha de uma criatura e voltar (`last`, em memória). Sem escolha, uma cena com foco em combate
//     abre no Cast em Play, e as outras na Story; a volta do resumo do combate traz `state.tab` (Finds, com o tesouro).
//   - A próxima cena é a seguinte na ordem da aventura, no mesmo modo. Não marca nada como jogado: a que teve histórico já conta.
//   - Renomear e apagar são os sceneItems (dmActions), os mesmos do ⋯ da aba Scenes.
//   - Os hooks do jogo (useScenePlay, useSceneCast, useSceneActions) rodam também em Build, antes dos
//     retornos antecipados: a ordem dos hooks não pode mudar com o modo.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import FoldedSheet from '../components/common/FoldedSheet';
import Reshape from '../components/common/Reshape';
import TopRow from '../components/common/TopRow';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import ModeSwitch from '../components/common/ModeSwitch';
import TabBar from '../components/common/TabBar';
import AppMenu from '../components/common/AppMenu';
import { sceneItems } from '../components/adventures/dmActions';
import { CastTab, FindsTab, SceneStory } from '../components/adventures/SceneTabs';
import { SCENE_TABS, sceneTabItems } from '../components/adventures/sceneParts';
import TopIdentity from '../components/adventures/TopIdentity';
import TableButton from '../components/session/TableButton';
import ScenePlayView from '../components/adventures/ScenePlayView';
import { getScene, listNpcs, listScenes, saveScene } from '../data/adventureRepo';
import useMediaQuery from '../hooks/useMediaQuery';
import useHostScene from '../hooks/useHostScene';
import { useShowScenery } from '../hooks/useScenery';
import useSceneActions from '../hooks/useSceneActions';
import useAllies from '../hooks/useAllies';
import useSceneCast from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import { WIDE_QUERY } from '../breakpoints';
import useAdventureStore, { useCampaignOf } from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { TUT } from '../tutorial/anchors';
import { maybeStartTutorial } from '../store/tutorialStore';
import { showImageViewer } from '../store/imageViewerStore';
import SceneOverlays from '../components/adventures/SceneOverlays';
import useTabSwipe from '../hooks/useTabSwipe';
import styles from './Adventure.module.css';
import PageLoading from '../components/common/PageLoading';
import usePlaced from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';

const SAVE_DELAY = 400;
/** A aba em que cada cena ficou, enquanto o app está aberto. */
const last = new Map();

/** O menu do app com o que é desta cena. */
function SceneMenu({ scene, ...hooks }) {
  return <AppMenu subject={scene.name || 'Untitled scene'} items={sceneItems(scene, hooks)} />;
}

/** Uma página nova a cada cena: nada da anterior passa para a próxima. */
export default function Scene() {
  const { sid } = useParams();
  return <ScenePage key={sid} />;
}

/** A página de uma cena. */
function ScenePage() {
  const { id, sid } = useParams();
  const { pathname, state: navState } = useLocation();
  const navigate = useNavigate();
  const play = pathname.includes('/play/');
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const campaign = useCampaignOf(id);
  const setDmMode = useSettingsStore((s) => s.setDmMode);

  const [scene, setScene] = useState(undefined);
  const [npcs, setNpcs] = useState([]);
  const [next, setNext] = useState(null);
  const [chosen, setChosen] = usePlaced('scene', navState?.tab ?? last.get(sid) ?? null);
  const tab = chosen ?? (play && scene?.focus === 'combat' ? 'Cast' : 'Story');
  const setTab = (t) => {
    last.set(sid, t);
    setChosen(t);
  };
  const [asked, setAsked] = useState(navState);
  if (navState !== asked) {
    setAsked(navState);
    if (navState?.tab) setChosen(navState.tab);
  }
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(SCENE_TABS, tab, setTab);
  const [headEl, setHeadEl] = useState(null);
  const root = useRef(null);
  const timer = useRef(null);
  const pending = useRef(null);
  const imageInput = useRef(null);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    setDmMode(play ? 'play' : 'build');
  }, [play, setDmMode]);

  useEffect(() => {
    let live = true;
    getScene(sid).then((s) => live && setScene(s));
    listNpcs(id).then((list) => live && setNpcs(list));
    listScenes(id).then((list) => live && setNext(list[list.findIndex((s) => s.id === sid) + 1] ?? null));
    return () => {
      live = false;
    };
  }, [id, sid]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    if (pending.current) saveScene(pending.current);
  }, []);

  const wait = useWaiting(!loaded || scene === undefined);
  const ready = loaded && !!scene;
  useEffect(() => {
    if (!ready || play) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-build'), 400);
    return () => clearTimeout(t);
  }, [ready, play]);

  const { play: doc, cast } = useAllies(useScenePlay(sid), useSceneCast(scene ?? null, adventure, npcs));
  const actions = useSceneActions({ play: doc, cast });
  useHostScene(sid, play ? doc.state : null, adventure?.campaignId);
  useShowScenery(scene, adventure, play);
  const wide = useMediaQuery(WIDE_QUERY);

  if (wait.on) return <div className={`${styles.page} ${play && wide ? styles.pageWide : ''}`}><PageLoading wait={wait} shape="sheet" tiles={play ? 2 : 0} cards={play ? 3 : 0} side={play && wide} label="Loading the scene…" /></div>;
  if (!adventure || !scene || scene.adventureId !== id) return <Navigate to={`/adventure/${id}`} replace />;

  const update = (patch) => {
    const next = { ...scene, ...patch };
    setScene(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      saveScene(next);
    }, SAVE_DELAY);
  };

  const saveNow = (patch) => {
    const next = { ...scene, ...patch };
    setScene(next);
    clearTimeout(timer.current);
    pending.current = null;
    saveScene(next);
  };

  const addImage = (src) => src && saveNow({ images: [...scene.images, src] });
  const openImage = () =>
    showImageSource({
      title: 'Add image',
      onUpload: () => imageInput.current?.click(),
      onUseUrl: async (text) => addImage((await portraitFromText(text)).portrait),
      onImage: async (file) => addImage(await fileToPortrait(file).catch(() => null)),
    });
  const viewImages = (at = 0) =>
    showImageViewer(scene.images.map((src, i) => ({ src, alt: `Scene image ${i + 1}` })), at, [
      { label: 'Add image', onClick: openImage },
      { label: 'Remove', tone: 'danger', onClick: (_, i) => saveNow({ images: scene.images.filter((__, j) => j !== i) }) },
    ]);

  const forget = () => {
    clearTimeout(timer.current);
    pending.current = null;
  };

  const switchMode = (mode) => {
    setTab(tab);
    navigate(`/adventure/${id}${mode === 'play' ? '/play' : ''}/scene/${sid}`, { replace: true });
  };

  return (
    <div ref={root} className={`${styles.page} ${play && wide ? styles.pageWide : ''} motion-page`}>
      <Reshape at={play} root={() => root.current} />
      <TopRow
        watch={headEl}
        back={<BackButton to={`/adventure/${id}`} label="adventure" />}
        fold={<FoldedSheet src={scene.images[0] ?? null} icon={null} hue={null} seed={scene.name} name={scene.name || 'Untitled scene'} />}
        center={<ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} dataTour={TUT.MODE_SWITCH} />}
        end={(
          <>
            <TableButton campaignId={adventure.campaignId} />
            <SceneMenu scene={scene} onRename={(name) => update({ name })} before={forget} after={() => navigate(`/adventure/${id}`, { replace: true })} />
          </>
        )}
      />

      <TopIdentity
        headRef={setHeadEl}
        image={scene.images[0] ?? null}
        count={scene.images.length}
        imageTitle={scene.images.length ? `View ${scene.images.length === 1 ? 'the image' : `the ${scene.images.length} images`}` : 'Add an image'}
        onImage={scene.images.length ? () => viewImages() : openImage}
        name={scene.name}
        onName={(name) => update({ name })}
        placeholder="Untitled scene"
        nameLabel="Scene name"
        path={[
          { label: campaign?.name || 'Untitled campaign', to: `/campaign/${adventure.campaignId}` },
          { label: adventure.name || 'Untitled adventure', to: `/adventure/${id}` },
        ]}
      />
      <input
        ref={imageInput}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) addImage(await fileToPortrait(file).catch(() => null));
        }}
      />

      {play ? (
        <ScenePlayView
          scene={scene}
          adventure={adventure}
          onScene={saveNow}
          play={doc}
          cast={cast}
          actions={actions}
          onOpen={(g) => navigate(`/adventure/${id}/play/scene/${sid}/c/${encodeURIComponent(g.id)}`)}
          onFocus={(focus) => saveNow({ focus })}
          onAddHazard={(h) => saveNow({ hazards: [...(scene.hazards ?? []), h] })}
          onCombat={() => navigate(`/adventure/${id}/play/scene/${sid}/combat`)}
          onImage={viewImages}
          tab={tab}
          onTab={setTab}
          nextScene={next}
          onNextScene={() => navigate(`/adventure/${id}/play/scene/${next.id}`, { replace: true })}
        />
      ) : (
        <>
          <TabBar items={sceneTabItems(scene, adventure.party.length + scene.participants.length)} active={tab} onChange={openTab} ariaLabel="Scene sections" stick dock className={styles.tabBar} data-tour={TUT.SCENE_TABS} data-flip="tabs" data-flip-fade="" />
          <div ref={tabsRef} data-flip="panel-build" data-flip-after="" data-flip-out="">
            <div key={tab} className={`${styles.panel} ${tabSlide}`}>
              {tab === 'Story' && <SceneStory scene={scene} update={update} onImage={viewImages} onAddImage={openImage} />}
              {tab === 'Cast' && <CastTab scene={scene} adventure={adventure} npcs={npcs} update={update} saveNow={saveNow} />}
              {tab === 'Finds' && <FindsTab scene={scene} adventure={adventure} npcs={npcs} update={update} saveNow={saveNow} />}
            </div>
          </div>
        </>
      )}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
