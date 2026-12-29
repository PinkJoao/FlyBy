// =============================================================================
// NameDice: o dado no canto direito do campo do nome
// =============================================================================
// O QUE FAZ
//   Envolve um campo de nome e põe um dado à direita dele: cada toque troca o nome por outro, da espécie (engine/names.js). Só isso: sem
//   lista e sem janela. Usado na parada do nome do guia, na ficha e no NPC do mestre.
//
// FUNÇÕES
//   NameDice({ species, db, name, onName, quiet, centered, children }): o campo (`children`, um input ou um textarea) e o dado. `quiet`: o dado só aparece
//     com o campo em uso, ou com o mouse sobre ele. `centered`: o texto do campo é centrado (em 'phone', só no celular), e a folga do dado
//     vai dos dois lados. `size`: a letra do campo, em px, que diminui para o nome comprido caber.
//
// DECISÕES E ARMADILHAS
//   - Numa ficha com nome o dado fica quieto: o nome é um título, e um toque sem querer trocaria o nome de um personagem em jogo.
//   - O toque no dado não tira o foco do campo (`onMouseDown`): na ficha ele sumiria debaixo do dedo antes do clique.
//   - A letra é a mesma com o dado à vista ou não: se só cedesse com ele, o nome mudaria de tamanho ao toque.
//   - O nome de agora entra nos recentes: o dado nunca devolve o mesmo.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { drawName } from '../../engine/names';
import { DUR, play } from '../../motion';
import Icon from './Icon';
import styles from './NameDice.module.css';

const REMEMBER = 40;

/** O campo do nome com o dado. */
export default function NameDice({ species = '', db = null, name = '', onName, quiet = false, centered = false, size = 20, children }) {
  const box = useRef(null);
  const recent = useRef([]);
  const roll = () => {
    const next = drawName({ species, db, recent: [...recent.current, name] });
    recent.current = [...recent.current, next].slice(-REMEMBER);
    onName(next);
    play(box.current.querySelector('svg'), [{ transform: 'none' }, { transform: 'rotate(200deg) scale(1.2)' }, { transform: 'rotate(360deg)' }], { duration: DUR.big });
    play(box.current.querySelector('input, textarea'), [{ opacity: 0.2 }, { opacity: 1 }], { duration: DUR.enter });
  };
  return (
    <span ref={box} className={[styles.box, quiet && styles.quiet, centered && (centered === 'phone' ? styles.phone : styles.centered)].filter(Boolean).join(' ')} style={{ '--name-size': `${size}px`, '--name-length': Math.max(8, name.length) }}>
      {children}
      <button type="button" className={styles.dice} aria-label="Suggest a name" title="Suggest a name" onMouseDown={(e) => e.preventDefault()} onClick={roll} data-name-dice="">
        <Icon name="dice" />
      </button>
    </span>
  );
}
