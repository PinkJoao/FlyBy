// =============================================================================
// useArtViewer: abre a imagem de uma criatura em tela cheia
// =============================================================================
// O QUE FAZ
//   Mostra na hora o que já se tem (a imagem do mestre, ou o token) e, quando a arte grande chega, a põe na frente do token.
//
// FUNÇÕES
//   useArtViewer(): (raw, { img, name, actions }) => void.
//
// DECISÕES E ARMADILHAS
//   - A imagem do mestre continua a primeira: foi ele quem a escolheu.
// -----------------------------------------------------------------------------

import { useCallback } from 'react';
import { artOf } from '../data/creatureArt';
import { useData } from '../data/dataContext';
import { creatureArt } from '../selector/entities/creature';
import useImageViewerStore, { showImageViewer } from '../store/imageViewerStore';

/** O jeito de abrir a imagem de uma criatura. */
export default function useArtViewer() {
  const { source } = useData();
  return useCallback((raw, { img = null, name, actions = [] } = {}) => {
    const token = creatureArt(raw).src;
    const first = img ?? token;
    if (!first) return;
    const alt = name ?? raw?.name ?? '';
    showImageViewer([{ src: first, alt }], 0, actions);
    artOf(raw, source).then((art) => {
      if (!art.length) return;
      const list = [img && { src: img }, ...art, token && { src: token }].filter(Boolean).map((x) => ({ ...x, alt }));
      useImageViewerStore.getState().fill(first, list);
    });
  }, [source]);
}
