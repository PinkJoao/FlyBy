// =============================================================================
// CharacterRoster: o lado Characters da tela inicial
// =============================================================================
// O QUE FAZ
//   Os personagens na ordem escolhida (a primeira é quem jogou por último), com a busca, os cartões e o de criar; sem nenhum, os três
//   caminhos: criar, entrar numa mesa e importar.
//
// FUNÇÕES
//   CharacterRoster({ view, foot, onNew, onImport }): a lista.
//
// DECISÕES E ARMADILHAS
//   - "Join a table" aparece para todos na lista vazia: quem chega pelo convite do mestre não tem personagem ainda.
//   - "Bring my characters" (move/welcome.js) só existe no endereço do app, para quem o abriu antes de o antigo mandar o que tinha.
//   - Com a sessão de uma campanha dele no ar, o cartão ganha o "Join" (useOpenOnes).
//   - Abrir pelo cartão leva o retrato e o nome até a ficha: por isso o `state: TRAVEL`.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../../data/dataContext';
import useOpenOnes from '../../hooks/useOpenOnes';
import { TRAVEL } from '../../hooks/usePageTravel';
import useWaiting from '../../hooks/useWaiting';
import { orderRoster, playedAt } from '../../pages/roster';
import { NAME_SORT } from '../../sorting';
import { bringLink } from '../../move/welcome';
import useCampaignKeys from '../../store/campaignKeys';
import useCharacterStore from '../../store/characterStore';
import useRosterStore from '../../store/rosterStore';
import { joinSession, useInSession } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { characterItems } from '../builder/characterActions';
import NewCard from './NewCard';
import PageLoading from '../common/PageLoading';
import { portraitIcon } from '../common/portraitIcon';
import CharacterCard from './CharacterCard';
import { classHue } from './classHue';
import RosterShell, { EmptyRoster } from './RosterShell';

const SORTS = [
  { value: 'played', label: 'Last played', defaultDir: 'desc', dirLabels: ['Longest ago first', 'Latest first'] },
  NAME_SORT,
  { value: 'level', label: 'Level', defaultDir: 'desc', dirLabels: ['Lowest first', 'Highest first'] },
  { value: 'class', label: 'Class', defaultDir: 'asc', dirLabels: ['A to Z', 'Z to A'] },
  { value: 'created', label: 'Created', defaultDir: 'desc', dirLabels: ['Oldest first', 'Newest first'] },
];

/** O lado Characters. */
export default function CharacterRoster({ view, foot, onNew, onImport }) {
  const navigate = useNavigate();
  const { db } = useData();
  const characters = useCharacterStore((s) => s.characters);
  const loaded = useCharacterStore((s) => s.loaded);
  const seen = useRosterStore((s) => s.seen);
  const sort = useSettingsStore((s) => s.rosterSort.characters) ?? { value: 'played', dir: 'desc' };
  const [query, setQuery] = useState('');
  const wait = useWaiting(!loaded);

  const items = useMemo(() => {
    const option = SORTS.find((o) => o.value === sort.value) ?? SORTS[0];
    return orderRoster(characters, { query, sortBy: option.value, reverse: sort.dir !== option.defaultDir, seen })[0].items;
  }, [characters, query, sort.value, sort.dir, seen]);
  const faces = useMemo(
    () => [...characters].sort((a, b) => playedAt(b, seen) - playedAt(a, seen)).map((c) => ({ key: c.id, src: c.meta.portrait, icon: portraitIcon(c), hue: classHue(c) })),
    [characters, seen],
  );

  const cards = useCampaignKeys((s) => s.cards);
  const busy = useInSession();
  const allCards = useMemo(() => Object.values(cards).flat(), [cards]);
  const open = useOpenOnes(allCards, busy);

  const newCard = <NewCard key="new" title="New Character" sub="With the guide, from a ready hero, or on a blank sheet" onClick={onNew} />;

  if (wait.on) return <PageLoading wait={wait} shape="roster" view={view} label="Loading your characters…" />;
  if (!characters.length) {
    return (
      <EmptyRoster text="No characters yet. The fire is lit, and there is room for the whole party." foot={foot}>
        {newCard}
        <NewCard icon="qr" title="Join a table" sub="Read the code your DM shows you" onClick={() => navigate('/join')} />
        <NewCard icon="importFile" title="Import" sub="A FlyBy file, a Foundry character, or several at once" onClick={onImport} />
        {bringLink() && <NewCard icon="group" title="Bring my characters" sub="From FlyBy's old address, in this browser" onClick={() => location.assign(bringLink())} />}
      </EmptyRoster>
    );
  }

  return (
    <RosterShell side="characters" view={view} sorts={SORTS} query={query} onQuery={setQuery} total={characters.length} count={items.length} newCard={newCard} foot={foot} faces={faces}>
      {items.map((c) => {
        const live = c.meta.creating ? null : cards[c.id]?.find((x) => open.includes(x.secret));
        const go = (mode) => navigate(c.meta.creating ? `/build/${c.id}/wizard` : `/${mode}/${c.id}`, { state: TRAVEL });
        return (
          <CharacterCard
            key={c.id}
            character={c}
            view={view}
            seen={seen[c.id]}
            cards={cards[c.id]}
            live={live}
            items={characterItems(c, db)}
            onPlay={() => go('play')}
            onBuild={() => go('build')}
            onJoin={() => {
              go('play');
              joinSession(c, live.secret);
            }}
          />
        );
      })}
    </RosterShell>
  );
}
