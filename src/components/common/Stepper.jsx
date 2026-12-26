// =============================================================================
// Stepper: o contador reutilizável
// =============================================================================
// O QUE FAZ
//   Um controle só (pílula com menos, valor e mais) no lugar de todos os pares de
//   botões de step. Por props: valor, step, min, max, casas decimais, dígitos
//   máximos, número editável ou só leitura.
//
// FUNÇÕES
//   clamp(n, min, max), round(n, decimals), fmt(n, decimals): a conta.
//   roomFor(props): quantos caracteres o número reserva.
//   Stepper(props): o controle. `size`: 'sm' (padrão, na linha de uma lista), 'md'
//     (a altura de um controle, 40 px) ou 'lg' (painel). `block` ocupa a largura do lugar (o corpo de um cartão).
//     `digits` reserva o lugar de um número grande (4 nos PV e nas moedas). `format(value)` muda o texto mostrado quando o número não é
//     editável (o ND do editor da criatura anda por índice e mostra 1/2).
//
// DECISÕES E ARMADILHAS
//   - Um desenho só em todo o app (DDL-0488): muda o tamanho, nunca a cor, o raio ou a borda. Por isso não há prop de estilo.
//   - O lugar do número sai do que ele pode ser: 2 dígitos no mínimo, `digits` quando pedido, os do `max` quando ele tem até 3, e o que
//     estiver escrito agora. Com `format`, o texto mais comprido da faixa. Assim nada corta e a pílula quase nunca muda de largura.
//   - No mínimo, com `onMinReached`, o menos chama o callback (remover o item do
//     inventário); sem ele, fica desabilitado. `max` desabilita o mais.
//   - O texto do input é local e ressincroniza quando o valor muda de fora (ajuste
//     no render, sem effect). Os dígitos máximos não contam o separador.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import styles from './Stepper.module.css';
import AnimatedNumber from './AnimatedNumber';
import { useNumberMotion } from '../../hooks/useNumberMotion';
import Icon from './Icon';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const round = (n, decimals) => {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};
const fmt = (n, decimals) => (decimals > 0 ? Number(n).toFixed(decimals) : String(Math.round(n)));

/** Quantos caracteres o número reserva. */
function roomFor({ text, digits, min, max, step, format }) {
  if (format) {
    let longest = String(text).length;
    for (let n = min, i = 0; n <= max && i < 60; n += step, i++) longest = Math.max(longest, String(format(n)).length);
    return longest;
  }
  return Math.max(2, digits ?? 0, String(text).length, max <= 999 ? String(max).length : 0, min < 0 && Number.isFinite(min) ? String(min).length : 0);
}

export default function Stepper({
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  decimals = 0,
  maxDigits,
  editable = true,
  format = null,
  onMinReached,
  disabled = false,
  ariaLabel = 'Value',
  orientation = 'horizontal',
  size = 'sm',
  block = false,
  digits,
  className,
}) {
  const [text, setText] = useState(fmt(value, decimals));
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(fmt(value, decimals));
  }

  const commit = () => {
    const parsed = Number(String(text).replace(',', '.'));
    const n = Number.isFinite(parsed) ? clamp(round(parsed, decimals), min, max) : value;
    onChange(n);
    setText(fmt(n, decimals));
  };

  const decrement = () => {
    const next = round(value - step, decimals);
    if (next < min) {
      if (onMinReached) onMinReached();
      else if (value !== min) onChange(min);
    } else {
      onChange(next);
    }
  };
  const increment = () => {
    const next = clamp(round(value + step, decimals), min, max);
    if (next !== value) onChange(next);
  };

  const sanitize = (raw) => {
    let s = String(raw).replace(decimals > 0 ? /[^0-9.,]/g : /[^0-9]/g, '');
    if (maxDigits) {
      const [intPart, decPart] = s.split(/[.,]/);
      const trimmed = intPart.slice(0, maxDigits);
      s = decPart != null ? `${trimmed}.${decPart}` : trimmed;
    }
    return s;
  };

  const minusDisabled = disabled || (value <= min && !onMinReached);
  const plusDisabled = disabled || value >= max;

  const shown = format ? format(value) : fmt(value, decimals);
  const room = roomFor({ text: editable ? text : shown, digits, min, max, step, format });
  const numberMotion = useNumberMotion(value);
  const rootClass = [styles.stepper, size !== 'sm' && styles[size], block && styles.block, orientation === 'vertical' && styles.vertical, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass} style={{ '--stp-room': room }}>
      <button
        type="button"
        className={styles.minus}
        onClick={decrement}
        disabled={minusDisabled}
        aria-label={`Decrease ${ariaLabel}`}
      >
        <Icon name="minus" />
      </button>
      {editable ? (
        <input
          key={numberMotion.key}
          type="text"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          className={`${styles.number} ${numberMotion.className}`}
          aria-label={ariaLabel}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(sanitize(e.target.value))}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      ) : (
        <AnimatedNumber value={value} className={styles.number}>
          {shown}
        </AnimatedNumber>
      )}
      <button
        type="button"
        className={styles.plus}
        onClick={increment}
        disabled={plusDisabled}
        aria-label={`Increase ${ariaLabel}`}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
