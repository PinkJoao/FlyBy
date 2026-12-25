// =============================================================================
// useBestiary: o bestiário na tela, carregado só quando preciso
// =============================================================================
// O QUE FAZ
//   Dá à tela as criaturas da fonte ativa (data/bestiary.js): carrega sozinho
//   quando `needed` liga (há summon ativo), e `load()` carrega na hora e devolve a
//   lista (ao conjurar uma magia que invoca). A lista sai com o `_copy` resolvido.
//
// FUNÇÕES
//   useBestiary(needed): { list, loading, error, load }.
//
// DECISÕES E ARMADILHAS
//   - A leitura e a guarda são do data/creatures.js, uma por fonte para o app inteiro (DDL-0429): a segunda tela que pede o
//     bestiário já nasce com a lista, sem espera. Trocar a fonte descarta a anterior.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useData } from '../data/dataContext';
import { creaturesFor, creaturesNow } from '../data/creatures';
import useCreatureStore from '../store/creatureStore';
import { withOwn } from '../schema/ownCreature';

/** O bestiário da fonte ativa: { list, loading, error, load }. */
export default function useBestiary(needed) {
  const { db, source } = useData();
  const key = JSON.stringify(source ?? null);
  const [got, setGot] = useState(() => {
    const list = creaturesNow(db, source);
    return { key: list ? key : null, list, error: null };
  });

  const load = useCallback(() => {
    if (got.key === key && got.list) return Promise.resolve(got.list);
    return creaturesFor(db, source).then(
      (list) => {
        setGot({ key, list, error: null });
        return list;
      },
      (error) => {
        setGot({ key, list: null, error });
        return [];
      },
    );
  }, [db, source, key, got]);

  useEffect(() => {
    if (needed && got.key !== key) load();
  }, [needed, key, got.key, load]);

  const own = useCreatureStore((s) => s.items);
  const ready = useCreatureStore((s) => s.loaded);
  useEffect(() => {
    if (needed && !ready) useCreatureStore.getState().load();
  }, [needed, ready]);

  const current = got.key === key ? got : { list: null, error: null };
  const list = useMemo(() => withOwn(current.list, own), [current.list, own]);
  return { list, loading: !!needed && ((!current.list && !current.error) || !ready), error: current.error, load };
}
