// =============================================================================
// heroLine: quem é o personagem do guia, numa linha
// =============================================================================
// O QUE FAZ
//   "Elf Wizard, 7 HP, 11 AC", para o cartão da parada do nome.
//
// FUNÇÕES
//   cap(s): a primeira letra maiúscula. heroLine(character, derived, db): a linha.
//
// DECISÕES E ARMADILHAS
//   - O herói ficava à vista em todas as paradas, quase sempre vazio: os números só aparecem no fim.
// -----------------------------------------------------------------------------

import { resolveRaceObj } from '../../engine/resolve';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

/** A espécie, a classe, os PV e a CA. */
export function heroLine(character, derived, db) {
  const sp = character.species;
  const cls = character.classes?.[0]?.classId;
  const race = sp?.id ? resolveRaceObj(db, sp.id, sp.source)?.name ?? cap(sp.id) : null;
  const who = [race, cap(cls)].filter(Boolean).join(' ');
  return [who, cls && `${derived.maxHp} HP`, cls && `${derived.armorClass?.total ?? 10} AC`].filter(Boolean).join(', ');
}
