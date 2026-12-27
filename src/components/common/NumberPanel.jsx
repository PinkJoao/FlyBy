// =============================================================================
// NumberPanel: a janela de um número da ficha (PV, CA, deslocamento, iniciativa, lendárias)
// =============================================================================
// O QUE FAZ
//   De onde vem o número, em linhas, e o que se faz com ele, em botões. Fecha com o `value` do botão tocado (askNumber). Serve à ficha
//   da criatura e à do personagem.
//
// FUNÇÕES
//   NumberPanel({ rows, note, acts }): `rows` são trios [nome, valor, detalhe]; `acts`, os botões do ActButton com `value` (o que fecha) e
//     `side` (o texto à direita).
//   NumberRow({ name, sub, value }): uma linha.
// -----------------------------------------------------------------------------

import { useDialogClose } from './dialogContext';
import ActButton from './ActButton';
import styles from './NumberPanel.module.css';

/** Uma linha: o nome, o detalhe e o valor. */
export function NumberRow({ name, sub = null, value }) {
  return (
    <div className={styles.row}>
      <span className={styles.name}>{name}{sub && <em className={styles.sub}>{sub}</em>}</span>
      <span className={styles.value}>{value}</span>
    </div>
  );
}

/** A janela do número. */
export default function NumberPanel({ rows = [], note = null, acts = [] }) {
  const close = useDialogClose();
  return (
    <div>
      {rows.map(([name, value, sub], i) => <NumberRow key={`${name}-${i}`} name={name} value={value} sub={sub} />)}
      {note && <p className={styles.note}>{note}</p>}
      {acts.length > 0 && (
        <div className={styles.acts}>
          {acts.map((a) => <ActButton key={a.value} icon={a.icon} tone={a.tone} label={a.label} value={a.side ?? null} title={a.title} disabled={a.disabled} onClick={() => close(a.value)} />)}
        </div>
      )}
    </div>
  );
}
