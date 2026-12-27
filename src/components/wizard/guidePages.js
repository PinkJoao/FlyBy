// =============================================================================
// guidePages: as páginas de uma etapa do guia e o botão principal do rodapé
// =============================================================================
// O QUE FAZ
//   Uma etapa do guia pode ter várias PÁGINAS: em geral a primeira é o
//   carrossel e a segunda o que a escolha abre. O Wizard guarda a página atual e
//   o rodapé anda por elas (Next vai à próxima página antes da próxima etapa; Back
//   volta uma página). A etapa também pode trocar o rótulo e a ação do botão
//   principal do rodapé ("Choose Fighter"), para não haver um botão de escolher e
//   outro de avançar.
//
// FUNÇÕES
//   GuideContext: o contexto que o Wizard fornece.
//   useGuidePage(count, names): registra quantas páginas a etapa tem e devolve a atual (fora
//     do guia, a última: só a escolha, sem a introdução). `names` dá nome às páginas no botão principal ("Next: Personality").
//   useGuidePrimary(label, onClick): troca o botão principal do rodapé enquanto
//     `label` não for nulo.
//   useGuideNeed(label): o que falta NESTA página (null quando nada): o botão principal o diz e leva até ele, em qualquer página.
//   useGuideHelp(label, onClick): o botão de interrogação do rodapé, enquanto a parada estiver na tela.
//   useGuideFits(): { fits, setFits, asked, setAsked }, as classes sugeridas pelas três perguntas (null no guia de nível).
//   useGuideNav(): `next({ force })` (próxima página ou etapa; `force` ignora a trava de
//     escolha que falta, para quem acabou de escolher) e `page(n)` (vai a uma página).
//
// DECISÕES E ARMADILHAS
//   - A etapa calcula a própria página com o próprio `count` (não espera o registro
//     no Wizard): ao voltar de uma etapa à anterior o Wizard pede a ÚLTIMA página com
//     um número grande, e a etapa o corta sem mostrar a introdução por um instante.
//   - O rótulo do botão principal vai para o estado do Wizard só quando muda; a ação
//     fica numa ref atualizada a cada commit, senão o objeto novo a cada render
//     faria um laço de renderização.
// -----------------------------------------------------------------------------

import { createContext, useContext, useEffect, useRef } from 'react';

export const GuideContext = createContext(null);

/** Registra quantas páginas a etapa tem e devolve a atual. */
export function useGuidePage(count, names = null) {
  const ctx = useContext(GuideContext);
  const { setPages, setNames } = ctx ?? {};
  useEffect(() => {
    setPages?.(count);
  }, [setPages, count]);
  const said = names?.join('|') ?? null;
  useEffect(() => {
    if (said == null || !setNames) return undefined;
    setNames(said.split('|'));
    return () => setNames(null);
  }, [setNames, said]);
  if (!ctx) return count - 1;
  return Math.max(0, Math.min(ctx.page, count - 1));
}

/** Troca o botão principal do rodapé do guia enquanto `label` não for nulo. */
export function useGuidePrimary(label, onClick) {
  const ctx = useContext(GuideContext);
  const setPrimary = ctx?.setPrimary;
  const action = useRef(onClick);
  useEffect(() => {
    action.current = onClick;
  });
  useEffect(() => {
    if (!setPrimary) return undefined;
    setPrimary(label ? { label, run: () => action.current?.() } : null);
    return () => setPrimary(null);
  }, [setPrimary, label]);
}

/** Diz o que falta nesta página, ou null. */
export function useGuideNeed(label) {
  const setNeed = useContext(GuideContext)?.setNeed;
  useEffect(() => {
    if (!setNeed) return undefined;
    setNeed(label);
    return () => setNeed(null);
  }, [setNeed, label]);
}

/** Põe o botão de interrogação no rodapé enquanto a etapa estiver na tela. */
export function useGuideHelp(label, onClick) {
  const setHelp = useContext(GuideContext)?.setHelp;
  const action = useRef(onClick);
  useEffect(() => {
    action.current = onClick;
  });
  useEffect(() => {
    if (!setHelp) return undefined;
    setHelp({ label, run: () => action.current?.() });
    return () => setHelp(null);
  }, [setHelp, label]);
}

/** A navegação do guia para a etapa (null fora do guia). */
export function useGuideNav() {
  return useContext(GuideContext)?.nav ?? null;
}

/** As classes sugeridas e se a ajuda já se ofereceu, ou null fora do guia de criação. */
export function useGuideFits() {
  return useContext(GuideContext)?.suggested ?? null;
}
