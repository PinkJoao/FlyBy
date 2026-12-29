// =============================================================================
// Reshape: o que muda de forma na página desliza até o lugar novo
// =============================================================================
// O QUE FAZ
//   Posto dentro de uma página, anima a troca quando `at` muda: tira a foto dos pedaços marcados com `data-flip` antes de a tela mudar e os leva ao lugar novo
//   depois (src/reshape.js). Não desenha nada.
//
// FUNÇÕES
//   Reshape({ at, root }): `at` é o estado que muda a forma (o modo, a luta); `root()` devolve o elemento da página.
//
// DECISÕES E ARMADILHAS
//   - Uma classe, a única do app: só o getSnapshotBeforeUpdate roda ANTES de o React mexer no DOM. Assim serve para qualquer troca, venha de um botão, do voltar
//     do celular ou da mesa, e não só para a que passa por quem chamaria a foto.
// -----------------------------------------------------------------------------

import { Component } from 'react';
import { flip, snapshot } from '../../reshape';

export default class Reshape extends Component {
  getSnapshotBeforeUpdate(prev) {
    return prev.at === this.props.at ? null : snapshot(this.props.root());
  }

  componentDidUpdate(prev, state, snap) {
    if (snap) flip(this.props.root(), snap);
  }

  render() {
    return null;
  }
}
