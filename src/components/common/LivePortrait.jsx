// =============================================================================
// LivePortrait: o retrato em cena, na ficha do personagem e na do monstro
// =============================================================================
// O QUE FAZ
//   Atrás da figura, uma paisagem no matiz da classe ou do tipo da criatura (Landscape). O mouse, ou o dedo na horizontal, inclina o
//   retrato e move os planos: a figura vem para a frente, a lua fica longe (DDL-0484). Por cima, a vida dele (PortraitLife), nos `children`.
//
// FUNÇÕES
//   LivePortrait(props): `src` e `icon` (sem imagem, o ícone), `hue` e `seed` (a paisagem), `round` com `size` (o token redondo do monstro);
//     sem `round`, a imagem inteira, como sempre foi. `onClick` abre a imagem; `travel` marca o retrato que viaja do cartão à ficha.
//
// DECISÕES E ARMADILHAS
//   - A paisagem só aparece onde a imagem é transparente: uma foto opaca a cobre inteira, e fica só a profundidade e o reflexo.
//   - Quem se inclina é o botão; quem é medido é a caixa em volta, que não gira (useCardTilt).
//   - `data-stage` é a caixa que a vida do retrato procura: o tranco do golpe é dela.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import useCardTilt from '../../hooks/useCardTilt';
import Landscape from '../home/Landscape';
import Icon from './Icon';
import Thumb from './Thumb';
import styles from './LivePortrait.module.css';

/**
 * O retrato em cena.
 * @param {{ src?: string|null, icon?: string, alt?: string, title?: string, hue: number, seed: string, round?: boolean, size?: number, side?: string|null, travel?: boolean, onClick?: Function|null, children?: any }} props
 */
export default function LivePortrait({ src = null, icon = 'portrait', alt = '', title, hue, seed, round = false, size = 88, side = null, travel = false, onClick = null, children = null }) {
  const stage = useRef(null);
  useCardTilt(stage, true, true);
  const cls = [styles.face, round && styles.round, src && styles.filled, side && styles[side]].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'span';
  return (
    <div ref={stage} className={styles.stage} style={{ '--hue': hue, '--size': `${size}px` }} data-tilt="" data-stage="">
      <Tag {...(onClick ? { type: 'button', onClick, title, 'aria-label': title } : { 'aria-hidden': true })} className={cls} data-tilt-face="" {...(travel ? { 'data-travel': 'portrait' } : {})}>
        <Landscape name={seed} hue={hue} className={styles.scene} />
        {round
          ? <Thumb src={src} icon={icon} width={size * 2} className={styles.thumb} />
          : src ? <img className={styles.figure} src={src} alt={alt} /> : <span className={styles.icon}><Icon name={icon} /></span>}
        <span className={styles.glare} aria-hidden="true" />
        <span className={styles.flash} data-flash="" aria-hidden="true" />
      </Tag>
      {children}
    </div>
  );
}
