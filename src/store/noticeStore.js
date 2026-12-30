// =============================================================================
// noticeStore: o aviso que está no pé da tela
// =============================================================================
// O QUE FAZ
//   Guarda UM aviso por vez (o NoticeHost o desenha; quem avisa chama `notify`, components/common/notify.js).
//
// FUNÇÕES
//   show(text, more): troca o aviso atual por este; `more.about`, do que ele fala. hide(id): tira aquele aviso, se ainda é o atual.
//   drop(about): tira o aviso que fala disso, quando a pessoa já o tem à vista.
//
// DECISÕES E ARMADILHAS
//   - Um por vez, sem fila: o que acabou de acontecer vale mais que o anterior, e uma fila mostraria avisos atrasados.
//   - O `id` novo a cada aviso faz o mesmo texto entrar de novo e recomeçar o tempo.
// -----------------------------------------------------------------------------

import { create } from 'zustand';

let seq = 0;

const useNoticeStore = create((set) => ({
  notice: null,

  /** Troca o aviso atual. */
  show: (text, more = {}) => {
    seq += 1;
    set({ notice: { id: seq, text, ...more } });
  },

  /** Tira o aviso `id`; um mais novo fica. */
  hide: (id) => set((s) => (s.notice?.id === id ? { notice: null } : s)),

  /** Tira o aviso que fala disso. */
  drop: (about) => set((s) => (about && s.notice?.about === about ? { notice: null } : s)),
}));

export default useNoticeStore;
