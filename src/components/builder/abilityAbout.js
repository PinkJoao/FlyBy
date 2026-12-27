// =============================================================================
// abilityAbout: o que cada atributo faz, no botão de informação dos cartões do guia
// =============================================================================
// O QUE FAZ
//   Os livros não têm uma ficha por atributo. Aqui cada um diz para que serve, quais perícias o usam e, embaixo, a regra de como a nota
//   vira o número que se soma ao dado.
//
// FUNÇÕES
//   showAbility(id): abre o texto de um atributo.
//
// DECISÕES E ARMADILHAS
//   - O texto é do app, não do livro; os termos de regra são links, como em todo texto (EntryContent).
//   - As perícias vêm de SKILL_ABILITY: nada de lista repetida aqui.
// -----------------------------------------------------------------------------

import { SKILL_ABILITY, SKILL_NAME } from '../../engine/proficiency';
import { showRulePopup } from '../common/RulePopup';
import { ABILITY_FULL } from './labels';

const ABOUT = {
  str: 'Raw power. You add it to most attacks and damage with melee weapons, and to anything that takes muscle: climbing a wall, breaking a door, holding someone down.',
  dex: 'Quick hands and quick feet. You add it to bows and light blades, to your Armor Class unless your armor is heavy, and to initiative, so you act sooner.',
  con: 'Toughness. It adds hit points at every level, and it keeps a spell going when something hits you while you concentrate. No skill uses it.',
  int: 'Memory and reasoning. A Wizard casts with it. Others use it to remember lore and to work out what a clue means.',
  wis: 'Awareness and instinct. Clerics, Druids and Rangers cast with it. Everyone uses it to notice danger, and to resist many spells that bend the mind.',
  cha: 'Presence. Bards, Paladins, Sorcerers and Warlocks cast with it. Everyone uses it to convince, to lie and to scare.',
};

/** Abre o texto de um atributo. */
export function showAbility(id) {
  const skills = Object.keys(SKILL_ABILITY).filter((code) => SKILL_ABILITY[code] === id).map((code) => SKILL_NAME[code]).filter(Boolean).sort();
  showRulePopup({
    name: ABILITY_FULL[id],
    entries: [
      ABOUT[id],
      ...(skills.length ? [`{@b Skills that use it:} ${skills.map((s) => `{@skill ${s}|XPHB}`).join(', ')}.`] : []),
      'The small number next to the score is what you add to the die. See {@variantrule Ability Score and Modifier|XPHB}.',
    ],
  });
}
