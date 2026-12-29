// =============================================================================
// Character: a página do personagem, nos modos ficha e jogo
// =============================================================================
// O QUE FAZ
//   Uma página só para montar e para jogar. Carrega o personagem, lê o
//   modo do ENDEREÇO (/build/:id é a ficha, /play/:id o jogo) e monta o que os dois
//   modos dividem: a página da ficha, o topo (voltar, o seletor Sheet | Play no
//   centro, o botão do guia e o menu à direita), o bloco de identidade
//   (CharacterIdentity: retrato e nome, editáveis nos dois) e, no jogo em tela
//   larga, a coluna do histórico. A derivação é feita UMA vez aqui e passada ao modo. O conteúdo de cada modo é o BuilderInner (pages/Builder) ou o
//   PlayInner (pages/Play), que entram com uma animação leve na troca.
//
// FUNÇÕES
//   Character(): a página.
//     switchMode(next): troca o modo trocando o endereço, sem empilhar.
//     openGuide(): o guia; no modo jogo, troca para a ficha e o abre lá.
//   GuideButton(props): o botão do guia, enquanto faltar algo (nos dois modos).
//
// DECISÕES E ARMADILHAS
//   - O modo vem do endereço, e trocar usa `replace`: o voltar do celular nunca
//     alterna entre ficha e jogo; ele sai da página (para a lista). O botão de
//     voltar também leva sempre à lista.
//   - O play mode foi lançado: o seletor Build | Play existe sempre (antes, só com os recursos
//     experimentais, e /play/:id voltava para /build/:id).
//   - O topo NÃO remonta na troca. O MENU é um só nos dois modos (CharacterMenu: o que não mexe na jogatina não muda entre eles); a coluna do
//     histórico é do jogo e entra por portal no lugar que esta página reserva
//     (`sideSlot`), como a vida do retrato (`lifeSlot`).
//   - A TROCA de modo só anima o que muda: o Reshape leva cada pedaço marcado com `data-flip` do lugar antigo ao novo (src/reshape.js, com as
//     decisões), venha a troca do botão ou do voltar. O combate, que nasce e acaba dentro do jogo, usa o mesmo movimento (pages/Play).
//   - Nível e descansos são a MESMA peça (`slot-mode`), com a mesma altura fixa (37px).
//   - A coluna do histórico só desloca a página quando PRECISA (Character.module.css):
//     com sobra dos dois lados, a página fica onde estava e o histórico ocupa a
//     sobra da direita. Quando desloca, a página desliza até o lugar novo, e a
//     coluna entra deslizando da direita.
//   - A aba aberta da ficha mora aqui (`sheetTab`): sobrevive a ir ao jogo e voltar.
//   - O GUIA aparece nos dois modos: o jogador vê que falta algo em
//     qualquer um. Ele edita a build, então abri-lo no jogo troca para a ficha e
//     manda o pedido (`guideRequest`), que a ficha atende ao montar e devolve.
//   - O topo é a linha que fica ao rolar (TopRow), e não anda com a página na troca de modo: o Build | Play fica no centro da
//     tela, então ela desfaz o caminho da página. A identidade dobrada nela (FoldedSheet) é de cada modo, por portal no
//     `foldSlot`: o jogo tem os PV atuais, a ficha não. Quem diz quando ela se dobra é o bloco da identidade (`data-fold-from`).
//   - A identidade e o lugar ao lado do nome (`levelSlot`, onde o nível ou os
//     descansos entram por portal) ficam fora do conteúdo do modo: não remontam.
// -----------------------------------------------------------------------------

import Button from '../components/common/Button';
import Reshape from '../components/common/Reshape';
import TopRow from '../components/common/TopRow';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import useCharacterStore from '../store/characterStore';
import { useData } from '../data/dataContext';
import { deriveFromDb } from '../engine/resolve';
import useTutorialStore from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import { guidancePendencies, guidanceActive } from '../components/wizard/guidancePendencies';
import Icon from '../components/common/Icon';
import CampaignStrip from '../components/session/CampaignStrip';
import GuestStrip from '../components/session/GuestStrip';
import CharacterIdentity from '../components/builder/CharacterIdentity';
import CharacterMenu from '../components/builder/CharacterMenu';
import BackButton from '../components/common/BackButton';
import ModeSwitch from '../components/common/ModeSwitch';
import { BuilderInner } from './Builder';
import { PlayInner } from './Play';
import sheetPage from './Builder.module.css';
import styles from './Character.module.css';
import PageLoading from '../components/common/PageLoading';
import usePlaced from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';

