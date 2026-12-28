// =============================================================================
// AimField: em quem, numa rolagem durante uma sessão
// =============================================================================
// O QUE FAZ
//   O campo dos alvos nos diálogos de rolar e de usar uma feature, quando a ficha está num combate da sessão conectada, e nas rolagens dos monstros do mestre.
//
// FUNÇÕES
//   AimField(props): `aim` ({ targets, single, steps }, de hooks/useTableActs ou hooks/useStrikes), `value` (as chaves) e `onChange(chaves)`. `confirms(picked)`: por dentro, o primeiro toque no que já veio marcado. Com
//     `steps` (os ataques de um Multiattack), uma chave ou null por ataque: um alvo para todos, ou "Different targets".
//
// DECISÕES E ARMADILHAS
//   - Uma rolagem de ataque tem um alvo só: escolher outro troca, tocar de novo tira. O alvo da última vez já vem marcado, e quem não repara
//     nisso o toca para escolher: o primeiro toque nele o mantém.
//   - Escolher é opcional: sem alvo, o mestre escolhe do lado dele.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Toggle from '../common/Toggle';
import TargetChips from './TargetChips';
import panel from './PlayPanels.module.css';

export default function AimField({ aim, value, onChange }) {
  const { targets, single, steps } = aim;
  const [split, setSplit] = useState(false);
  const [fresh, setFresh] = useState(true);
  /** O primeiro toque no alvo que já veio marcado o confirma, não o tira. */
  const confirms = (picked) => {
    setFresh(false);
    return fresh && picked;
  };
  const label = aim.label ?? (single ? 'Target' : 'Targets');
  if (!steps) {
    const toggle = (key) => !confirms(single !== false && value.length === 1 && value[0] === key) && onChange(value.includes(key) ? value.filter((k) => k !== key) : single ? [key] : [...value, key]);
    return (
      <div className={panel.field}>
        <span className={panel.label}>{label}</span>
        <TargetChips targets={targets} chosen={value} onToggle={toggle} label={label} />
      </div>
    );
  }
  const rows = split ? steps : [steps.length > 1 ? 'Target of every attack' : label];
  const pick = (i, key) => !confirms(value.every((k) => k === key)) && onChange(value.map((k, n) => (split && n !== i ? k : value[i] === key ? null : key)));
  return (
    <>
      {rows.map((name, i) => (
        <div key={name} className={panel.field}>
          <span className={panel.label}>{name}</span>
          <TargetChips targets={targets} chosen={[value[i]]} onToggle={(key) => pick(i, key)} label={name} compact={split} />
        </div>
      ))}
      {steps.length > 1 && <Toggle size="sm" checked={split} onChange={setSplit} label="Different targets" />}
    </>
  );
}
