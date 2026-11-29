// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id`, aberta pelo lado Adventures da Home: a capa, o nome e as notas.
//   O resto da aventura (Build | Play, as abas Scenes, World, Party, NPCs, Monsters) é a M2
//   do docs/FUTURE-DM-AND-MULTIPLAYER.md, no desenho do docs/DM-DESIGN-PROPOSAL.md.
//
// FUNÇÕES
//   Adventure(): a página. Por dentro: update (muda nome ou notas e agenda a gravação),
//     setCover e openCover (o escolhedor de imagem).
//
// DECISÕES E ARMADILHAS
//   - O rascunho guarda SÓ o nome e as notas, e a gravação junta-os à aventura mais nova
//     do store: com a aventura inteira no rascunho, uma mudança feita por outro caminho (a
//     capa) enquanto a gravação esperava voltaria atrás.
//   - A gravação espera 400 ms parada (e grava ao sair): gravar a cada tecla subiria a
//     aventura ao topo da lista e refaria o carimbo a cada letra.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0358, DDL-0359).
//   - Os personagens de jogador saíram (DDL-0363): o FlyBy do mestre é um escudo do mestre, e o
//     import de fichas na aventura volta com o multiplayer (o código está em `parked/`).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Icon from '../components/common/Icon';
import { AutoTextarea } from '../components/common/RoleplayField';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import styles from './Adventure.module.css';

const SAVE_DELAY = 400;

export default function Adventure() {
  const { id } = useParams();
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const save = useAdventureStore((s) => s.save);

  const [fields, setFields] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);
  const coverInput = useRef(null);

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

  const setCover = (cover) => {
    const latest = useAdventureStore.getState().getById(id);
    if (latest) save({ ...latest, cover });
  };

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

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to="/" label="adventures" />
        <span className={styles.kicker}>Adventure</span>
      </header>

      <div className={styles.head}>
        <button type="button" className={styles.cover} onClick={openCover} title={adventure.cover ? 'Change cover' : 'Add cover'} aria-label={adventure.cover ? 'Change cover' : 'Add cover'}>
          {adventure.cover ? <img src={adventure.cover} alt="" /> : <Icon name="addImage" />}
        </button>
        <input
          className={styles.title}
          value={adventure.name}
          placeholder="Untitled adventure"
          aria-label="Adventure name"
          onChange={(e) => update({ name: e.target.value })}
        />
      </div>

      <label className={styles.field}>
        <span className={styles.label}>Notes</span>
        <AutoTextarea
          className={styles.notes}
          value={adventure.notes}
          placeholder="The premise, the hooks, what the party knows…"
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>

      <p className={styles.muted}>Scenes, the world, NPCs and monsters come next.</p>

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