/** O botão do guia, enquanto faltar algo (ou mostrado de exemplo no tutorial). */
function GuideButton({ character, db, derived, onOpen }) {
  const tourAnchor = useTutorialStore((s) => (s.tourId ? s.steps[s.index]?.anchor ?? null : null));
  const pend = guidancePendencies(db, character, derived);
  const shown = guidanceActive(character) && pend.total > 0;
  const demo = !shown && tourAnchor === TUT.SHEET_GUIDE;
  if (!shown && !demo) return null;
  return (
    <Button
      icon
      className={`${sheetPage.guideBtn} ${sheetPage.guideBtnAlert}`}
      onClick={shown ? onOpen : undefined}
      data-tour={TUT.SHEET_GUIDE}
      title={shown ? `${pend.total} choice${pend.total > 1 ? 's' : ''} left - open the guide` : 'The guide button (shown here for the tutorial)'}
    >
      <span aria-hidden="true"><Icon name="guide" /></span>
      {pend.total > 0 && <span className={sheetPage.guideBadge}>{pend.total}</span>}
    </Button>
  );
}

export default function Character() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { db } = useData();
  const loaded = useCharacterStore((s) => s.loaded);
  const load = useCharacterStore((s) => s.load);
  const character = useCharacterStore((s) => s.getById(id));
  const save = useCharacterStore((s) => s.save);
  const wantsPlay = pathname.startsWith('/play/');
  const mode = wantsPlay ? 'play' : 'sheet';
  const [sheetTab, setSheetTab] = usePlaced('sheet', 'Species');
  const derived = useMemo(() => (character ? deriveFromDb(character, db) : null), [character, db]);
  const [levelSlot, setLevelSlot] = useState(null);
  const [lifeSlot, setLifeSlot] = useState(null);
  const [guideRequest, setGuideRequest] = useState(0);
  const [sideSlot, setSideSlot] = useState(null);
  const [foldSlot, setFoldSlot] = useState(null);
  const [hudSlot, setHudSlot] = useState(null);
  const [orderSlot, setOrderSlot] = useState(null);
  const [identityEl, setIdentityEl] = useState(null);
  const shell = useRef(null);

  const wait = useWaiting(!loaded);
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  /** Troca o modo trocando o endereço, sem empilhar. */
  const switchMode = (next) => {
    if (next === mode) return;
    navigate(`/${next === 'play' ? 'play' : 'build'}/${id}`, { replace: true });
  };

  /** O guia; no modo jogo, troca para a ficha e o abre lá. */
  const openGuide = () => {
    setGuideRequest((n) => n + 1);
    if (mode !== 'sheet') switchMode('sheet');
  };

  if (wait.on) return <div className={sheetPage.page}><PageLoading wait={wait} shape="sheet" level stats cards={1} label="Loading the character…" /></div>;
  if (!character) {
    return (
      <div className={sheetPage.page}>
        <p>Character not found.</p>
        <BackButton to="/" label="characters" />
      </div>
    );
  }

  const play = mode === 'play';
  return (
    <div ref={shell} className={play ? `${styles.shell} ${styles.withSide}` : styles.shell} data-reshape="">
      <Reshape at={mode} root={() => shell.current} />
      <div className={`${sheetPage.page} ${play ? styles.playPage : ''} motion-page`} data-flip-page="">
        <TopRow
          watch={identityEl}
          foldRef={setFoldSlot}
          back={<span className={styles.back}><BackButton to="/" label="characters" /></span>}
          center={<ModeSwitch mode={mode} onChange={switchMode} dataTour={TUT.MODE_SWITCH} />}
          end={(
            <>
              <GuideButton character={character} db={db} derived={derived} onOpen={openGuide} />
              <CharacterMenu character={character} db={db} save={save} />
            </>
          )}
        />
        <div ref={setHudSlot} className={styles.hudSlot} />
        <GuestStrip characterId={character.id} play={play} />
        <CampaignStrip character={character} />
        <div ref={setIdentityEl} data-fold-from="">
          <CharacterIdentity character={character} save={save} slotRef={setLevelSlot} lifeRef={setLifeSlot} />
        </div>
        <div key={mode}>
          {play ? (
            <PlayInner
              key={character.id}
              character={character}
              derived={derived}
              sideSlot={sideSlot}
              levelSlot={levelSlot}
              lifeSlot={lifeSlot}
              foldSlot={foldSlot}
              hudSlot={hudSlot}
              orderSlot={orderSlot}
              onBuild={() => {
                setSheetTab('Biography');
                switchMode('sheet');
              }}
            />
          ) : (
            <BuilderInner
              key={character.id}
              character={character}
              db={db}
              save={save}
              derived={derived}
              activeTab={sheetTab}
              setActiveTab={setSheetTab}
              levelSlot={levelSlot}
              foldSlot={foldSlot}
              guideRequest={guideRequest}
              onGuideHandled={() => setGuideRequest(0)}
            />
          )}
        </div>
      </div>
      {play && <div ref={setSideSlot} className={styles.side} data-flip="side" data-flip-from="right" />}
      {play && <div ref={setOrderSlot} className={styles.order} />}
    </div>
  );
}
