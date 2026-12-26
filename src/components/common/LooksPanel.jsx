// =============================================================================
// LooksPanel: os detalhes físicos, em etiquetas, e a janela que os escreve
// =============================================================================
// O QUE FAZ
//   Os detalhes preenchidos (idade, altura, olhos, fé...) numa fila de etiquetas, com um "Edit details" no fim. Qualquer uma abre a janela com
//   os oito campos, já no campo tocado (DDL-0491).
//
// FUNÇÕES
//   LooksForm(props): os campos. Looks({ identity, onChange }): a fila; sem `onChange` (em jogo), só para ler, e nada quando não há nenhum.
//
// DECISÕES E ARMADILHAS
//   - O foco vai num quadro depois: a janela põe o dela em si mesma ao abrir.
//   - Os campos gravam a cada tecla, como o resto da ficha: Done só fecha.
//   - No jogo, um detalhe vazio não aparece; em Build, um só botão os oferece, em vez de oito caixas vazias.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import Button from './Button';
import Chip from './Chip';
import { LOOKS } from './looks';
import PanelFoot from './PanelFoot';
import PreviewLayer from './PreviewLayer';
import styles from './LooksPanel.module.css';

/** Os oito campos. */
function LooksForm({ identity, focus, onChange, onDone }) {
  const form = useRef(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => form.current?.elements[focus]?.focus());
    return () => cancelAnimationFrame(id);
  }, [focus]);
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <div className={styles.grid}>
        {LOOKS.map((f) => (
          <label key={f.key} className={styles.field}>
            <span>{f.label}</span>
            <input name={f.key} type="text" autoComplete="off" value={identity?.[f.key] ?? ''} placeholder={f.eg} onChange={(e) => onChange({ [f.key]: e.target.value })} />
          </label>
        ))}
      </div>
      <PanelFoot><Button type="submit" variant="primary">Done</Button></PanelFoot>
    </form>
  );
}

/** Os detalhes em etiquetas. */
export default function Looks({ identity, onChange = null }) {
  const [open, setOpen] = useState(null);
  const filled = LOOKS.filter((f) => String(identity?.[f.key] ?? '').trim());
  if (!onChange && !filled.length) return null;
  return (
    <div className={styles.looks}>
      {filled.map((f) => (
        <Chip key={f.key} wrap onClick={onChange ? () => setOpen(f.key) : undefined}><b>{f.label}</b> {identity[f.key]}</Chip>
      ))}
      {onChange && filled.length < LOOKS.length && (
        <Chip add wrap onClick={() => setOpen(LOOKS.find((f) => !filled.includes(f)).key)}>
          {filled.length ? 'More details' : 'Age, height, hair, eyes and more'}
        </Chip>
      )}
      {open && (
        <PreviewLayer title="Details" maxWidth={560} onClose={() => setOpen(null)}>
          <LooksForm identity={identity} focus={open} onChange={onChange} onDone={() => setOpen(null)} />
        </PreviewLayer>
      )}
    </div>
  );
}
