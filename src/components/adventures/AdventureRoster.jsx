// =============================================================================
// AdventureRoster: o lado Adventures da tela inicial (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A lista de aventuras com a mesma cara da lista de personagens: busca, ordenar,
//   os três jeitos de ver (o alternador vem da Home), o card "New Adventure" primeiro
//   e um card por aventura (capa ou inicial, nome, a primeira linha das notas), que abre a
//   página da aventura; o menu do card renomeia, exporta o arquivo da aventura e apaga.
//
// FUNÇÕES
//   nameOf(a): o nome, ou "Untitled adventure".
//   askName(title, current): pergunta o nome; null se cancelou.
//   AdventureRoster({ view, viewToggle }): a lista. Por dentro: createNew (cria sem perguntar e
//     abre a aventura, como o personagem, DDL-0367), rename, askDelete e renderCard.
//
// DECISÕES E ARMADILHAS
//   - Usa o CSS da Home (§6.4: o que parece a lista de personagens usa o CSS dela).
//   - Os cards que entram, saem e mudam de lugar se movem, como na lista de personagens (useListMotion, DDL-0432).
//   - Sem o recurso em desenvolvimento ligado, a Home nem mostra este lado (DDL-0358).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAdventureStore from '../../store/adventureStore';
import { orderAdventures } from '../../pages/roster';
import { ask, confirm } from '../common/dialog';
import ContinueCard from './ContinueCard';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import SearchField from '../common/SearchField';
import SortButton from '../common/SortButton';
import { buttonClass } from '../common/buttonClass';
import { NAME_SORT } from '../../sorting';
import { downloadAdventure } from '../../hooks/useAdventureImport';
import styles from '../../pages/Home.module.css';
import PageLoading from '../common/PageLoading';
import useWaiting from '../../hooks/useWaiting';
import useListMotion from '../../hooks/useListMotion';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Recent', defaultDir: 'desc', dirLabels: ['Oldest first', 'Newest first'] },
  NAME_SORT,
];

const nameOf = (a) => a.name || 'Untitled adventure';

/** Pergunta um nome; devolve o texto, ou null se cancelou. */
async function askName(title, current = '') {
  const res = await ask({
    title,
    fields: [{ type: 'text', name: 'name', label: 'Name', placeholder: 'Adventure name', default: current }],
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Save', value: 'ok', tone: 'primary' },
    ],
    dismissValue: null,
  });
  if (!res || res.action !== 'ok') return null;
  return (res.values.name ?? '').trim();
}

export default function AdventureRoster({ view, viewToggle }) {
  const navigate = useNavigate();
  const adventures = useAdventureStore((s) => s.adventures);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const create = useAdventureStore((s) => s.create);
  const save = useAdventureStore((s) => s.save);
  const remove = useAdventureStore((s) => s.remove);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [sortDir, setSortDir] = useState('desc');
  const listRef = useRef(null);
  useListMotion(listRef, `${view}|${query}`);

  const wait = useWaiting(!loaded);
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  const items = useMemo(() => {
    const option = SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];
    return orderAdventures(adventures, { query, sortBy, reverse: sortDir !== option.defaultDir });
  }, [adventures, query, sortBy, sortDir]);

  const open = (a) => navigate(`/adventure/${a.id}`);

  const createNew = async () => open(await create({ name: '' }));

  const rename = async (a) => {
    const name = await askName('Rename adventure', a.name);
    if (name != null && name !== a.name) save({ ...a, name });
  };

  const askDelete = async (a) => {
    const ok = await confirm({
      title: 'Delete adventure',
      message: `Delete "${nameOf(a)}" with its scenes and NPCs? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) remove(a.id);
  };

  const renderCard = (a) => {
    const note = (a.notes || '').trim().split(/\r?\n/)[0];
    return (
      <li key={a.id} data-motion-key={a.id} className={styles.card}>
        <button type="button" className={styles.cardMain} data-press onClick={() => open(a)}>
          {a.cover ? (
            <img className={styles.avatarImg} src={a.cover} alt="" aria-hidden="true" />
          ) : (
            <span className={styles.avatar} aria-hidden="true">{nameOf(a).charAt(0).toUpperCase()}</span>
          )}
          <span className={styles.info}>
            <span className={styles.name}>{nameOf(a)}</span>
            <span className={`${styles.sub} ${styles.subPlain}`}>
              {note || 'No notes yet'}
            </span>
          </span>
        </button>
        <div className={styles.cardActions}>
          <MenuButton
            buttonClassName={buttonClass({ icon: true, size: 'sm' })}
            buttonTitle="Adventure options"
            items={[
              { label: 'Rename', onClick: () => rename(a) },
              { label: 'Export', sub: 'FlyBy adventure file, with scenes, NPCs and images', onClick: () => downloadAdventure(a.id) },
              { label: 'Delete', danger: true, onClick: () => askDelete(a) },
            ]}
          >
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </li>
    );
  };

  if (wait.on) return <PageLoading wait={wait} shape="roster" view={view} label="Loading your adventures…" />;

  if (adventures.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No adventures yet. An adventure holds your world, scenes, NPCs and monsters.</p>
        <Button variant="primary" onPage onClick={createNew}>
          <Icon name="plus" /> New Adventure
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className={styles.controls}>
        <SearchField placeholder="Search…" ariaLabel="Search adventures" value={query} onChange={setQuery} count={items.length} />
        <SortButton
          options={SORT_OPTIONS}
          value={sortBy}
          dir={sortDir}
          onChange={(value, dir) => {
            setSortBy(value);
            setSortDir(dir);
          }}
        />
        {viewToggle}
      </div>

      {!query && <ContinueCard adventures={adventures} named />}

      <div className={`${styles.listScroll} fade-scroll`}>
        <ul ref={listRef} className={`${styles.list} ${styles[view] ?? ''}`} data-wheel-x={view === 'carousel' ? '' : undefined}>
          {!query && (
            <li className={`${styles.card} ${styles.newCard}`}>
              <button type="button" className={styles.cardMain} data-press onClick={createNew}>
                <span className={`${styles.avatar} ${styles.newIcon}`} aria-hidden="true">
                  <Icon name="plus" />
                </span>
                <span className={styles.info}>
                  <span className={styles.name}>New Adventure</span>
                  <span className={styles.newSub}>Scenes, NPCs and monsters for your table</span>
                </span>
              </button>
            </li>
          )}
          {items.map(renderCard)}
        </ul>
        {items.length === 0 && query && <p className={styles.muted}>No adventures match your search.</p>}
      </div>
    </>
  );
}
