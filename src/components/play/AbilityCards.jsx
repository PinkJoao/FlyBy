// =============================================================================
// AbilityCards: os seis atributos em jogo, na ficha do personagem e na do monstro
// =============================================================================
// O QUE FAZ
//   A mesma grade de Build (common/StatCard), e o verso traz dois botões: Check (no personagem, abre o seletor de perícia; no monstro, rola) e
//   Save (rola a salvaguarda; no computador, Shift rola direto).
//
// FUNÇÕES
//   AbilityCards({ abilities, onCheck, onSave, checkRolls, dataTour }): a grade; `abilities` são `{ ability, score, mod, save, saveProf }`.
//
// DECISÕES E ARMADILHAS
//   - O Check do personagem não rola direto nem com Shift: antes vem a escolha da perícia, que é o que muda o bônus.
//   - `data-flip` com a mesma identidade de Build (ability-str): na troca de modo o cartão é idêntico e não se mexe (DDL-0118).
//   - O Save do atributo com proficiência leva a cor de destaque, como o ponto de proficiência das perícias.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { ABILITY_FULL } from '../builder/labels';
import { AbilityCard, CardButton, CardButtons, StatGrid } from '../common/StatCard';

/** A grade dos atributos. */
export default function AbilityCards({ abilities, onCheck, onSave, checkRolls = false, dataTour }) {
  return (
    <StatGrid kind="abilities" tour={dataTour}>
      {abilities.map((a) => {
        const name = ABILITY_FULL[a.ability];
        return (
          <AbilityCard
            key={a.ability}
            flip={`ability-${a.ability}`}
            ability={a}
            wave={`${a.mod} ${a.save}`}
            back={(
              <CardButtons>
                <CardButton label="Check" value={formatBonus(a.mod)} title={checkRolls ? `${name} check` : `${name} check: choose a skill`} {...(checkRolls ? { roll: (quick) => onCheck(a.ability, quick) } : { onClick: () => onCheck(a.ability) })} />
                <CardButton label="Save" value={formatBonus(a.save)} lit={a.saveProf} title={`${name} saving throw`} roll={(quick) => onSave(a.ability, quick)} />
              </CardButtons>
            )}
          />
        );
      })}
    </StatGrid>
  );
}
