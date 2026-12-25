// =============================================================================
// attackText: os números de um ataque nos botões
// =============================================================================
// O QUE FAZ
//   Escreve o que cada botão de uma arma rola: "Attack +5" e "1d8 + 3", já com o que está ligado e é fixo (a Rage, o Agonizing Blast).
//
// FUNÇÕES
//   extraOf(attack, kind, state, catalog): o que os efeitos ligados somam de fixo.
//   hitText(attack, state, catalog): o bônus para acertar ("+5"), ou '' sem rolagem de ataque.
//   damageText(attack, state, catalog): o dano ("1d8 + 3 + 1d6"), ou '' sem dano.
//   attackRolls(attack, state, catalog): os dois botões ({ roll: 'attack'|'damage', label, title }), só os que existem.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { attackRollContext, fixedRollBonus } from '../../engine/playEffects';

const extraOf = (attack, kind, state, catalog) => fixedRollBonus(state, catalog, attackRollContext(attack, kind, catalog));

export const hitText = (attack, state, catalog) => (attack.toHit ? formatBonus(attack.toHit.total + extraOf(attack, 'attack', state, catalog)) : '');

export function damageText(attack, state, catalog) {
  const d = attack.damage;
  if (!d) return '';
  const flat = (d.bonus ?? 0) + extraOf(attack, 'damage', state, catalog);
  const more = (d.extra ?? []).map((x) => ` + ${x.formula}`).join('');
  return d.dice ? `${d.dice}${flat ? `${flat > 0 ? ' + ' : ' - '}${Math.abs(flat)}` : ''}${more}` : `${Math.max(0, flat)}${more}`;
}

export function attackRolls(attack, state, catalog) {
  const damage = damageText(attack, state, catalog);
  return [
    { roll: 'attack', label: `Attack ${hitText(attack, state, catalog)}`.trim(), title: `Attack with ${attack.name}` },
    ...(damage ? [{ roll: 'damage', label: damage, title: `Only the damage of ${attack.name}` }] : []),
  ];
}
