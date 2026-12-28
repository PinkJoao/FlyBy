// =============================================================================
// TableCheckPanel: o mestre pede um teste à mesa
// =============================================================================
// O QUE FAZ
//   "Everyone, roll Perception": a perícia, a CD se houver, e os totais dos jogadores, pedidos à ficha de quem está ligado. Fecha com { skill, dc, checks }.
//
// FUNÇÕES
//   TableCheckPanel({ players, vitalsOf }): o painel; `vitalsOf(player)` dá a passiva de quem está ligado (passiveNote).
//
// DECISÕES E ARMADILHAS
//   - Só havia o teste de um segredo ou de uma armadilha já escritos na cena, e um mestre pede testes que ninguém escreveu.
//   - A CD é opcional e nunca vai aos jogadores: sem ela, o card guarda só os totais.
//   - A perícia da última vez fica: quase sempre é Perception.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { passiveNote } from '../../engine/timely';
import { SKILL_LABEL } from '../builder/labels';
import ChoiceMenuButton from '../common/ChoiceMenuButton';
import AmountStepper from '../play/AmountStepper';
import panel from '../play/PlayPanels.module.css';
import CheckTotalsPanel from './CheckTotalsPanel';

const SKILLS = Object.values(SKILL_LABEL).sort().map((s) => ({ value: s, label: s }));
let last = 'Perception';

export default function TableCheckPanel({ players, vitalsOf }) {
  const [skill, setSkill] = useState(last);
  const [dc, setDc] = useState('');
  const against = String(dc).trim() === '' ? null : Math.trunc(Number(dc) || 0);
  const pick = (value) => {
    last = value;
    setSkill(value);
  };
  return (
    <CheckTotalsPanel key={skill} skill={skill} dc={against} players={players} words={['makes it', 'does not']} labels={null} note={against == null ? '' : passiveNote(players, vitalsOf, skill, against)}>
      <div className={panel.field}>
        <span className={panel.label}>Skill</span>
        <ChoiceMenuButton icon="search" label="Skill" options={SKILLS} value={skill} onChange={pick} />
      </div>
      <div className={panel.field}>
        <span className={panel.label}>DC (optional, only you see it)</span>
        <AmountStepper value={dc} onChange={setDc} label="DC" autoFocus={false} />
      </div>
    </CheckTotalsPanel>
  );
}
