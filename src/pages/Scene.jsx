// =============================================================================
// Scene: a página de uma cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rotas `/adventure/:id/scene/:sid` (Build) e `/adventure/:id/play/scene/:sid` (Play), abertas
//   pela aba Scenes da aventura. A M2b do docs/FUTURE-DM-AND-MULTIPLAYER.md: o topo com o voltar e
//   o Build | Play, a identidade (a primeira imagem no lugar do retrato, o nome, a aventura) e as abas
//   Setting, Cast, Secrets (SceneSecrets, DDL-0399), Hazards (SceneHazards, DDL-0400) e Treasure (SceneTabs). Em Play, a página de jogo da cena (ScenePlayView, a M4):
//   os tiles, a iniciativa, os combatentes, o log com desfazer e o tesouro, sobre o documento de jogo
//   da cena (useScenePlay), que fica salvo com ela.
//
// FUNÇÕES
//   Scene(): a página. Por dentro: update (texto, gravação adiada), saveNow (listas, na hora),
//     addImage, openImage (o escolhedor), viewImages (o visualizador com todas), forget (solta o que esperava para gravar) e switchMode.
//   SceneMenu({ scene, ...hooks }): o menu do app com os sceneItems.
//
// DECISÕES E ARMADILHAS
//   - O nome e a linha da aventura são o IdentityBlock da ficha (DDL-0372), editável nos dois modos. As imagens vão como a
//     capa da aventura e o retrato do personagem (DDL-0395): a primeira no lugar do retrato, com o número de imagens no canto
//     quando há mais de uma; o toque abre o visualizador com todas (Add image, Remove), ou o escolhedor sem nenhuma. O
//     carrossel grande saiu (tomava a altura da tela no celular).
//   - A cena só é editada aqui, então o estado local é a verdade e o banco recebe a cena inteira:
//     o texto espera 400 ms parado (como a aventura), o resto grava na hora, e sair grava o que esperava.
//   - O modo vem do endereço e fica lembrado como o último do mestre (`setDmMode`): a aventura não tem Build | Play
//     (DDL-0393) e abre a próxima cena nesse modo; o voltar leva à aventura.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0359).
//   - O tour `scene-build` começa aqui; o `scene-play` no ScenePlayView, só com o log e o elenco carregados (antes,
//     o tour media os tiles ainda sem a página de jogo e acendia o lugar errado, DDL-0371).
//   - O combate tem a página dele (`.../combat`, pages/Combat.jsx, DDL-0407): o ScenePlayView a abre (`onCombat`) e a volta
//     do resumo do fim traz `state.tab` (a aba Treasure), que vira a aba inicial (`initialTab`).
//   - Renomear e apagar são os sceneItems (dmActions), os mesmos do ⋯ da aba Scenes.
//   - Os hooks do jogo (useScenePlay, useSceneCast, useSceneActions) rodam também em Build, antes dos
//     retornos antecipados: a ordem dos hooks não pode mudar com o modo.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import ModeSwitch from '../components/common/ModeSwitch';
import TabBar from '../components/common/TabBar';
import AppMenu from '../components/common/AppMenu';
import { sceneItems } from '../components/adventures/dmActions';
import { CastTab, SettingTab, TreasureTab } from '../components/adventures/SceneTabs';
import { SecretsTab } from '../components/adventures/SceneSecrets';
import { HazardsTab } from '../components/adventures/SceneHazards';
import IdentityBlock from '../components/builder/IdentityBlock';
import ScenePlayView from '../components/adventures/ScenePlayView';
import { getScene, listNpcs, saveScene } from '../data/adventureRepo';
import useMediaQuery from '../hooks/useMediaQuery';
import useHostScene from '../hooks/useHostScene';
import useSceneActions from '../hooks/useSceneActions';
import useSceneCast from '../hooks/useSceneCast';
import useScenePlay from '../hooks/useScenePlay';
import { WIDE_QUERY } from '../breakpoints';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { TUT } from '../tutorial/anchors';
import { maybeStartTutorial } from '../store/tutorialStore';
import { showImageViewer } from '../store/imageViewerStore';
import SceneOverlays from '../components/adventures/SceneOverlays';
import useTabSwipe from '../hooks/useTabSwipe';
import styles from './Adventure.module.css';
import PageLoading from '../components/common/PageLoading';
import useWaiting from '../hooks/useWaiting';

const SAVE_DELAY = 400;
const TABS = ['Setting', 'Cast', 'Secrets', 'Hazards', 'Treasure'];

