// =============================================================================
// usePlaySheet: a ficha de um personagem como o modo de jogo a lê
// =============================================================================
// O QUE FAZ
//   Junta o personagem derivado, o documento de jogo e a forma atual no catálogo que a tela mostra. O Play e a sessão conectada, que responde
//   com qualquer página aberta (components/session/SessionSheet), leem daqui a mesma ficha.
//
// FUNÇÕES
//   usePlaySheet({ character, db, derived }): { play, derived, catalog, baseCatalog, bestiary, formBlock }. `play` é o usePlayDoc; `derived`, a ficha com o que
//     foi aprendido no descanso (engine/restLearn); `catalog`, o da tela
//     (engine/playView); `formBlock`, o bloco da forma, ou null.
//
// DECISÕES E ARMADILHAS
//   - O bestiário só é lido com uma forma ou uma invocação em jogo.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import { derivePlayCatalog } from '../engine/playCatalog';
import { formStats } from '../engine/playForms';
import { screenCatalog } from '../engine/playView';
import { withLearned } from '../engine/restLearn';
import useBestiary from './useBestiary';
import usePlayDoc from './usePlayDoc';

export default function usePlaySheet({ character, db, derived }) {
  const play = usePlayDoc(character.id);
  const modifiers = play.state?.modifiers;
  const live = useMemo(() => withLearned(derived, modifiers), [derived, modifiers]);
  const baseCatalog = useMemo(() => derivePlayCatalog(character, db, { derived: live }), [character, db, live]);
  const form = play.state?.form ?? null;
  const bestiary = useBestiary((play.state?.summons?.length ?? 0) > 0 || !!form);
  const formBlock = form ? bestiary.list.find((m) => m.name === form.ref?.name && m.source === form.ref?.source) ?? null : null;
  const resourceMax = play.state?.resourceMax;
  const pactWeapon = play.state?.pactWeapon ?? null;
  const catalog = useMemo(
    () => screenCatalog(baseCatalog, { form, resourceMax, pactWeapon, modifiers }, form && formBlock ? formStats(formBlock) : null),
    [baseCatalog, form, formBlock, resourceMax, pactWeapon, modifiers],
  );
  return { play, derived: live, catalog, baseCatalog, bestiary, formBlock };
}
