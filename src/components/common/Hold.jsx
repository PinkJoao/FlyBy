// =============================================================================
// Hold: a tela que fica como estava enquanto a seguinte não chega
// =============================================================================
// O QUE FAZ
//   Com `still`, não redesenha o que tem dentro. O combate acaba nos dados antes de a página da cena entrar: sem isso a tela apagava no meio do caminho, e a
//   troca animada (hooks/usePageTravel.js) partia do vazio.
//
// FUNÇÕES
//   Hold({ still, children }): o que está dentro, ou o último que esteve.
//
// DECISÕES E ARMADILHAS
//   - É uma classe porque só o shouldComponentUpdate segura os filhos sem guardar nada durante o desenho.
//   - Precisa ficar no MESMO lugar da árvore nos dois retornos da página; noutro, ela nasce de novo e não tem o que segurar.
// -----------------------------------------------------------------------------

import { Component } from 'react';

/** Segura os filhos como estavam enquanto `still`. */
export default class Hold extends Component {
  shouldComponentUpdate(next) {
    return !next.still;
  }

  render() {
    return this.props.children ?? null;
  }
}
