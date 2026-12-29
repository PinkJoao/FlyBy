// =============================================================================
// TextLine: uma linha de texto do jogador, que se edita no próprio lugar
// =============================================================================
// O QUE FAZ
//   Fechada, é a frase inteira, e o toque a abre ali mesmo; aberta, é o campo, com Remove e Done embaixo. Os traços da Biography e as
//   notas usam a mesma linha.
//
// FUNÇÕES
//   AutoTextarea(props): textarea que acompanha a altura do texto (mede em useLayoutEffect, sem flash, e quando a largura dele muda).
//   LineField(props): o campo aberto.
//   TextLine(props): `text`, `note` (a data da nota), `editing`, `label` (o nome para o leitor de tela), `placeholder`, `onOpen`, `onText`,
//     `onRemove`, `onDone`. `multiline` deixa o Enter quebrar a linha; sem ele, o Enter termina.
//
// DECISÕES E ARMADILHAS
//   - Tocar fora não fecha: fechar mudaria a altura da lista entre o dedo descer e subir, e o toque cairia em outro botão.
//   - Quem guarda o texto é o dono da lista, a cada tecla: fechar sem Done não perde nada.
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef } from 'react';
import Button from './Button';
import Icon from './Icon';
import styles from './TextLine.module.css';

/** Textarea que cresce e encolhe com o texto. */
export function AutoTextarea({ value, innerRef = null, ...props }) {
  const own = useRef(null);
  const ref = innerRef ?? own;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      el.style.height = 'auto';
      const border = el.offsetHeight - el.clientHeight;
      el.style.height = `${el.scrollHeight + border}px`;
    };
    fit();
    let wide = el.offsetWidth;
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth === wide) return;
      wide = el.offsetWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, ref]);
  return <textarea ref={ref} value={value} {...props} />;
}

/** O campo aberto, com o foco no fim do texto. */
function LineField({ text, label, placeholder, multiline, onText, onRemove, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const onKeyDown = (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && !multiline && !e.shiftKey && !e.nativeEvent.isComposing)) {
      e.preventDefault();
      e.stopPropagation();
      onDone();
    }
  };
  return (
    <div className={styles.editing} data-line="open">
      <AutoTextarea innerRef={ref} className={styles.field} rows={2} value={text} placeholder={placeholder} aria-label={label} onChange={(e) => onText(e.target.value)} onKeyDown={onKeyDown} />
      <div className={styles.acts}>
        <Button size="sm" onClick={onRemove}>Remove</Button>
        <Button size="sm" variant="primary" onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

/** Uma linha: fechada ou em edição. */
export default function TextLine({ text, note = null, editing = false, onOpen, ...field }) {
  if (editing) return <LineField text={text} {...field} />;
  return (
    <button type="button" className={styles.line} onClick={onOpen} title="Edit" data-line="">
      <span className={styles.text}>
        {note && <span className={styles.note}>{note}</span>}
        {text}
      </span>
      <Icon name="edit" className={styles.pencil} />
    </button>
  );
}
