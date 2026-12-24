// =============================================================================
// Token: o retrato redondo de quem está na mesa
// =============================================================================
// O QUE FAZ
//   A imagem de uma criatura, de um NPC ou de um personagem num círculo, com a borda dizendo de que lado está. Sem imagem, o ícone
//   (o do tipo da criatura, ou o de retrato).
//
// FUNÇÕES
//   Token(props): `art` ({ src, icon }), `size` em px, `side` ('ally' ou 'foe'; sem ele, a borda neutra). Com `onClick`, um botão com
//     o nome `label`.
//
// DECISÕES E ARMADILHAS
//   - Sem `onClick` é só enfeite (`aria-hidden`): o nome está sempre escrito ao lado.
//   - A imagem vem pelo Thumb, já pequena; sem internet, fica o ícone.
// -----------------------------------------------------------------------------

import Thumb from './Thumb';
import styles from './Token.module.css';

export default function Token({ art, size = 32, side = null, className = '', onClick = null, label = '' }) {
  const cls = [styles.token, side && styles[side], className].filter(Boolean).join(' ');
  const face = <Thumb src={art?.src} icon={art?.icon ?? 'portrait'} width={size} className={styles.face} />;
  const style = { '--token': `${size}px` };
  if (onClick) return <button type="button" className={`${cls} ${styles.tap}`} style={style} onClick={onClick} aria-label={label} title={label}>{face}</button>;
  return <span className={cls} style={style} aria-hidden="true">{face}</span>;
}
