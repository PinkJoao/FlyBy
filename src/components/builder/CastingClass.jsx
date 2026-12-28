// =============================================================================
// CastingClass: o seletor da classe que conjura as magias de um talento
// =============================================================================
// O QUE FAZ
//   Fica abaixo de um talento que dá magias pelos espaços (Evocation Adept), só numa ficha com duas classes conjuradoras: "Use the highest" vem
//   marcado, e cada classe é uma opção, com a CD e o ataque que ela dá na linha de baixo.
//
// FUNÇÕES
//   CastingClass({ raw, bag, character, db, onChange }): o seletor, ou nada.
//
// DECISÕES E ARMADILHAS
//   - Os números saem das origens da ficha, os mesmos que o jogo usa.
//   - Duas classes do mesmo atributo dão o mesmo número: não há o que escolher, e ele não aparece.
// -----------------------------------------------------------------------------

import { ABILITY_NAME } from '../../engine/abilityNames';
import { casterWays, castingPick, castingWay } from '../../engine/castingClass';
import { followsSlots } from '../../engine/grantedSpells';
import { formatBonus } from '../../engine/math';
import ChoiceChips from '../common/ChoiceChips';
import { derivedOf } from './derivedOf';
import styles from './ChoiceList.module.css';

/** A classe que conjura as magias do talento. */
export default function CastingClass({ raw, bag, character, db, onChange }) {
  if (!followsSlots(raw) || !character) return null;
  const ways = casterWays(derivedOf(character, db)?.spellcasting?.origins);
  if (ways.length < 2) return null;
  const chosen = ways.find((w) => w.ability === bag?.castingClass?.picks?.[0]) ?? null;
  const now = castingWay(ways, bag);
  return (
    <div className={styles.choice}>
      <div className={styles.head}>
        <span className={styles.label}>Which class casts these spells?</span>
      </div>
      <ChoiceChips
        clearable={false}
        ariaLabel="Which class casts these spells?"
        value={chosen?.ability ?? ''}
        onChange={(ability) => onChange(castingPick(bag, ability))}
        options={[{ value: '', label: 'Use the highest' }, ...ways.map((w) => ({ value: w.ability, label: w.label }))]}
      />
      <p className={styles.hint}>{`They use your ${ABILITY_NAME[now.ability]} (${now.label}): DC ${now.saveDc}, ${formatBonus(now.attackBonus)} to attack.`}</p>
    </div>
  );
}
