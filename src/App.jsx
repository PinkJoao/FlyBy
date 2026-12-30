// =============================================================================
// App: a raiz do app: portão de dados, rotas e camadas globais
// =============================================================================
// O QUE FAZ
//   Só libera o app depois que o compêndio da fonte configurada está pronto
//   (useDataEngine): enquanto lê o aparelho segura a tela de abertura (BootHold); só quando BAIXA dados mostra
//   o UpdatingScreen; sem
//   fonte, ou com um link de configuração de fonte nova, o SourceScreen; e num
//   erro o ErrorScreen, que oferece voltar ao SRD embutido.
//   Pronto, expõe o db pelo DataProvider e monta as rotas (Home, Builder, Wizard)
//   mais as camadas globais (glossário, diálogos, imagem, tutorial).
//   Rotas: Home, Character (a ficha em /build/:id e o jogo em /play/:id, a mesma
//   página nos dois modos), Wizard, ReadyHeroes (os heróis prontos, /heroes), About (os créditos) e Adventure (a página de uma
//   aventura em Build e em Play, o FlyBy do mestre) e Scene (a página de uma cena) e Creature (um monstro ou NPC, a ficha de play mode do mestre; dentro de uma cena,
//   `.../play/scene/:sid/c/:gid`) e Combat (a página de combate de uma cena, `.../play/scene/:sid/combat`) e SessionTest (a tela de teste da ligação entre aparelhos, atrás de "Features in development") e Usage (quantos aparelhos usam o app, /usage).
//
// FUNÇÕES
//   App(): o componente raiz.
//   Pages(): as rotas, com o endereço que o usePageTravel manda mostrar (o retrato que viaja do card à ficha).
// -----------------------------------------------------------------------------

import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import useDataEngine from './hooks/useDataEngine';
import usePageTravel from './hooks/usePageTravel';
import DataProvider from './data/DataProvider';
import BootHold from './components/common/BootHold';
import UpdatingScreen from './components/common/UpdatingScreen';
import ErrorScreen from './components/common/ErrorScreen';
import SourceScreen from './components/common/SourceScreen';
import DialogHost from './components/common/DialogHost';
import NoticeHost from './components/common/NoticeHost';
import GlossaryOverlay from './components/common/GlossaryOverlay';
import MovedWelcome from './components/common/MovedWelcome';
import ImageViewer from './components/common/ImageViewer';
import TutorialOverlay from './components/common/TutorialOverlay';
import Home from './pages/Home';
import Character from './pages/Character';
import WizardPage from './pages/WizardPage';
import About from './pages/About';
import Campaign from './pages/Campaign';
import Adventure from './pages/Adventure';
import Scene from './pages/Scene';
import Creature from './pages/Creature';
import Combat from './pages/Combat';
import SessionTest from './pages/SessionTest';
import Join from './pages/Join';
import Usage from './pages/Usage';
import ReadyHeroes from './pages/ReadyHeroes';
import SessionHost from './components/session/SessionHost';
import ChatLayer from './components/chat/ChatLayer';
import styles from './App.module.css';

/** As rotas, com o endereço que a tela mostra agora. */
function Pages() {
  const location = usePageTravel(useLocation());
  return (
    <Routes location={location}>
      <Route path="/" element={<Home />} />
      <Route path="/build/:id" element={<Character />} />
      <Route path="/build/:id/wizard" element={<WizardPage />} />
      <Route path="/play/:id" element={<Character />} />
      <Route path="/about" element={<About />} />
      <Route path="/campaign/:id" element={<Campaign />} />
      <Route path="/campaign/:id/creature/:kind/:ref" element={<Creature />} />
      <Route path="/campaign/:id/play/creature/:kind/:ref" element={<Creature />} />
      <Route path="/adventure/:id" element={<Adventure />} />
      <Route path="/adventure/:id/play" element={<Adventure />} />
      <Route path="/adventure/:id/scene/:sid" element={<Scene />} />
      <Route path="/adventure/:id/play/scene/:sid" element={<Scene />} />
      <Route path="/adventure/:id/creature/:kind/:ref" element={<Creature />} />
      <Route path="/adventure/:id/play/creature/:kind/:ref" element={<Creature />} />
      <Route path="/adventure/:id/play/scene/:sid/c/:gid" element={<Creature />} />
      <Route path="/adventure/:id/play/scene/:sid/combat" element={<Combat />} />
      <Route path="/heroes" element={<ReadyHeroes />} />
      <Route path="/join" element={<Join />} />
      <Route path="/usage" element={<Usage />} />
      <Route path="/session-test" element={<SessionTest />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const { status, db, progress, stale, retry, forceCacheUpdate, source, missing, pending, changeSource, dismissLink } = useDataEngine();

  if (status === 'checking') return <BootHold reopen />;
  if (status === 'updating') return <UpdatingScreen progress={progress} />;
  if (status === 'choose') {
    return <SourceScreen pending={pending} onChoose={changeSource} onDismiss={dismissLink} />;
  }
  if (status === 'error') {
    return <ErrorScreen onRetry={retry} source={source} onUseSrd={() => changeSource({ kind: 'srd' })} />;
  }

  return (
    <DataProvider value={{ db, stale, forceCacheUpdate, source, missing, changeSource }}>
      <div className={styles.app}>
        <main className={styles.main} data-keep-scroll="page">
          <Pages />
        </main>
      </div>
      <GlossaryOverlay />
      <DialogHost />
      <SessionHost />
      <ChatLayer />
      <NoticeHost />
      <MovedWelcome />
      <ImageViewer />
      <TutorialOverlay />
    </DataProvider>
  );
}
