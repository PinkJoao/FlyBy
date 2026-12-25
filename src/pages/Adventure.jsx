// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id`, aberta pela página da campanha (DDL-0454): o topo com o voltar e o menu, a identidade (capa, nome e a
//   campanha) e quatro abas, sempre editáveis: Scenes, Monsters e NPCs (AdventureTabs) e Notes (StoryTab). O grupo e o mundo são da
//   campanha.
//
// FUNÇÕES
//   Adventure(): a página. askDelete(): apaga a aventura, perguntando antes.
//
// DECISÕES E ARMADILHAS
//   - O texto grava sozinho quando a digitação para (useLazySave); a capa, as imagens e os monstros, na hora.
//   - Sem Build | Play aqui (DDL-0393): o Play só escondia a edição, sem mudar o que a página faz. As cenas e as
//     criaturas abrem no último modo do mestre (`dmMode`). O endereço antigo `/adventure/:id/play` volta para cá.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0358, DDL-0359).
//   - Um combate em curso numa cena (useSceneCombat) põe o pod "Back to combat" (CombatReturn), que leva à página de
//     combate da cena (DDL-0407): sair da cena não encerra o combate (DDL-0388).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import AdventureMenu from '../components/adventures/AdventureMenu';
import { MonstersTab, NpcsTab, ScenesTab } from '../components/adventures/AdventureTabs';
import CoverIdentity from '../components/adventures/CoverIdentity';
import StoryTab from '../components/adventures/StoryTab';
import BackButton from '../components/common/BackButton';
import PageLoading from '../components/common/PageLoading';
import TabBar from '../components/common/TabBar';
import { confirm } from '../components/common/dialog';
import { CombatReturn } from '../components/play/CombatControls';
import { downloadAdventure } from '../hooks/useAdventureImport';
import useLazySave from '../hooks/useLazySave';
import useSceneCombat from '../hooks/useSceneCombat';
import useTabSwipe from '../hooks/useTabSwipe';
import useWaiting from '../hooks/useWaiting';
import useAdventureStore, { useCampaignOf } from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import styles from './Adventure.module.css';

const TABS = ['Scenes', 'Monsters', 'NPCs', 'Notes'];
const { getById, save, remove, load } = useAdventureStore.getState();
const REPO = { latest: getById, save };

export default function Adventure() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const combatScene = useSceneCombat(id);
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const campaign = useCampaignOf(id);
  const { value: adventure, update, saveNow, forget } = useLazySave(id, stored, REPO);
  const [tab, setTab] = useState('Scenes');
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(TABS, tab, setTab);
  const wait = useWaiting(!loaded);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded]);
  useEffect(() => {
    if (!experimental || !loaded) return undefined;
    const t = setTimeout(() => maybeStartTutorial('adventure'), 400);
    return () => clearTimeout(t);
  }, [experimental, loaded]);

  if (!experimental) return <Navigate to="/" replace />;
  if (pathname.endsWith('/play')) return <Navigate to={`/adventure/${id}`} replace />;
  if (wait.on) return <div className={styles.page}><PageLoading wait={wait} shape="sheet" mode={false} tiles={0} label="Loading the adventure…" /></div>;
  if (!adventure) return <Navigate to="/" replace />;

  const back = `/campaign/${adventure.campaignId}`;
  const askDelete = async () => {
    const ok = await confirm({
      title: 'Delete adventure',
      message: `Delete "${adventure.name || 'Untitled adventure'}" with its scenes and NPCs? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    forget();
    await remove(id);
    navigate(back, { replace: true });
  };

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to={back} label="campaign" />
        <div className={styles.grow} />
        <AdventureMenu
          items={[
            { label: 'Export adventure', sub: 'FlyBy adventure file, with scenes, NPCs and images', onClick: () => downloadAdventure(id) },
            { label: 'Delete adventure', danger: true, onClick: askDelete },
          ]}
        />
      </header>

      <CoverIdentity cover={adventure.cover} setCover={(cover) => saveNow({ cover })} name={adventure.name} onName={(name) => update({ name })} noun="adventure" sub={`In ${campaign?.name || 'an untitled campaign'}`} />

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Adventure sections" stick dock className={styles.tabBar} data-tour={TUT.ADV_TABS} />

      <div ref={tabsRef}>
        <div key={tab} className={`${styles.panel} ${tabSlide}`}>
          {tab === 'Scenes' && <ScenesTab adventure={adventure} />}
          {tab === 'Monsters' && <MonstersTab adventure={adventure} saveNow={saveNow} />}
          {tab === 'NPCs' && <NpcsTab campaignId={adventure.campaignId} adventureId={id} />}
          {tab === 'Notes' && <StoryTab record={adventure} field="story" label="The story" placeholder="What happens, who wants what, how it can end…" update={update} saveNow={saveNow} />}
        </div>
      </div>

      {combatScene && (
        <CombatReturn
          round={combatScene.round}
          label={`The combat in ${combatScene.name}`}
          onClick={() => navigate(`/adventure/${id}/play/scene/${combatScene.id}/combat`)}
        />
      )}
    </div>
  );
}
