// =============================================================================
// usePortraitFaces: os primeiros retratos sugeridos para um personagem
// =============================================================================
// O QUE FAZ
//   Os retratos do catálogo que mais combinam com a ficha, sempre os mesmos para o mesmo personagem.
//
// FUNÇÕES
//   seedOf(id): um número tirado do id.
//   usePortraitFaces(character, count): { items, failed }; `items` vem vazio enquanto o catálogo não chega.
//
// DECISÕES E ARMADILHAS
//   - A semente vem do id: sorteada a cada abertura, o rosto que a pessoa viu há pouco sumia ao voltar à tela.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import { characterPortraitTags, rankPortraits } from '../../engine/portraitSuggestions';
import { usePortraitIndex } from './usePortraitIndex';

const seedOf = (id) => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7);

/** Os `count` retratos sugeridos. */
export function usePortraitFaces(character, count) {
  const { data, failed } = usePortraitIndex();
  const tags = characterPortraitTags(character).join('|');
  const items = useMemo(
    () => (data ? rankPortraits(data, tags.split('|').filter(Boolean), { seed: seedOf(character.id), limit: count }).items : []),
    [data, tags, character.id, count],
  );
  return { items, failed };
}
