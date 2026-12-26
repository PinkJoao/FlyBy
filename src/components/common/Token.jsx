// =============================================================================
// Token: o retrato redondo de quem está na mesa
// =============================================================================
// O QUE FAZ
//   A imagem de uma criatura, de um NPC ou de um personagem num círculo, com a borda dizendo de que lado está. Sem imagem, o ícone
//   (o do tipo da criatura, ou o de retrato).
//
// FUNÇÕES
//   Token(props): `art` ({ src, icon }), `size` em px, `side` ('ally' ou 'foe'; sem ele, a borda neutra). Com `onClick`, um botão com
//     o nome `label`. `wound` é a palavra do woundWord: Bloodied risca o retrato, Down o apaga. `hp`: quando desce, o retrato treme.
//
// DECISÕES E ARMADILHAS
//   - O risco só diz o que já está escrito ao lado: quem não pode ver os PV de um monstro recebe só a palavra, e nada quando nem ela vai (DDL-0484).
//   - Sem `onClick` é só enfeite (`aria-hidden`): o nome está sempre escrito ao lado.
//   - A imagem vem pelo Thumb, já pequena; sem internet, fica o ícone.
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import { DUR, play } from '../../motion';
import Thumb from './Thumb';
import styles from './Token.module.css';

const WOUND = { Bloodied: 'bloodied', Down: 'down' };

export default function Token({ art, size = 32, side = null, className = '', onClick = null, label = '', wound = null, hp = null }) {
  const ref = useRef(null);
  const was = useRef(hp);
  useEffect(() => {
    const hurt = hp != null && was.current != null && hp < was.current;
    was.current = hp;
    if (hurt) play(ref.current, [{ transform: 'none' }, { transform: 'translateX(-4px)', boxShadow: '0 0 0 3px var(--danger)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: DUR.big });
  }, [hp]);
  const cls = [styles.token, side && styles[side], WOUND[wound] && styles[WOUND[wound]], className].filter(Boolean).join(' ');
  const face = <><Thumb src={art?.src} icon={art?.icon ?? 'portrait'} width={size} className={styles.face} />{WOUND[wound] && <svg className={styles.wound} viewBox="0 0 32 32" aria-hidden="true"><path d={wound === 'Down' ? 'M7 7L25 25M25 7L7 25' : 'M11 5L7 20M19 6l-5 20M26 10l-5 17'} /></svg>}</>;
  const style = { '--token': `${size}px` };
  if (onClick) return <button ref={ref} type="button" className={`${cls} ${styles.tap}`} style={style} onClick={onClick} aria-label={label} title={label}>{face}</button>;
  return <span ref={ref} className={cls} style={style} aria-hidden="true">{face}</span>;
}
