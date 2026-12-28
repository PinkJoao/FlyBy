// =============================================================================
// PlayerTotal: o total de um jogador, numa linha, nas janelas do mestre
// =============================================================================
// O QUE FAZ
//   Quem está ligado aparece numa linha: o nome, "Rolled 14" ou "Asked", o botão de pedir (se houver) e "Type it", que abre o contador. Quem joga
//   no papel tem o contador direto.
//
// FUNÇÕES
//   PlayerTotal(props): `name`, `linked`, `rolled` (o número que a ficha mandou, ou null), `waiting` (já foi pedido), `onAsk()` (sem ele, só mostra),
//     `typeLabel` (o nome lido de "Type it"), `value`, `onChange`, `label` (o do contador) e `children`, o que se diz do total.
//
// DECISÕES E ARMADILHAS
//   - Um contador grande por jogador fazia o mestre crer que tinha de digitar, com todos no celular.
//   - Quem já digitou fica com o contador aberto: o número é dele, não da ficha.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import Tag from '../common/Tag';
import AmountStepper from '../play/AmountStepper';
import panel from '../play/PlayPanels.module.css';

export default function PlayerTotal({ name, linked, rolled = null, waiting = false, onAsk = null, typeLabel, value, onChange, label, children = null }) {
  const [typing, setTyping] = useState(false);
  const has = Number.isFinite(rolled);
  const open = !linked || typing;
  return (
    <div className={panel.field}>
      <div className={panel.total}>
        <span className={panel.label}>{name}</span>
        {linked && (has || (waiting && !onAsk)) && <span role="status"><Tag tone={has ? 'success' : undefined}>{has ? `Rolled ${rolled}` : 'Asked'}</Tag></span>}
        {linked && !typing && <Button variant="link" aria-label={typeLabel} onClick={() => setTyping(true)}>Type it</Button>}
        {linked && onAsk && <Button size="sm" aria-label={waiting ? `Waiting for ${name}` : `Ask ${name} ${has ? 'again' : 'to roll'}`} busy={waiting} onClick={onAsk}>{has ? 'Ask again' : waiting ? 'Asked' : 'Ask'}</Button>}
      </div>
      {open && <AmountStepper value={value} onChange={onChange} label={label} min={null} autoFocus={false} />}
      {children}
    </div>
  );
}
