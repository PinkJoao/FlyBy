// =============================================================================
// AdventureRoster: o lado Adventures da tela inicial (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A lista de aventuras com a mesma cara da lista de personagens: busca, ordenar,
//   os três jeitos de ver (o alternador vem da Home), o card "New Adventure" primeiro
//   e um card por aventura (capa ou inicial, nome, quantos personagens), que abre a
//   página da aventura; o menu do card renomeia e apaga.
//
// FUNÇÕES
//   nameOf(a): o nome, ou "Untitled adventure".
//   askName(title, current): pergunta o nome; null se cancelou.
//   AdventureRoster({ view, viewToggle }): a lista. Por dentro: createNew (pergunta o
//     nome e abre a aventura), rename, askDelete e renderCard.
//
// DECISÕES E ARMADILHAS
//   - Usa o CSS da Home (§6.4: o que parece a lista de personagens usa o CSS dela).
//   - Apagar uma aventura com personagens pergunta se apaga os personagens também
//     (DDL-0357); os que outra aventura aponta ficam (adventureRepo.removeAdventure),
//     e o characterStore recarrega para a lista de personagens não mostrar um fantasma.
//   - Sem o recurso em desenvolvimento ligado, a Home nem mostra este lado (DDL-0358).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAdventureStore from '../../store/adventureStore';
import useCharacterStore from '../../store/characterStore';
import { orderAdventures } from '../../pages/roster';
import { ask } from '../common/dialog';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import SearchField from '../common/SearchField';
import SortButton from '../common/SortButton';
import { buttonClass } from '../common/buttonClass';
import { NAME_SORT } from '../../sorting';
import styles from '../../pages/Home.module.css';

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
  const loadCharacters = useCharacterStore((s) => s.load);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  const items = useMemo(() => {
    const option = SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];
    return orderAdventures(adventures, { query, sortBy, reverse: sortDir !== option.defaultDir });
  }, [adventures, query, sortBy, sortDir]);

  const open = (a) => navigate(`/adventure/${a.id}`);

  const createNew = async () => {
    const name = await askName('New adventure');
    if (name == null) return;
    open(await create({ name }));
  };

  const rename = async (a) => {
    const name = await askName('Rename adventure', a.name);
    if (name != null && name !== a.name) save({ ...a, name });
  };

  const askDelete = async (a) => {
    const players = a.characterIds.length;
    const res = await ask({
      title: 'Delete adventure',
      message: players
        ? `Delete "${nameOf(a)}" with its scenes and NPCs? It has ${players} player character${players === 1 ? '' : 's'}: keep them in Characters, or delete them too. This cannot be undone.`
        : `Delete "${nameOf(a)}" with its scenes and NPCs? This cannot be undone.`,
      actions: [
        { label: 'Cancel', value: null },
        ...(players ? [{ label: 'Delete all', value: 'all', tone: 'danger' }] : []),
        { label: players ? 'Keep them' : 'Delete', value: 'adventure', tone: players ? undefined : 'danger' },
      ],
      dismissValue: null,
    });
    if (res == null) return;
    const removed = await remove(a.id, { withCharacters: res === 'all' });
    if (removed.length) loadCharacters();
  };

  const renderCard = (a) => {
    const players = a.characterIds.length;
    return (
      <li key={a.id} className={styles.card}>
        <button type="button" className={styles.cardMain} onClick={() => open(a)}>
          {a.cover ? (
            <img className={styles.avatarImg} src={a.cover} alt="" aria-hidden="true" />
          ) : (
            <span className={styles.avatar} aria-hidden="true">{nameOf(a).charAt(0).toUpperCase()}</span>
          )}
          <span className={styles.info}>
            <span className={styles.name}>{nameOf(a)}</span>
            <span className={`${styles.sub} ${styles.subPlain}`}>
              {players ? `${players} player character${players === 1 ? '' : 's'}` : 'No player characters yet'}
            </span>
          </span>
        </button>
        <div className={styles.cardActions}>
          <MenuButton
            buttonClassName={buttonClass({ icon: true, size: 'sm' })}
            buttonTitle="Adventure options"
            items={[
              { label: 'Rename', onClick: () => rename(a) },
              { label: 'Delete', danger: true, onClick: () => askDelete(a) },
            ]}
          >
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </li>
    );
  };

  if (!loaded) return <p className={styles.muted}>Loading…</p>;

  if (adventures.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No adventures yet. An adventure holds your players&apos; characters, NPCs and scenes.</p>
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

      <div className={styles.listScroll}>
        <ul className={`${styles.list} ${styles[view] ?? ''}`} data-wheel-x={view === 'carousel' ? '' : undefined}>
          {!query && (
            <li className={`${styles.card} ${styles.newCard}`}>
              <button type="button" className={styles.cardMain} onClick={createNew}>
                <span className={`${styles.avatar} ${styles.newIcon}`} aria-hidden="true">
                  <Icon name="plus" />
                </span>
                <span className={styles.info}>
                  <span className={styles.name}>New Adventure</span>
                  <span className={styles.newSub}>Player characters, NPCs and scenes for your table</span>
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
