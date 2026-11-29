// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id`, aberta pelo lado Adventures da Home. A M1 do
//   docs/FUTURE-DM-AND-MULTIPLAYER.md: a capa, o nome e as notas, e os personagens de
//   jogador: importar a ficha que o jogador exportou (o mesmo import da Home, com o
//   "Replace" da A1), pôr um personagem que já está no aparelho, abrir a ficha ou o jogo
//   dele, e tirá-lo da aventura. NPCs e cenas são das próximas fases (§7 e §8 do plano).
//
// FUNÇÕES
//   Adventure(): a página. Por dentro: update (muda nome ou notas e agenda a gravação),
//     setCover, openCover (o escolhedor de imagem), addExisting (o menu dos personagens
//     que ainda não estão aqui), askUnlink e renderPlayer.
//
// DECISÕES E ARMADILHAS
//   - O rascunho guarda SÓ o nome e as notas, e a gravação junta-os à aventura mais nova
//     do store: com a aventura inteira no rascunho, ligar um personagem enquanto a gravação
//     esperava fazia ela voltar sem ele.
//   - A gravação espera 400 ms parada (e grava ao sair): gravar a cada tecla subiria a
//     aventura ao topo da lista e refaria o carimbo a cada letra.
//   - Os cards dos personagens usam o CSS da lista de personagens da Home (§6.4).
//   - Tirar da aventura não apaga o personagem: ele volta para "your characters" no lado
//     Characters (DDL-0357). Um id que não existe mais (personagem apagado) não aparece.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0358, DDL-0359).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import MenuButton from '../components/common/MenuButton';
import MenuList from '../components/common/MenuList';
import { AutoTextarea } from '../components/common/RoleplayField';
import { buttonClass } from '../components/common/buttonClass';
import { confirm, menu } from '../components/common/dialog';
import { fileToPortrait } from '../components/common/imageFile';
import { showImageSource } from '../components/common/imageSourceDialog';
import { portraitFromText } from '../components/common/portraitChoice';
import useCharacterImport from '../hooks/useCharacterImport';
import { classNames, totalLevel } from '../schema/character';
import useAdventureStore from '../store/adventureStore';
import useCharacterStore from '../store/characterStore';
import useSettingsStore from '../store/settingsStore';
import roster from './Home.module.css';
import styles from './Adventure.module.css';

const SAVE_DELAY = 400;

export default function Adventure() {
  const { id } = useParams();
  const navigate = useNavigate();
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const save = useAdventureStore((s) => s.save);
  const link = useAdventureStore((s) => s.link);
  const unlink = useAdventureStore((s) => s.unlink);
  const characters = useCharacterStore((s) => s.characters);
  const charactersLoaded = useCharacterStore((s) => s.loaded);
  const loadCharacters = useCharacterStore((s) => s.load);

  const [fields, setFields] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);
  const coverInput = useRef(null);

  const { inputRef, onFileChange, pickFile } = useCharacterImport({ onImported: (c) => link(id, c.id) });

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    if (!charactersLoaded) loadCharacters();
  }, [charactersLoaded, loadCharacters]);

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

  const players = adventure.characterIds.map((cid) => characters.find((c) => c.id === cid)).filter(Boolean);
  const others = characters.filter((c) => !adventure.characterIds.includes(c.id));

  const addExisting = () =>
    menu({
      title: 'Add from Characters',
      content: (
        <MenuList
          items={others.map((c) => ({
            label: c.meta.name || 'Unnamed',
            sub: `Level ${totalLevel(c)}${classNames(c) ? ` · ${classNames(c)}` : ''}`,
            onClick: () => link(id, c.id),
          }))}
        />
      ),
    });

  const askUnlink = async (c) => {
    const ok = await confirm({
      title: 'Remove from adventure',
      message: `Remove "${c.meta.name || 'Unnamed'}" from this adventure? The character stays in Characters.`,
      confirmLabel: 'Remove',
    });
    if (ok) unlink(id, c.id);
  };

  const renderPlayer = (c) => {
    const summary = classNames(c);
    const open = () => navigate(c.meta?.creating ? `/build/${c.id}/wizard` : `/build/${c.id}`);
    return (
      <li key={c.id} className={roster.card}>
        <button type="button" className={roster.cardMain} onClick={open}>
          {c.meta.portrait ? (
            <img className={roster.avatarImg} src={c.meta.portrait} alt="" aria-hidden="true" />
          ) : (
            <span className={roster.avatar} aria-hidden="true">{(c.meta.name || '?').charAt(0).toUpperCase()}</span>
          )}
          <span className={roster.info}>
            <span className={roster.name}>{c.meta.name || 'Unnamed'}</span>
            <span className={roster.sub}>Level {totalLevel(c)}{summary ? ` · ${summary}` : ''}</span>
          </span>
        </button>
        <div className={roster.cardActions}>
          {!c.meta?.creating && (
            <Button icon size="sm" title="Play" aria-label={`Play ${c.meta.name || 'character'}`} onClick={() => navigate(`/play/${c.id}`)}>
              <Icon name="play" />
            </Button>
          )}
          <MenuButton
            buttonClassName={buttonClass({ icon: true, size: 'sm' })}
            buttonTitle="Player character options"
            items={[{ label: 'Remove from adventure', danger: true, onClick: () => askUnlink(c) }]}
          >
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </li>
    );
  };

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

      <section className={styles.field} aria-label="Player characters">
        <span className={styles.label}>Player characters</span>
        {players.length > 0 ? (
          <ul className={roster.list}>{players.map(renderPlayer)}</ul>
        ) : (
          <p className={styles.muted}>Import the files your players export from their sheet (Menu, Export & import), or a Foundry actor.</p>
        )}
        <div className={styles.actions}>
          <Button onClick={pickFile}>
            <Icon name="plus" /> Import character
          </Button>
          <Button onClick={addExisting} disabled={others.length === 0}>
            Add from Characters
          </Button>
        </div>
      </section>

      <p className={styles.muted}>NPCs and scenes come next.</p>

      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={onFileChange} />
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
