// =============================================================================
// creatures: o bestiário pronto para uso, lido uma vez por fonte
// =============================================================================
// O QUE FAZ
//   Guarda na memória as criaturas da fonte ativa, já com o `_copy` resolvido (data/bestiary.js dá a lista crua, do pacote, do
//   aparelho ou da rede). Servem o useBestiary (as telas) e os links {@creature} do texto (EntryContent).
//
// FUNÇÕES
//   fits(db, key): o que está guardado serve para este db e esta fonte.
//   creaturesFor(db, source): a promessa da lista; chamadas juntas dividem a mesma leitura.
//   creaturesNow(db, source): a lista, se já está na memória, ou null.
//
// DECISÕES E ARMADILHAS
//   - Cada tela do mestre relia o bestiário inteiro do aparelho ao abrir (4.528 criaturas numa fonte de dados): quase 1 s por
//     página num processador 4x mais lento, e a tela vazia a cada volta (DDL-0429).
//   - Só a última fonte fica: trocar a fonte, ou atualizar os dados (o `db` é outro objeto), lê de novo. Uma falha não
//     fica guardada: a próxima chamada tenta outra vez.
// -----------------------------------------------------------------------------

import { loadBestiary } from './bestiary';
import { resolveCopies } from '../selector/copy';

let kept = null;

/** O guardado serve para este db e esta fonte? */
const fits = (db, key) => kept?.db === db && kept.key === key;

/** A promessa das criaturas da fonte. */
export function creaturesFor(db, source) {
  const key = JSON.stringify(source ?? null);
  if (fits(db, key)) return kept.promise;
  const mine = { db, key, list: null };
  mine.promise = loadBestiary({ db, source }).then(
    (raw) => {
      mine.list = resolveCopies(raw ?? []);
      return mine.list;
    },
    (error) => {
      if (kept === mine) kept = null;
      throw error;
    },
  );
  kept = mine;
  return mine.promise;
}

/** As criaturas da fonte, se já estão na memória, ou null. */
export function creaturesNow(db, source) {
  return fits(db, JSON.stringify(source ?? null)) ? kept.list : null;
}
