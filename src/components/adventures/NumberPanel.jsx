// =============================================================================
// NumberPanel: a janela de um número da ficha da criatura (CA, deslocamento, iniciativa, lendárias)
// =============================================================================
// O QUE FAZ
//   De onde vem o número, em linhas, e o que se faz com ele, em botões. Fecha com o `value` do botão tocado (askNumber).
//
// FUNÇÕES
//   NumberPanel({ rows, note, acts }): `rows` são pares [nome, valor]; `acts`, os botões do ActButton com `value` (o que fecha) e
//     `side` (o texto à direita).
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import { ActButton } from '../play/PlayTiles';
import sheet from '../builder/StatsHeader.module.css';
import tiles from '../play/PlayTiles.module.css';

export default function NumberPanel({ rows = [], note = null, acts = [] }) {
  const close = useDialogClose();
  return (
    <div>
      {rows.map(([name, value]) => (
        <div className={sheet.breakRow} key={name}>
          <span className={sheet.bName}>{name}</span>
          <span className={sheet.bVal}>{value}</span>
        </div>
      ))}
      {note && <p className={sheet.emptyNote}>{note}</p>}
      {acts.length > 0 && (
        <div className={tiles.acts}>
          {acts.map((a) => <ActButton key={a.value} icon={a.icon} tone={a.tone} label={a.label} value={a.side ?? null} title={a.title} disabled={a.disabled} onClick={() => close(a.value)} />)}
        </div>
      )}
    </div>
  );
}
