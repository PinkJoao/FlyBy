// =============================================================================
// DieShape: um dado na silhueta colorida da forma dele
// =============================================================================
// O QUE FAZ
//   Desenha o dado do histórico e dos botões que rolam: o d4 em triângulo verde, o d20 em hexágono laranja, com o valor dentro ou vazio.
//
// FUNÇÕES
//   DieShape({ faces, value, className, title }): o dado; sem `value`, só enfeita; o resto vai no svg. DIE_SHAPES guarda o contorno, a face e a faceta de cada tipo.
//
// DECISÕES E ARMADILHAS
//   - O d100 usa o d10; um dado sem forma, o círculo. As cores são os tokens --die-*, mais sóbrios no tema papel.
// -----------------------------------------------------------------------------

import styles from './DieShape.module.css';

/**
 * A silhueta de cada dado, no estilo do rolador do Google: o contorno, a
 * face da frente (mais clara) e a faceta de baixo (mais escura).
 */
const DIE_SHAPES = {
  4: {
    base: '16,1.5 31,29.5 1,29.5',
    face: null,
    shade: null,
    y: 21.5
  },
  6: {
    base: '3,3 29,3 29,29 3,29',
    face: null,
    shade: null,
    y: 16.5
  },
  8: {
    base: '16,1 30,9 30,23 16,31 2,23 2,9',
    face: '16,1 30,23 2,23',
    shade: '2,23 30,23 16,31',
    y: 17
  },
  10: {
    base: '16,1 30,12 30,19 16,31 2,19 2,12',
    face: '16,1 26,16 16,25 6,16',
    shade: '2,19 6,16 16,25 26,16 30,19 16,31',
    y: 16
  },
  12: {
    base: '16.0,1.0 24.8,3.9 30.3,11.4 30.3,20.6 24.8,28.1 16.0,31.0 7.2,28.1 1.7,20.6 1.7,11.4 7.2,3.9',
    face: '16.0,7.5 24.1,13.4 21.0,22.9 11.0,22.9 7.9,13.4',
    shade: null,
    y: 16.5
  },
  20: {
    base: '16,1 29.5,8.5 29.5,23.5 16,31 2.5,23.5 2.5,8.5',
    face: '16,6 26,23 6,23',
    shade: '2.5,23.5 6,23 26,23 29.5,23.5 16,31',
    y: 17.5
  }
};

/** Um dado na silhueta colorida da forma dele (d4 triângulo verde, d20 hexágono laranja...), com o valor dentro. */
export default function DieShape({ faces, value = null, className = '', title = null, ...rest }) {
  const shape = DIE_SHAPES[faces === 100 ? 10 : faces];
  const text = String(value ?? '');
  const kind = shape ? `d${faces === 100 ? 10 : faces}` : 'other';
  return (
    <svg className={`${styles.die} ${styles[kind]} ${className}`} viewBox="0 0 32 32" {...rest} {...(value == null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `d${faces}: ${text}` })}>
      {title && <title>{title}</title>}
      {shape ? <polygon data-base="" className={styles.base} points={shape.base} /> : <circle data-base="" className={styles.base} cx="16" cy="16" r="14.5" />}
      {shape?.face && <polygon className={styles.face} points={shape.face} />}
      {shape?.shade && <polygon className={styles.shade} points={shape.shade} />}
      {text && <text x="16" y={shape?.y ?? 16.5} fontSize={text.length > 2 ? 9 : text.length > 1 ? 11 : 13}>{text}</text>}
    </svg>
  );
}
