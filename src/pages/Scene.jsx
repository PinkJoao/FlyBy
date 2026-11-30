// =============================================================================
// Scene: a página de uma cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rotas `/adventure/:id/scene/:sid` (Build) e `/adventure/:id/play/scene/:sid` (Play), abertas
//   pela aba Scenes da aventura. A M2b do docs/FUTURE-DM-AND-MULTIPLAYER.md: o topo com o voltar e
//   o Build | Play, a identidade (o carrossel de imagens das espécies, o nome, a aventura) e as abas
//   Setting, Cast e Treasure (SceneTabs). Em Play, por ora, a cena para ler na mesa; o jogo da cena
//   (iniciativa, combatentes, o log) é a M4.
//
// FUNÇÕES
//   Scene(): a página. Por dentro: update (texto, gravação adiada), saveNow (listas, na hora),
//     askDelete e switchMode.
//
// DECISÕES E ARMADILHAS
//   - A cena só é editada aqui, então o estado local é a verdade e o banco recebe a cena inteira:
//     o texto espera 400 ms parado (como a aventura), o resto grava na hora, e sair grava o que esperava.
//   - O modo vem do endereço e viaja: o voltar leva à aventura no mesmo modo (DDL-0361).
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0359).
//   - O menu sanduíche (AdventureMenu, DDL-0367) traz o apagar da cena e os itens de sempre.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import ImageCarousel from '../components/common/ImageCarousel';
import ModeSwitch from '../components/common/ModeSwitch';
import TabBar from '../components/common/TabBar';
import { confirm } from '../components/common/dialog';
import AdventureMenu from '../components/adventures/AdventureMenu';
import { CastTab, SettingTab, TreasureTab } from '../components/adventures/SceneTabs';
import { getScene, listNpcs, removeScene, saveScene } from '../data/adventureRepo';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import styles from './Adventure.module.css';

const SAVE_DELAY = 400;
const TABS = ['Setting', 'Cast', 'Treasure'];

export default function Scene() {
  const { id, sid } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const play = pathname.includes('/play/');
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);

  const [scene, setScene] = useState(undefined);
  const [npcs, setNpcs] = useState([]);
  const [tab, setTab] = useState('Setting');
  const timer = useRef(null);
  const pending = useRef(null);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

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

  if (!experimental) return <Navigate to="/" replace />;
  if (!loaded || scene === undefined) return <div className={styles.page}><p className={styles.muted}>Loading…</p></div>;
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

  const askDelete = async () => {
    const ok = await confirm({
      title: 'Delete scene',
      message: `Delete "${scene.name || 'Untitled scene'}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    clearTimeout(timer.current);
    pending.current = null;
    await removeScene(sid);
    navigate(`/adventure/${id}${play ? '/play' : ''}`, { replace: true });
  };

  const switchMode = (next) =>
    navigate(`/adventure/${id}${next === 'play' ? '/play' : ''}/scene/${sid}`, { replace: true });

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to={`/adventure/${id}${play ? '/play' : ''}`} label="adventure" />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} />
        </div>
        <AdventureMenu items={[{ label: 'Delete scene', danger: true, onClick: askDelete }]} />
      </header>

      <div className={styles.identity}>
        {scene.images.length > 0 && (
          <div className={styles.sceneArt}>
            <ImageCarousel images={scene.images.map((src, i) => ({ src, alt: `Scene image ${i + 1}` }))} />
          </div>
        )}
        {play ? (
          <h1 className={`${styles.name} ornate-rule ornate-rule-center`}>{scene.name || 'Untitled scene'}</h1>
        ) : (
          <input
            className={styles.title}
            value={scene.name}
            placeholder="Untitled scene"
            aria-label="Scene name"
            onChange={(e) => update({ name: e.target.value })}
          />
        )}
        <span className={styles.summary}>{adventure.name || 'Untitled adventure'}</span>
      </div>

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={setTab} ariaLabel="Scene sections" stick dock />

      <div className={styles.panel}>
        {tab === 'Setting' && <SettingTab scene={scene} play={play} update={update} saveNow={saveNow} />}
        {tab === 'Cast' && <CastTab scene={scene} adventure={adventure} npcs={npcs} play={play} saveNow={saveNow} />}
        {tab === 'Treasure' && <TreasureTab scene={scene} play={play} saveNow={saveNow} />}
        {play && <p className={styles.muted}>Running the scene at the table (initiative, the combatants, the log) comes next.</p>}
      </div>
    </div>
  );
}
