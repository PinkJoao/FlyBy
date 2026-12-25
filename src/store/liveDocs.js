// =============================================================================
// liveDocs: os documentos de jogo vivos, um dono só por documento
// =============================================================================
// O QUE FAZ
//   Guarda em memória, por id, o documento de jogo aberto (o log da ficha ou o da cena) e é o único que o
//   grava. A tela que o mostra e a sessão conectada, que recebe mensagens com qualquer tela aberta, leem e
//   mudam o MESMO documento, então uma não grava por cima da outra.
//
// FUNÇÕES
//   createLiveDocs({ load, save }): um conjunto de documentos.
//     read(id): o documento de agora, ou null enquanto carrega. subscribe(id, fn): abre o documento e avisa a
//       cada mudança; devolve a função que solta. change(id, fn, { wait }): troca pelo `doc` que fn(doc) devolver
//       e devolve o resultado dela; com `wait`, um documento fechado é aberto antes. put(id, doc): um documento só de memória.
//   Por dentro: entryOf(id), a entrada, criada se faltar; opened(id, entry), a carga; tell(entry), o aviso;
//     apply(entry, fn), a mudança com a gravação; drop(id, entry), esquece quem ninguém usa.
//   playDocs, sceneDocs: os documentos das fichas (tabela `play`) e das cenas (tabela `scenePlay`).
//
// DECISÕES E ARMADILHAS
//   - Solto por todos, o documento sai da memória depois da última gravação, e a próxima abertura lê o banco de novo:
//     outra aba pode ter gravado no meio. Trocar de página com ele em uso não relê nem pisca.
//   - As gravações entram numa fila por documento, na ordem das ações. A gravação pode devolver o documento compactado, que
//     só substitui o da memória se nada mudou enquanto gravava.
//   - Uma ação que termina depois de a tela fechar (um diálogo de rolagem) usa `wait`: parte do que está no banco, nunca
//     de uma cópia velha.
// -----------------------------------------------------------------------------

import useSettingsStore from './settingsStore';
import { getPlay, savePlay } from '../data/playRepo';
import { getScenePlay, saveScenePlay } from '../data/adventureRepo';

/**
 * Um conjunto de documentos vivos, por id.
 * @param {{ load?: (id: string) => Promise<object>, save?: (doc: object) => Promise<{ doc: object, folded: number }|void> }} [io]
 */
export function createLiveDocs({ load = null, save = null } = {}) {
  const entries = new Map();

  const tell = (entry) => entry.listeners.forEach((fn) => fn());

  const drop = (id, entry) => {
    const last = entry.queue;
    last.then(() => {
      if (entry.users === 0 && entry.queue === last && entries.get(id) === entry) entries.delete(id);
    });
  };

  const opened = (id, entry) => {
    entry.loading ??= load(id).then(
      (doc) => {
        entry.doc = doc;
        tell(entry);
      },
      () => {
        entry.loading = null;
      },
    );
    return entry.loading;
  };

  const entryOf = (id) => {
    if (!entries.has(id)) entries.set(id, { doc: null, users: 0, listeners: new Set(), queue: Promise.resolve(), loading: null });
    return entries.get(id);
  };

  const apply = (entry, fn) => {
    const result = fn(entry.doc);
    if (!result) return null;
    const next = result.doc;
    entry.doc = next;
    tell(entry);
    if (save) {
      entry.queue = entry.queue
        .then(() => save(next))
        .then((saved) => {
          if (!saved?.folded || entry.doc !== next) return;
          entry.doc = saved.doc;
          tell(entry);
        })
        .catch(() => {});
    }
    return result;
  };

  return {
    read: (id) => entries.get(id)?.doc ?? null,
    put: (id, doc) => {
      const entry = entryOf(id);
      entry.users += 1;
      entry.doc = doc;
    },
    subscribe: (id, fn) => {
      const entry = entryOf(id);
      const listener = () => fn();
      entry.users += 1;
      entry.listeners.add(listener);
      if (!entry.doc) opened(id, entry);
      return () => {
        if (!entry.listeners.delete(listener)) return;
        entry.users -= 1;
        if (entry.users === 0) drop(id, entry);
      };
    },
    change: (id, fn, { wait = false } = {}) => {
      const known = entries.get(id);
      if (known?.doc) return apply(known, fn);
      if (!wait) return null;
      const entry = entryOf(id);
      entry.users += 1;
      opened(id, entry).then(() => {
        if (entry.doc) apply(entry, fn);
        entry.users -= 1;
        if (entry.users === 0) drop(id, entry);
      });
      return null;
    },
  };
}

export const playDocs = createLiveDocs({
  load: getPlay,
  save: (doc) => savePlay(doc, { limits: useSettingsStore.getState().playHistory }),
});

export const sceneDocs = createLiveDocs({ load: getScenePlay, save: saveScenePlay });
