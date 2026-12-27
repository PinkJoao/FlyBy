// =============================================================================
// metaRule: a regra por trás de cada dado da ficha de uma opção
// =============================================================================
// O QUE FAZ
//   Os dados do alto de uma prévia (Size, Speed, Hit Die, Attunement, a maestria da arma) viram links para a regra que os
//   explica: o novato toca em "Size" e vê o que o tamanho muda.
//
// FUNÇÕES
//   metaRuleEntry(db, m): a regra de uma linha de meta da entity, ou null.
//
// DECISÕES E ARMADILHAS
//   - `m.about` é a explicação que o próprio dado traz (as características de uma magia, engine/spellAbout), e vem antes de tudo.
//   - A entity pode dizer a regra dela (`m.rule`, "Creature Type|XPHB"), porque um rótulo como "Type" é de vários tipos.
//   - Sem a regra na fonte configurada (o SRD tem menos), o dado fica como texto: nunca um link morto.
// -----------------------------------------------------------------------------

import { glossaryFor, lookupRule } from '../../engine/glossary';

const RULES = {
  ability: 'Ability Score and Modifier', abilities: 'Ability Score and Modifier', 'ability bonus': 'Ability Score and Modifier',
  'armor class': 'Armor Class', attunement: 'Attunement', attack: 'Attack Roll', challenge: 'Challenge Rating',
  climb: 'Climb Speed', damage: 'Damage Types', fly: 'Fly Speed', 'hit die': 'Hit Point Dice', 'hit points': 'Hit Points',
  resistance: 'Resistance', ritual: 'Ritual', save: 'Saving Throw', saves: 'Saving Throw', size: 'Size', skills: 'Skill',
  speed: 'Speed', swim: 'Swim Speed', weight: 'Carrying Capacity', 'with expertise': 'Expertise',
  'with proficiency': 'Proficiency', 'your bonus': 'Proficiency',
};

/** A regra que explica uma linha de meta, ou null. */
export function metaRuleEntry(db, m) {
  if (m?.about) return m.about;
  if (!db || !m) return null;
  const g = glossaryFor(db);
  const label = String(m.label ?? '').toLowerCase();
  if (m.rule) return lookupRule(g, 'variantrule', m.rule)?.entry ?? null;
  if (label === 'mastery') return lookupRule(g, 'itemMastery', String(m.value ?? '').split(',')[0].trim())?.entry ?? null;
  if (label === 'darkvision') return lookupRule(g, 'sense', 'Darkvision|XPHB')?.entry ?? null;
  if (label === 'concentration') return lookupRule(g, 'status', 'Concentration|XPHB')?.entry ?? lookupRule(g, 'condition', 'Concentration|XPHB')?.entry ?? null;
  return RULES[label] ? lookupRule(g, 'variantrule', `${RULES[label]}|XPHB`)?.entry ?? null : null;
}
