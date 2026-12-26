// =============================================================================
// CampScene: o acampamento no pé da tela inicial, com o grupo em volta da fogueira
// =============================================================================
// O QUE FAZ
//   Uma clareira com a barraca, os pinheiros e a fogueira acesa. Os personagens da lista se sentam em volta do fogo, com o retrato ou o
//   ícone da classe: sem nenhum, a clareira espera. De noite no tema escuro, de manhã no claro, a tinta no pergaminho (DDL-0480).
//
// FUNÇÕES
//   CampScene({ faces, className, night }): `faces` são { key, src, icon, hue }; cabem SEATS. `night`: de noite em qualquer tema e sem a lua, que é da
//     cena do descanso (play/RestScene, DDL-0484).
//
// DECISÕES E ARMADILHAS
//   - Só decora: não recebe foco, e o leitor de tela não a ouve. O fogo é um brinquedo: tocado, sobe e solta faíscas, e nada mais.
//   - Está no fim do que rola, e nunca atrás da lista: um cartão sobre um desenho que se mexe cansa de ler.
//   - O que se mexe é só transform e opacity; com "reduzir movimento" o fogo fica parado e não há faíscas.
//   - O desenho é centrado e o que importa cabe em 340 px: no celular, os lados somem.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Token from '../common/Token';
import styles from './CampScene.module.css';

const SEATS = [
  { x: -62, y: 16 },
  { x: 62, y: 16 },
  { x: -104, y: 6 },
  { x: 104, y: 6 },
];
const PINES = [[30, 74, 58], [66, 70, 74], [108, 76, 50], [150, 72, 64], [188, 78, 44], [560, 76, 52], [596, 70, 72], [640, 74, 60], [684, 78, 46], [724, 72, 66], [764, 76, 50]];
const SPARKS = [0, 1, 2, 3, 4, 5, 6];

/** O acampamento. */
export default function CampScene({ faces = [], className = '', night = false }) {
  const [flare, setFlare] = useState(0);
  return (
    <div className={[styles.camp, night && styles.night, className].filter(Boolean).join(' ')} aria-hidden="true">
      <svg className={styles.land} viewBox="0 0 800 160" preserveAspectRatio="xMidYMax slice" focusable="false">
        <circle className={styles.halo} cx="520" cy="34" r="30" />
        <circle className={styles.sun} cx="520" cy="34" r="15" />
        <path className={styles.moon} d="M524 19a15 15 0 1 0 11 21a12 12 0 0 1-11-21z" />
        <path className={styles.far} d="M0 160V92l70-30 60 26 80-44 70 40 60-22 80 34 70-40 90 42 70-30 80 34 70-26V160z" />
        {PINES.map(([x, base, h]) => (
          <path key={x} className={styles.pine} d={`M${x} ${base + 44 - h}l${h * 0.2} ${h * 0.36}h-${h * 0.08}l${h * 0.16} ${h * 0.32}h-${h * 0.09}l${h * 0.17} ${h * 0.32}h-${h * 0.72}l${h * 0.17}-${h * 0.32}h-${h * 0.09}l${h * 0.16}-${h * 0.32}h-${h * 0.08}z`} />
        ))}
        <path className={styles.near} d="M0 160v-38q110-20 210-12 90-10 190-8 110-4 200 8 110-6 200 14v36z" />
        <path className={styles.tent} d="M244 118l34-52 36 52z" />
        <path className={styles.flap} d="M278 66l-11 52h20z" />
        <ellipse className={styles.warm} cx="400" cy="126" rx="150" ry="24" />
        <path className={styles.log} d="M384 128l30-8 2 5-30 8zM416 128l-30-8-2 5 30 8z" />
        <path className={styles.stone} d="M372 131a6 5 0 0112 0zM386 135a6 5 0 0112 0zM402 135a6 5 0 0112 0zM416 131a6 5 0 0112 0z" />
      </svg>
      <span key={flare} className={flare ? `${styles.fire} ${styles.flare}` : styles.fire} onClick={() => setFlare((n) => n + 1)}>
        <svg viewBox="0 0 40 54" focusable="false">
          <path className={styles.flameOut} d="M20 2c3 10 14 16 14 32 0 11-6 18-14 18S6 45 6 34c0-8 5-11 7-18 3 3 4 6 4 9 3-6 4-14 3-23z" />
          <path className={styles.flameMid} d="M21 17c2 7 8 11 8 21 0 8-4 13-9 13s-9-5-9-12c0-6 4-8 5-13 2 2 3 4 3 6 2-4 3-9 2-15z" />
          <path className={styles.flameIn} d="M20 31c2 4 5 6 5 12 0 5-2 7-5 7s-5-3-5-7 3-6 5-12z" />
        </svg>
        {SPARKS.map((i) => <i key={i} className={styles.spark} style={{ '--i': i }} />)}
      </span>
      {faces.slice(0, SEATS.length).map((f, i) => (
        <span key={f.key} className={styles.seat} style={{ '--x': `${SEATS[i].x}px`, '--y': `${SEATS[i].y}px`, '--hue': f.hue }}>
          <Token art={f} size={i < 2 ? 40 : 34} className={styles.face} />
        </span>
      ))}
    </div>
  );
}
