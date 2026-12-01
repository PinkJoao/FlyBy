// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rotas `/adventure/:id` (Build) e `/adventure/:id/play` (Play), abertas pelo lado
//   Adventures da Home. A M2a do docs/FUTURE-DM-AND-MULTIPLAYER.md, no desenho do
//   docs/DM-DESIGN-PROPOSAL.md: o topo com o voltar e o Build | Play da ficha, a identidade
//   (capa, nome, "4 players · level 5 · 3 scenes") e as cinco abas (AdventureTabs):
//   Scenes, Monsters, NPCs, Party, World (a ordem do dono, DDL-0371). Build edita, Play mostra para a mesa.
//
// FUNÇÕES
//   Adventure(): a página. Por dentro: update (muda campos de texto e agenda a gravação),
//     saveNow (grava na hora: capa, imagens, monstros), setCover, openCover, viewCover, askDelete, switchMode.
//
// DECISÕES E ARMADILHAS
//   - A identidade é o IdentityBlock da ficha (DDL-0372): a capa no lugar do retrato (tocar com capa abre o
//     visualizador com Change e Remove, sem capa o escolhedor), o nome editável nos dois modos, como o do personagem.
//   - O rascunho guarda SÓ os campos que mudaram (o patch), e a gravação junta-os à aventura
//     mais nova do store: com a aventura inteira no rascunho, uma mudança feita por outro
//     caminho (a capa, um monstro) enquanto a gravação esperava voltaria atrás.
//   - A gravação espera 400 ms parada (e grava ao sair): gravar a cada tecla subiria a
//     aventura ao topo da lista e refaria o carimbo a cada letra.
//   - O modo vem do endereço e trocar usa `replace`, como a página do personagem: o voltar do
//     celular sai da aventura, não passeia entre Build e Play. A aba aberta fica ao trocar.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0358, DDL-0359).
//   - O menu sanduíche (AdventureMenu, DDL-0367) traz o export e o apagar da aventura e os itens de
//     sempre (glossário, Settings com a fonte de dados, About, feedback).
//   - Um combate em curso numa cena (useSceneCombat) põe o pod "Back to combat" (CombatReturn), que leva à aba Turn da
//     cena: sair da cena não encerra o combate (DDL-0388).
//   - Os personagens de jogador saíram (DDL-0363): do jogador o Party guarda só nome e nível
//     (DDL-0364); o import de fichas volta com o multiplayer (o código está em `parked/`).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import ModeSwitch from '../components/common/ModeSwitch';
import TabBar from '../components/common/TabBar';
import { confirm } from '../components/common/dialog';
import AdventureMenu from '../components/adventures/AdventureMenu';
import { CombatReturn } from '../components/play/CombatControls';
import useSceneCombat from '../hooks/useSceneCombat';
import { downloadAdventure } from '../hooks/useAdventureImport';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import { MonstersTab, NpcsTab, PartyTab, ScenesTab, WorldTab } from '../components/adventures/AdventureTabs';
import IdentityBlock from '../components/builder/IdentityBlock';
import { showImageViewer } from '../store/imageViewerStore';
import { partyLevels } from '../schema/adventure';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { TUT } from '../tutorial/anchors';
import { maybeStartTutorial } from '../store/tutorialStore';
import styles from './Adventure.module.css';

const SAVE_DELAY = 400;
const TABS = ['Scenes', 'Monsters', 'NPCs', 'Party', 'World'];

