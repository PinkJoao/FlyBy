// =============================================================================
// HpBar: a barra fina de pontos de vida, que mostra o golpe
// =============================================================================
// O QUE FAZ
//   A fração de PV que sobra, na cor do corte (verde, amarela, vermelha). Ao perder, o pedaço perdido fica aceso atrás por um
//   momento e então escoa; ao curar, a barra enche (DDL-0432). A mesma no quadro Hit Points do jogador e da criatura, na lista
//   e na faixa de iniciativa do mestre.
//
// FUNÇÕES
//   HpBar({ v, className }): a barra de { current, max }; `className` só posiciona (a altura é a variável --hp-bar-h).
//
// DECISÕES E ARMADILHAS
//   - Verde acima da metade, amarela até um quarto e vermelha abaixo (o mesmo corte do "Bloodied" à metade); quem caiu é a
//     barra vazia.
//   - O rastro é só CSS: a mesma largura da barra, com um atraso. Na cura ele fica escondido atrás dela.
//   - Os PV temporários não entram: eles não são PV, e o quadro já os diz por escrito.
//   - É `aria-hidden`: o número está ao lado. Onde a mesma tela troca de criatura, dê uma `key` com o id dela, senão a troca
//     parece um golpe.
// -----------------------------------------------------------------------------

import styles from './HpBar.module.css';

/**
 * A barra de pontos de vida.
 * @param {{ v: { current: number, max: number }, className?: string }} props
 */
export default function HpBar({ v, className }) {
  const left = v.max ? Math.max(0, Math.min(1, v.current / v.max)) : 0;
  const tone = left > 0.5 ? styles.ok : left > 0.25 ? styles.mid : styles.low;
  const width = `${left * 100}%`;
  return (
    <span className={className ? `${styles.bar} ${className}` : styles.bar} aria-hidden="true" data-hp-bar="">
      <span className={styles.trail} style={{ width }} />
      <span className={`${styles.fill} ${tone}`} style={{ width }} />
    </span>
  );
}
