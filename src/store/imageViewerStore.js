// =============================================================================
// imageViewerStore: o visualizador de imagem em tela cheia (Zustand)
// =============================================================================
// O QUE FAZ
//   Como o glossaryStore e o dialogStore: um singleton que a UI (ImageViewer,
//   montado UMA vez no App) só LÊ, e que qualquer imagem clicável aciona. Guarda o
//   array inteiro, para o carrossel navegar em tela cheia, e o índice atual.
//   `images` é uma lista de `{ src, alt?, credit? }` (campos extras passam para as
//   ações). Uma ação aceita `when(cur)` e `keepOpen`. `actions` são botões
//   opcionais sob a imagem (`{ label, onClick?, tone?, icon? }`; com `icon` o botão
//   é redondo, e `tone` 'success' ou 'danger' o pinta), como o Trocar/Remover
//   da imagem de item do inventário; `onClick(image, index)` recebe a imagem que
//   está na tela.
//
// FUNÇÕES
//   useImageViewerStore: o store: show(images, index, actions), hide(),
//     fill(first, images), que completa a lista aberta com o que chegou depois, e setIndex(i), que navega com wrap-around.
//   showImageViewer(images, index, actions): abre; aceita uma lista ou uma única
//     string de src.
// -----------------------------------------------------------------------------

import { create } from 'zustand';

const useImageViewerStore = create((set, get) => ({
  open: false,
  images: [],
  index: 0,
  actions: [],

  show: (images, index = 0, actions = null) => {
    const list = (images ?? []).filter((im) => im && im.src);
    if (list.length === 0) return;
    const n = list.length;
    set({ open: true, images: list, index: ((index % n) + n) % n, actions: actions ?? [] });
  },

  hide: () => set({ open: false }),

  /** Põe mais imagens na lista aberta, se ela ainda é a que começa por `first`; volta à primeira. */
  fill: (first, images) => {
    if (get().open && get().images[0]?.src === first && get().index === 0) set({ images });
  },

  /** Navega com wrap-around (o carrossel é circular). */
  setIndex: (i) => {
    const n = get().images.length;
    if (n) set({ index: ((i % n) + n) % n });
  },
}));

/** Abre o visualizador: uma lista com índice inicial, ou uma única src. */
export function showImageViewer(images, index = 0, actions = null) {
  const list = typeof images === 'string' ? [{ src: images }] : images;
  useImageViewerStore.getState().show(list, index, actions);
}

export default useImageViewerStore;
