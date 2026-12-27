// =============================================================================
// NewCharacterWays: os três jeitos de começar um personagem
// =============================================================================
// O QUE FAZ
//   O corpo da janela "New character": o guia, um herói pronto, ou a ficha em branco, e "Remember my answer".
//
// FUNÇÕES
//   NewCharacterWays({ onPick }): onPick(way, remember), com `way` no valor da preferência `guidance` (on, ready, off).
//
// DECISÕES E ARMADILHAS
//   - A resposta lembrada se troca em Settings > Characters.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Toggle from '../common/Toggle';
import WayList from '../common/WayList';

const WAYS = [
  { value: 'on', icon: 'person', label: 'Guide me', sub: 'One question at a time. Best for your first character.' },
  { value: 'ready', icon: 'sparkles', label: 'Ready to play', sub: 'Twelve heroes. Pick one, pick a level, play.' },
  { value: 'off', icon: 'stepStory', label: 'Just the sheet', sub: 'Blank, all yours.' },
];

/** O corpo da janela. */
export default function NewCharacterWays({ onPick }) {
  const [remember, setRemember] = useState(false);
  return (
    <WayList ways={WAYS} onPick={(way) => onPick(way, remember)}>
      <Toggle label="Remember my answer" size="sm" checked={remember} onChange={setRemember} />
    </WayList>
  );
}