export default function Adventure() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const combatScene = useSceneCombat(id);
  const play = pathname.endsWith('/play');
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const save = useAdventureStore((s) => s.save);
  const remove = useAdventureStore((s) => s.remove);

  const [fields, setFields] = useState(null);
  const [tab, setTab] = useState('Scenes');
  const timer = useRef(null);
  const pending = useRef(null);
  const coverInput = useRef(null);

  useEffect(() => {
    if (!experimental || !loaded) return undefined;
    const t = setTimeout(() => maybeStartTutorial('adventure'), 400);
    return () => clearTimeout(t);
  }, [experimental, loaded]);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    const patch = pending.current;
    const latest = useAdventureStore.getState().getById(id);
    if (patch && latest) save({ ...latest, ...patch });
  }, [id, save]);

  if (!experimental) return <Navigate to="/" replace />;
  if (!loaded) return <div className={styles.page}><p className={styles.muted}>Loading…</p></div>;
  if (!stored) return <Navigate to="/" replace />;

  const adventure = fields?.id === id ? { ...stored, ...fields.patch } : stored;

  const update = (change) => {
    const patch = { ...(fields?.id === id ? fields.patch : {}), ...change };
    setFields({ id, patch });
    pending.current = patch;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      const latest = useAdventureStore.getState().getById(id);
      if (latest) save({ ...latest, ...patch });
    }, SAVE_DELAY);
  };

  const saveNow = (change) => {
    const latest = useAdventureStore.getState().getById(id);
    if (latest) save({ ...latest, ...change });
  };

  const setCover = (cover) => saveNow({ cover });

  const onCoverFile = async (file) => {
    try {
      setCover(await fileToPortrait(file));
    } catch {
      // arquivo ilegível ou não imagem: a capa fica como está
    }
  };

  const openCover = () =>
    showImageSource({
      title: adventure.cover ? 'Change cover' : 'Add cover',
      onUpload: () => coverInput.current?.click(),
      onUseUrl: async (text) => setCover((await portraitFromText(text)).portrait ?? null),
      onImage: onCoverFile,
      ...(adventure.cover ? { onRemove: () => setCover(null) } : {}),
    });

  const viewCover = () =>
    showImageViewer([{ src: adventure.cover, alt: 'Cover' }], 0, [
      { label: 'Change', onClick: openCover },
      { label: 'Remove', tone: 'danger', onClick: () => setCover(null) },
    ]);

  const askDelete = async () => {
    const ok = await confirm({
      title: 'Delete adventure',
      message: `Delete "${adventure.name || 'Untitled adventure'}" with its scenes and NPCs? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    clearTimeout(timer.current);
    pending.current = null;
    await remove(id);
    navigate('/', { replace: true });
  };

  const switchMode = (next) => navigate(`/adventure/${id}${next === 'play' ? '/play' : ''}`, { replace: true });

  const players = adventure.party.length;
  const summary = [
    players ? `${players} player${players === 1 ? '' : 's'}` : 'No players yet',
    partyLevels(adventure.party),
  ].filter(Boolean).join(' · ');

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to="/" label="adventures" />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} dataTour={TUT.MODE_SWITCH} />
        </div>
        <AdventureMenu
          items={[
            { label: 'Export adventure', sub: 'FlyBy adventure file, with scenes, NPCs and images', onClick: () => downloadAdventure(id) },
            { label: 'Delete adventure', danger: true, onClick: askDelete },
          ]}
        />
      </header>

      <IdentityBlock
        image={adventure.cover}
        imageAlt="Cover"
        imageTitle={adventure.cover ? 'View cover' : 'Add a cover'}
        icon="addImage"
        onImage={adventure.cover ? viewCover : openCover}
        name={adventure.name}
        onName={(name) => update({ name })}
        placeholder="Untitled adventure"
        nameLabel="Adventure name"
        sub={summary}
      />

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={setTab} ariaLabel="Adventure sections" stick dock data-tour={TUT.ADV_TABS} />

      <div className={styles.panel}>
        {tab === 'Scenes' && <ScenesTab adventureId={id} play={play} />}
        {tab === 'World' && <WorldTab adventure={adventure} play={play} update={update} saveNow={saveNow} />}
        {tab === 'Party' && <PartyTab adventure={adventure} play={play} update={update} />}
        {tab === 'NPCs' && <NpcsTab adventureId={id} play={play} />}
        {tab === 'Monsters' && <MonstersTab adventure={adventure} play={play} saveNow={saveNow} />}
      </div>

      {combatScene && (
        <CombatReturn
          round={combatScene.round}
          label={`The combat in ${combatScene.name}`}
          onClick={() => navigate(`/adventure/${id}/play/scene/${combatScene.id}`)}
        />
      )}

      <input
        ref={coverInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onCoverFile(file);
        }}
      />
    </div>
  );
}
