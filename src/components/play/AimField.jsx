// =============================================================================
// AimField: em quem, numa rolagem durante uma sessão
// =============================================================================
// O QUE FAZ
//   O campo dos alvos nos diálogos de rolar e de usar uma feature, quando a ficha está num combate da sessão conectada.
//
// FUNÇÕES
//   AimField(props): `aim` (hooks/useTableActs: { targets, single }), `value` (as chaves) e `onChange(chaves)`.
//
// DECISÕES E ARMADILHAS
//   - Uma rolagem de ataque tem um alvo só: escolher outro troca, tocar de novo tira.
//   - Escolher é opcional: sem alvo, o mestre escolhe do lado dele.
// -----------------------------------------------------------------------------

import TargetChips from './TargetChips';
import panel from './PlayPanels.module.css';

export default function AimField({ aim, value, onChange }) {
  const label = aim.single ? 'Target' : 'Targets';
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : aim.single ? [key] : [...value, key]);
  return (
    <div className={panel.field}>
      <span className={panel.label}>{label}</span>
      <TargetChips targets={aim.targets} chosen={value} onToggle={toggle} label={label} />
    </div>
  );
}