/** O menu do app com o que é desta cena. */
function SceneMenu({ scene, ...hooks }) {
  return <AppMenu subject={scene.name || 'Untitled scene'} items={sceneItems(scene, hooks)} />;
}

export default function Scene() {
  const { id, sid } = useParams();
  const { pathname, state: navState } = useLocation();
  const navigate = useNavigate();
  const play = pathname.includes('/play/');
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const setDmMode = useSettingsStore((s) => s.setDmMode);

  const [scene, setScene] = useState(undefined);
  const [npcs, setNpcs] = useState([]);
  const [tab, setTab] = useState('Setting');
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(TABS, tab, setTab);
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
    if (!experimental || !ready || play) return undefined;
    const t = setTimeout(() => maybeStartTutorial('scene-build'), 400);
    return () => clearTimeout(t);
  }, [experimental, ready, play]);

  const doc = useScenePlay(sid);
  const cast = useSceneCast(scene ?? null, adventure, npcs);
  const actions = useSceneActions({ play: doc, cast });
  useHostScene(sid, play ? doc.state : null, adventure?.campaignId);
  const wide = useMediaQuery(WIDE_QUERY);

  if (!experimental) return <Navigate to="/" replace />;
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
  const viewImages = () =>
    showImageViewer(scene.images.map((src, i) => ({ src, alt: `Scene image ${i + 1}` })), 0, [
      { label: 'Add image', onClick: openImage },
      { label: 'Remove', tone: 'danger', onClick: (_, i) => saveNow({ images: scene.images.filter((__, j) => j !== i) }) },
    ]);

  const forget = () => {
    clearTimeout(timer.current);
    pending.current = null;
  };

  const switchMode = (next) =>
    navigate(`/adventure/${id}${next === 'play' ? '/play' : ''}/scene/${sid}`, { replace: true });

  return (
    <div className={`${styles.page} ${play && wide ? styles.pageWide : ''} motion-page`}>
      <header className={styles.top}>
        <BackButton to={`/adventure/${id}`} label="adventure" />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} dataTour={TUT.MODE_SWITCH} />
        </div>
        <SceneMenu scene={scene} onRename={(name) => update({ name })} before={forget} after={() => navigate(`/adventure/${id}`, { replace: true })} />
      </header>

      <IdentityBlock
        image={scene.images[0] ?? null}
        imageAlt="Scene image"
        imageTitle={scene.images.length ? `View ${scene.images.length === 1 ? 'the image' : `the ${scene.images.length} images`}` : 'Add an image'}
        icon="addImage"
        onImage={scene.images.length ? viewImages : openImage}
        imageExtra={(
          <>
            {scene.images.length > 1 && <span className={styles.imageCount} aria-hidden="true">{scene.images.length}</span>}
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
          </>
        )}
        name={scene.name}
        onName={(name) => update({ name })}
        placeholder="Untitled scene"
        nameLabel="Scene name"
        sub={adventure.name || 'Untitled adventure'}
      />

      {play ? (
        <ScenePlayView
          scene={scene}
          play={doc}
          cast={cast}
          actions={actions}
          onOpen={(g) => navigate(`/adventure/${id}/play/scene/${sid}/c/${encodeURIComponent(g.id)}`)}
          onFocus={(focus) => saveNow({ focus })}
          onAddHazard={(h) => saveNow({ hazards: [...(scene.hazards ?? []), h] })}
          onCombat={() => navigate(`/adventure/${id}/play/scene/${sid}/combat`)}
          initialTab={navState?.tab ?? null}
        />
      ) : (
        <>
          <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Scene sections" stick dock className={styles.tabBar} data-tour={TUT.SCENE_TABS} />
          <div ref={tabsRef}>
            <div key={tab} className={`${styles.panel} ${tabSlide}`}>
              {tab === 'Setting' && <SettingTab scene={scene} play={play} update={update} saveNow={saveNow} />}
              {tab === 'Cast' && <CastTab scene={scene} adventure={adventure} npcs={npcs} play={play} update={update} saveNow={saveNow} />}
              {tab === 'Secrets' && <SecretsTab scene={scene} adventure={adventure} npcs={npcs} update={update} saveNow={saveNow} />}
              {tab === 'Hazards' && <HazardsTab scene={scene} update={update} saveNow={saveNow} />}
              {tab === 'Treasure' && <TreasureTab scene={scene} play={play} saveNow={saveNow} />}
            </div>
          </div>
        </>
      )}
      <SceneOverlays actions={actions} sceneId={sid} />
    </div>
  );
}
