// =============================================================================
// HelpFields: em que se ajuda, e a quem
// =============================================================================
// O QUE FAZ
//   O meio do painel da ação Help numa sessão: a vantagem no próximo teste de um aliado, no próximo ataque dele contra um inimigo perto, ou o socorro
//   de quem está a 0 HP (Medicine CD 10).
//
// FUNÇÕES
//   HelpFields({ help, catalog, state, onDone }): `help` é { aim, foes } (hooks/useTableActs); chama onDone({ mode, at, skill, foe }).
//
// DECISÕES E ARMADILHAS
//   - O teste só mostra as perícias em que ele é proficiente: é o que a regra pede de quem ajuda.
//   - Quem está caído já traz "Stabilize" escolhido.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { testBreakdown } from '../../engine/playChecks';
import { formatBonus } from '../../engine/math';
import { SKILL_LABEL } from '../builder/labels';
import Button from '../common/Button';
import ChoiceChips from '../common/ChoiceChips';
import SegmentedControl from '../common/SegmentedControl';
import AimField from './AimField';
import panel from './PlayPanels.module.css';

export default function HelpFields({ help, catalog, state, onDone }) {
  const { aim, foes } = help;
  const down = aim.targets.filter((t) => t.hp === 'Down');
  const [mode, setMode] = useState(down.length ? 'stable' : foes.length ? 'attack' : 'check');
  const [at, setAt] = useState(down.length ? [down[0].key] : aim.targets.length === 1 ? [aim.targets[0].key] : []);
  const [foe, setFoe] = useState(foes.length === 1 ? [foes[0].key] : []);
  const skills = (catalog.checks?.skills ?? []).filter((s) => s.prof > 0);
  const [skill, setSkill] = useState('');
  const ready = at.length > 0 && (mode !== 'attack' || foe.length > 0) && (mode !== 'check' || skill);
  const medicine = formatBonus(testBreakdown(catalog, state, { type: 'skill', id: 'med' }).total);
  return (
    <div className={panel.form}>
      <SegmentedControl
        block
        ariaLabel="Help with"
        value={mode}
        onChange={setMode}
        options={[['check', 'A check'], ...(foes.length ? [['attack', 'An attack']] : []), ['stable', 'Stabilize']]}
      />
      {mode === 'check' && (
        <div className={panel.field}>
          <span className={panel.label}>With a skill you are proficient in</span>
          <ChoiceChips ariaLabel="Skill" value={skill} onChange={setSkill} options={skills.map((s) => ({ value: s.skill, label: SKILL_LABEL[s.skill] ?? s.skill }))} />
        </div>
      )}
      {mode === 'attack' && <AimField aim={{ targets: foes, single: true, label: 'Distract an enemy within 5 feet of you' }} value={foe} onChange={setFoe} />}
      <AimField aim={{ ...aim, label: 'Who you help' }} value={at} onChange={setAt} />
      <p className={panel.note}>
        {mode === 'stable' ? 'Wisdom (Medicine), DC 10: on a success they stop making death saves.' : 'They get Advantage on the next one, before your next turn starts.'}
      </p>
      <Button variant="primary" block disabled={!ready} onClick={() => onDone({ mode, at, skill: mode === 'check' ? skill : null, foe: mode === 'attack' ? foes.find((f) => f.key === foe[0]) : null })}>
        {mode === 'stable' ? `Roll Medicine ${medicine}` : 'Help'}
      </Button>
    </div>
  );
}
