// =============================================================================
// SessionSheet: a ficha de quem está numa sessão, viva em qualquer página
// =============================================================================
// O QUE FAZ
//   Enquanto este aparelho está numa sessão, manda os sinais do personagem ao mestre, faz o que ele manda (dano, cura, condições, efeitos) e
//   acompanha a rodada do combate dele, com o jogador no Build, na lista de personagens ou em outra ficha. Não desenha nada.
//
// FUNÇÕES
//   SessionSheet(): a ficha do personagem da sessão, ou nada.
//   Sheet({ character }): por dentro, a ficha derivada e os três ofícios.
//
// DECISÕES E ARMADILHAS
//   - Carregado só numa sessão (React.lazy): traz o catálogo de jogo, que a tela inicial não precisa.
//   - A rolagem continua da ficha aberta em jogo (hooks/useTableAsks): o cartão leva até ela.
//   - Trata um pedido por vez: cada um muda a lista, e a mudança chama o próximo.
// -----------------------------------------------------------------------------

import { useEffect, useMemo } from 'react';
import { useData } from '../../data/dataContext';
import { alliesOf } from '../../engine/allies';
import { summonGroupView } from '../../engine/playSummons';
import { auraOf, effectiveAc, effectiveDefenses, effectiveSenses, effectiveSpeeds } from '../../engine/playEffects';
import { vitals } from '../../engine/playHealth';
import { spentOf } from '../../engine/playCombat';
import { namesFor } from '../../engine/reactions';
import { sheetReactions } from '../../engine/reactionsNow';
import { resolveSpellObj } from '../../engine/spells';
import { guardsOf } from '../../engine/situation';
import { bodyOf } from '../../engine/surroundings';
import { testBreakdown } from '../../engine/playChecks';
import { currentPlayState } from '../../engine/playState';
import { deriveFromDb } from '../../engine/resolve';
import useBestiary from '../../hooks/useBestiary';
import { pickCreature } from '../../selector/entities/creature';
import usePlaySheet from '../../hooks/usePlaySheet';
import useSessionVitals from '../../hooks/useSessionVitals';
import useTableSync from '../../hooks/useTableSync';
import useCharacterStore from '../../store/characterStore';
import { playDocs } from '../../store/liveDocs';
import useSessionStore, { isOver, setReacts, watchGifts } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { serveAsk } from '../../store/sheetDesk';

const NO_HP = { current: 0, max: 0 };

function Sheet({ character }) {
  const { db } = useData();
  const derived = useMemo(() => deriveFromDb(character, db), [character, db]);
  const { play, catalog } = usePlaySheet({ character, db, derived });
  const asks = useSessionStore((s) => s.guest?.asks);
  const askFirst = useSettingsStore((s) => s.askFirst);
  const { state, record } = play;
  const saves = useMemo(() => Object.fromEntries(catalog.checks.abilities.map((a) => [a.ability, a.save])), [catalog]);

  const passives = useMemo(() => (state ? Object.fromEntries(catalog.checks.skills.map((s) => [s.skill, 10 + testBreakdown(catalog, state, { type: 'skill', id: s.skill }).total])) : null), [catalog, state]);

  const summons = state?.summons;
  const bestiary = useBestiary(!!summons?.length);
  const allies = useMemo(() => alliesOf((summons ?? []).map((g) => summonGroupView(g, pickCreature(bestiary.list, g.ref?.name, g.ref?.source), catalog.features ?? []))), [summons, bestiary.list, catalog]);

  const reacts = useMemo(() => (state ? sheetReactions({ catalog, state, conditionOf: (s) => resolveSpellObj(db, s.name, s.source)?.time?.find((t) => t.unit === 'reaction')?.condition }) : []), [catalog, state, db]);
  useEffect(() => setReacts(reacts), [reacts]);

  const body = useMemo(() => (state ? bodyOf({
    con: catalog.checks.abilities.find((a) => a.ability === 'con')?.score ?? 10,
    defenses: effectiveDefenses(catalog, state),
    speeds: effectiveSpeeds(catalog, state),
    heavy: ['medium', 'heavy'].includes(derived.armorClass?.armorSlot),
    senses: effectiveSenses(derived.senses, state),
  }) : null), [catalog, state, derived]);

  useSessionVitals(character.id, !!state, {
    hp: state ? vitals(state, catalog) : NO_HP,
    ac: state ? effectiveAc(catalog, state) : null,
    conditions: state?.conditions,
    concentration: state?.concentration,
    saves,
    passives,
    aura: state ? auraOf(state, catalog) : null,
    guards: guardsOf(state?.modifiers),
    allies,
    body,
    counter: namesFor(reacts, 'cast').length > 0,
    used: state?.combat ? spentOf(state.combat.used) : null,
  });
  useTableSync({ characterId: character.id, state, catalog, record });
  useEffect(() => {
    if (state && asks?.length) serveAsk({ characterId: character.id, catalog, record, askFirst });
  }, [asks, askFirst, state, catalog, character.id, record]);
  const gifts = useSessionStore((s) => s.guest?.gifts);
  useEffect(() => {
    if (state && gifts?.length) watchGifts(currentPlayState(playDocs.read(character.id)));
  }, [state, gifts, character.id]);
  return null;
}

export default function SessionSheet() {
  const id = useSessionStore((s) => (s.guest && !isOver(s.guest.status) ? s.guest.characterId : null));
  const character = useCharacterStore((s) => (id ? s.characters.find((c) => c.id === id) : null));
  return character ? <Sheet key={id} character={character} /> : null;
}
