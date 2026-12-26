// =============================================================================
// Stepper: o contador reutilizável
// =============================================================================
// O QUE FAZ
//   Um controle só (pílula com menos, valor e mais) no lugar de todos os pares de
//   botões de step. Por props: valor, step, min, max, casas decimais, dígitos
//   máximos, número editável ou só leitura, e ESTILO inteiro (fundo, borda, cores
//   de cada parte, fonte, tamanho), que vira CSS custom properties: cada instância
//   se tematiza sem CSS novo.
//
// FUNÇÕES
//   buildStyle(props, extra): as props de estilo em CSS custom properties.
//   clamp(n, min, max), round(n, decimals), fmt(n, decimals): a conta.
//   Stepper(props): o controle. `size`: 'sm' (padrão, na linha de uma lista), 'md'
//     (rodapé e linha de destaque: a altura de um controle, 40 px) 'lg' (painel) ou
//     'card' (a pílula que ocupa o verso de um cartão, DDL-0484).
//     `format(value)` muda o texto mostrado quando o número não é editável (o ND do editor da criatura anda por
//     índice e mostra 1/2).
//
// DECISÕES E ARMADILHAS
//   - Os tamanhos (DDL-0303, fase U1) são classes que só definem as variáveis
//     --stp-*; uma prop de estilo da instância ainda vence, porque vai no style.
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

const STYLE_VARS = {
  bg: { var: '--stp-bg' },
  border: { var: '--stp-border' },
  radius: { var: '--stp-radius', px: true },
  padding: { var: '--stp-padding', px: true },
  gap: { var: '--stp-gap', px: true },
  numberColor: { var: '--stp-num-color' },
  plusColor: { var: '--stp-plus-color' },
  minusColor: { var: '--stp-minus-color' },
  fontSize: { var: '--stp-font-size', px: true },
  fontWeight: { var: '--stp-font-weight' },
  maxWidth: { var: '--stp-max-width', px: true },
  height: { var: '--stp-height', px: true },
  buttonSize: { var: '--stp-btn-size', px: true },
  numberWidth: { var: '--stp-num-width', px: true },
};

function buildStyle(props, extra) {
  const out = { ...extra };
  for (const [key, cfg] of Object.entries(STYLE_VARS)) {
    const v = props[key];
    if (v == null) continue;
    out[cfg.var] = cfg.px && typeof v === 'number' ? `${v}px` : String(v);
  }
  return out;
}

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const round = (n, decimals) => {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};
const fmt = (n, decimals) => (decimals > 0 ? Number(n).toFixed(decimals) : String(Math.round(n)));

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
  className,
  style,
  bg, border, radius, padding, gap,
  numberColor, plusColor, minusColor,
  fontSize, fontWeight, maxWidth, height, buttonSize, numberWidth,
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

  const styleObj = buildStyle(
    { bg, border, radius, padding, gap, numberColor, plusColor, minusColor, fontSize, fontWeight, maxWidth, height, buttonSize, numberWidth },
    style,
  );

  const numberMotion = useNumberMotion(value);
  const rootClass = [styles.stepper, size !== 'sm' && styles[size], orientation === 'vertical' && styles.vertical, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass} style={styleObj}>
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
          {format ? format(value) : fmt(value, decimals)}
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
