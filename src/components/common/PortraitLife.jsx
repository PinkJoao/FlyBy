// =============================================================================
// PortraitLife: o que o jogo faz no retrato
// =============================================================================
// O QUE FAZ
//   Por cima do LivePortrait, na ficha do personagem e na do monstro:
//   - o golpe: um tranco, um clarão vermelho e o número; a cura: a luz verde que sobe;
//   - com metade dos PV ou menos, três marcas, que ficam até a cura; a zero, a imagem sem cor (e "Slain" no monstro);
//   - os PV temporários e uma proteção que dura (Shield) são um anel em volta;
//   - as condições e a concentração são medalhões na moldura: tocar num deles o termina;
//   - um 20 natural acende o retrato, e um 1 o faz tremer (`flare`).
//
// FUNÇÕES
//   PortraitLife(props): `hp` ({ current, max, temp }), `ward` (o anel), `medals` ([{ id, label, onEnd }]), `flare` ({ id, kind: 'crit' | 'fumble' }),
//     `stamp` (a palavra a zero), `round` (o token redondo), `small` (o medalhão da linha do topo: sem o número nem os medalhões), `feel` (vibra: só na ficha de quem joga).
//   PortraitPulse({ value }): em Build: a figura cresce quando `value` (o ND) sobe e encolhe quando desce.
//   Por dentro: react(stage, kind): o movimento da caixa e o clarão.
//
// DECISÕES E ARMADILHAS
//   - As marcas, o anel, o carimbo e os medalhões vêm do ESTADO: o Undo os desfaz, e abrir a ficha os mostra como estão. Só o golpe e a cura
//     vêm da mudança, e por isso quem troca de criatura dá outra `key`.
//   - Só a caixa `data-stage` se move, e volta ao lugar: nada empurra a página.
//   - O leitor de tela já lê os PV no quadro e as condições no cartão: daqui, só os medalhões.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { buzz } from '../../haptics';
import { DUR, calm, play } from '../../motion';
import Icon from './Icon';
import { conditionIcon } from './conditionIcon';
import styles from './PortraitLife.module.css';

const SEATS = 4;
const SHAKE = [{ translate: '0' }, { translate: '-7px 2px', rotate: '-2deg' }, { translate: '6px -1px', rotate: '1.6deg' }, { translate: '-4px 1px' }, { translate: '2px 0' }, { translate: '0' }];
const TREMBLE = [{ rotate: '0deg' }, { rotate: '-2deg' }, { rotate: '2deg' }, { rotate: '-2deg' }, { rotate: '1deg' }, { rotate: '0deg' }];
const LIGHT = { hurt: 'radial-gradient(circle, rgba(214, 32, 48, 0.35), rgba(214, 32, 48, 0.85))', crit: 'radial-gradient(circle, rgba(255, 224, 130, 0.9), rgba(242, 178, 48, 0.25))' };

/** O movimento da caixa e o clarão da imagem. */
function react(stage, kind) {
  const flash = stage?.querySelector('[data-flash]');
  if (flash && LIGHT[kind]) {
    flash.style.background = LIGHT[kind];
    play(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: kind === 'crit' ? DUR.big * 2 : DUR.big });
  }
  if (kind === 'hurt') play(stage, SHAKE, { duration: DUR.big });
  if (kind === 'fumble') play(stage, TREMBLE, { duration: DUR.big });
  if (kind === 'crit') play(stage, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], { duration: DUR.big });
}

/** A figura cresce ou encolhe com o ND. */
export function PortraitPulse({ value }) {
  const ref = useRef(null);
  const was = useRef(value);
  useEffect(() => {
    const by = value - was.current;
    was.current = value;
    if (!by) return;
    const face = ref.current?.closest('[data-stage]');
    play(face, [{ scale: 1 }, { scale: by > 0 ? 1.18 : 0.84, offset: 0.4 }, { scale: 1 }], { duration: DUR.big * 1.6 });
  }, [value]);
  return <span ref={ref} hidden />;
}

/**
 * A vida do retrato.
 * @param {{ hp: { current: number, max: number, temp?: number }, ward?: boolean, medals?: object[], flare?: { id: any, kind: string }|null, stamp?: string|null, round?: boolean, small?: boolean, feel?: boolean }} props
 */
export default function PortraitLife({ hp, ward = false, medals = [], flare = null, stamp = null, round = false, small = false, feel = false }) {
  const ref = useRef(null);
  const seen = useRef(flare?.id ?? null);
  const total = hp.current + (hp.temp ?? 0);
  const [prev, setPrev] = useState(total);
  const [pop, setPop] = useState(null);
  if (total !== prev) {
    setPrev(total);
    setPop({ n: (pop?.n ?? 0) + 1, by: total - prev });
  }
  useEffect(() => {
    if (!pop) return;
    react(ref.current?.closest('[data-stage]'), pop.by < 0 ? 'hurt' : 'heal');
    if (feel && pop.by < 0) buzz(35);
  }, [pop, feel]);
  useEffect(() => {
    if (!flare || flare.id === seen.current) return;
    seen.current = flare.id;
    react(ref.current?.closest('[data-stage]'), flare.kind);
    if (feel && flare.kind === 'crit') buzz([30, 50, 30]);
  }, [flare, feel]);

  const state = hp.max > 0 && hp.current <= 0 ? 'zero' : hp.max > 0 && hp.current <= hp.max / 2 ? 'half' : 'ok';
  const extra = medals.length - SEATS;
  const shown = extra > 0 ? medals.slice(0, SEATS - 1) : medals;
  return (
    <div ref={ref} className={[styles.life, round && styles.round, small && styles.small].filter(Boolean).join(' ')} data-life={state}>
      <svg className={styles.cuts} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path pathLength="1" d="M70 9L49 45" />
        <path pathLength="1" d="M81 15L57 54" />
        <path pathLength="1" d="M90 25L69 59" />
      </svg>
      {(ward || hp.temp > 0) && <span className={styles.ward} aria-hidden="true" />}
      {stamp && state === 'zero' && <span className={styles.stamp} aria-hidden="true">{stamp}</span>}
      {pop && !small && !calm() && (
        <span key={pop.n} className={pop.by < 0 ? styles.hurt : styles.heal} aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && setPop(null)}>
          {pop.by < 0 ? pop.by : `+${pop.by}`}
          {pop.by > 0 && [0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--i': i }} />)}
        </span>
      )}
      {medals.length > 0 && (
        <div className={styles.medals} role="group" aria-label="On the portrait">
          {shown.map((m) => (
            <button key={m.id} type="button" className={m.id === 'concentration' ? `${styles.medal} ${styles.focus}` : styles.medal} onClick={m.onEnd} title={`End ${m.label}`} aria-label={`${m.label}: tap to end it`}>
              <Icon name={conditionIcon(m.id)} />
            </button>
          ))}
          {extra > 0 && <span className={styles.more}>+{medals.length - shown.length}</span>}
        </div>
      )}
    </div>
  );
}
