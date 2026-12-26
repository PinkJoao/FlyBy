// =============================================================================
// useWave: a luz que passa pelo que acabou de mudar
// =============================================================================
// O QUE FAZ
//   Uma mudança num número da ficha muda outros (a Constituição, os PV; o ND do monstro, quase tudo). Cada peça que mudou acende por um
//   instante, na ordem em que está na tela: a luz corre do alto para o pé (DDL-0484).
//
// FUNÇÕES
//   useWave(ref, value): acende `ref` quando `value` muda (não na primeira vez).
//   useFlash(ref, id, tint): acende `ref` uma vez, na cor dada, quando chega um `id` novo (a magia que acabou de ser conjurada).
//
// DECISÕES E ARMADILHAS
//   - A espera vem da posição na tela: ninguém precisa saber quem mais mudou, e o que está fora dela não espera ninguém.
//   - É uma sombra interna animada: não muda o tamanho de nada. `value` é um texto ou um número; sem ele (undefined), nada acende.
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import { DUR, play } from '../motion';

/** Acende a peça quando o valor dela muda. */
export default function useWave(ref, value) {
  const was = useRef(value);
  useEffect(() => {
    if (was.current === value) return;
    const first = was.current === undefined;
    was.current = value;
    if (first || value === undefined) return;
    const at = ref.current?.getBoundingClientRect();
    if (!at || at.bottom < 0 || at.top > window.innerHeight) return;
    const wait = (Math.max(0, at.top) / window.innerHeight + at.left / window.innerWidth / 4) * DUR.big * 1.6;
    play(ref.current, [
      { boxShadow: 'inset 0 0 0 2px transparent', backgroundColor: 'transparent' },
      { boxShadow: 'inset 0 0 0 2px var(--accent)', backgroundColor: 'var(--accent-bg)', offset: 0.3 },
      { boxShadow: 'inset 0 0 0 2px transparent', backgroundColor: 'transparent' },
    ], { duration: DUR.big * 2, delay: wait });
  }, [ref, value]);
}

/** Acende a peça na cor dada, uma vez por `id`. */
export function useFlash(ref, id, tint) {
  const was = useRef(id);
  useEffect(() => {
    if (was.current === id) return;
    was.current = id;
    if (!id) return;
    play(ref.current, [
      { boxShadow: `inset 4px 0 0 ${tint}`, backgroundColor: `color-mix(in srgb, ${tint} 34%, transparent)` },
      { boxShadow: 'inset 4px 0 0 transparent', backgroundColor: 'transparent' },
    ], { duration: DUR.sweep });
  }, [ref, id, tint]);
}
