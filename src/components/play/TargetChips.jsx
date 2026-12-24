// =============================================================================
// TargetChips: os alvos em chips
// =============================================================================
// O QUE FAZ
//   A lista de alvos em chips que ligam e desligam: no "Apply to" do mestre e na rolagem do jogador numa sessão.
//
// FUNÇÕES
//   TargetChips(props): `targets` [{ key, name, hp? }] (`hp`: o que vem depois do nome), `chosen` (as chaves), `onToggle(key)`, `label`.
//
// DECISÕES E ARMADILHAS
//   - Quem usa decide se cabe mais de um: aqui só se avisa qual foi tocado.
// -----------------------------------------------------------------------------

import Chip from '../common/Chip';
import panel from './PlayPanels.module.css';

export default function TargetChips({ targets, chosen, onToggle, label = 'Targets' }) {
  return (
    <div className={panel.chips} role="group" aria-label={label}>
      {targets.map((t) => (
        <Chip key={t.key} active={chosen.includes(t.key)} onClick={() => onToggle(t.key)}>
          {t.name}{t.hp ? ` · ${t.hp}` : ''}
        </Chip>
      ))}
    </div>
  );
}
