// =============================================================================
// hpTone: a cor da barra de PV de um membro (a faixa e a lista de iniciativa do mestre)
// =============================================================================
// O QUE FAZ
//   A classe da cor da barra de PV pela fração que sobra, a mesma na InitiativeStrip e na InitiativeList (DDL-0407).
//
// FUNÇÕES
//   hpTone(v): a classe (.barOk, .barMid, .barLow do ScenePlay.module.css) para { current, max }.
//
// DECISÕES E ARMADILHAS
//   - Verde acima da metade, amarela até um quarto e vermelha abaixo (o mesmo corte do "Bloodied" à metade); o caído
//     é a barra vazia.
//   - Fica num arquivo só dela: um componente que exporta uma função quebra o fast refresh (react-refresh/only-export-components).
// -----------------------------------------------------------------------------

import styles from './ScenePlay.module.css';

/** A classe da cor da barra pela fração do PV. */
export function hpTone(v) {
  const f = v.max ? v.current / v.max : 0;
  return f > 0.5 ? styles.barOk : f > 0.25 ? styles.barMid : styles.barLow;
}
