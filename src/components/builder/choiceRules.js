// =============================================================================
// choiceRules: a regra do glossário por kind de escolha
// =============================================================================
// O QUE FAZ
//   O título de um seletor é link para a FEATURE que concede a escolha
//   (`ruleEntry`). As escolhas que não nascem de feature (proficiências da origem,
//   sub-escolhas de espécie, o tamanho) ficavam sem link: aqui cada kind aponta
//   para a regra que o explica (DDL-0032). O ChoiceList usa `choice.ruleEntry ??
//   kindRuleEntry(db, kind)`; sem regra, texto (nunca link morto). Fica na camada
//   de componentes porque precisa do db.
//
// FUNÇÕES
//   kindRuleEntry(db, kind): a regra de um kind, ou null.
//   damageExamples(db): o exemplo de cada tipo de dano, em minúsculas.
//   namedRuleEntry(db, content): uma regra por "Nome|Fonte" (títulos de seção).
//
// DECISÕES E ARMADILHAS
//   - Fora de propósito: language (não há regra); feat, featureoption e optionalfeature
//     (sempre nascem de uma feature); mixed (ambíguo). Desde o DDL-0486 os outros têm a
//     sua: o novato toca no título e vê o que "spell", "weapon" ou "damage type" quer dizer.
//   - `damageExamples` lê a tabela da regra Damage Types: "Acid" diz "Corrosive liquids...".
// -----------------------------------------------------------------------------

import { glossaryFor, lookupRule } from '../../engine/glossary';
import { plainTags } from '../../selector/blurb';

const KIND_RULES = {
  size: ['variantrule', 'Size|XPHB'],
  skill: ['variantrule', 'Skill|XPHB'],
  expertise: ['variantrule', 'Expertise|XPHB'],
  tool: ['variantrule', 'Tool Proficiencies|XGE'],
  save: ['variantrule', 'Saving Throw|XPHB'],
  resist: ['variantrule', 'Resistance|XPHB'],
  immune: ['variantrule', 'Immunity|XPHB'],
  vulnerable: ['variantrule', 'Vulnerability|XPHB'],
  damageType: ['variantrule', 'Damage Types|XPHB'],
  ability: ['variantrule', 'Ability Score and Modifier|XPHB'],
  spellAbility: ['variantrule', 'Ability Score and Modifier|XPHB'],
  spell: ['variantrule', 'Spell|XPHB'],
  spellSet: ['variantrule', 'Spell|XPHB'],
  cantripTarget: ['variantrule', 'Cantrip|XPHB'],
  weapon: ['variantrule', 'Weapon|XPHB'],
  weaponProf: ['variantrule', 'Weapon|XPHB'],
};

/**
 * A regra do glossário de um kind de escolha, ou null.
 * @returns {{type,name,source,entries}|null}
 */
export function kindRuleEntry(db, kind) {
  const spec = KIND_RULES[kind];
  if (!spec || !db) return null;
  return lookupRule(glossaryFor(db), spec[0], spec[1])?.entry ?? null;
}

/** Uma regra do glossário por nome, ou null. */
export function namedRuleEntry(db, content) {
  if (!db) return null;
  return lookupRule(glossaryFor(db), 'variantrule', content)?.entry ?? null;
}

/** O exemplo de cada tipo de dano, da tabela da regra ({ acid: 'Corrosive liquids, digestive enzymes' }). */
export function damageExamples(db) {
  const table = (kindRuleEntry(db, 'damageType')?.entries ?? []).find((e) => e?.type === 'table');
  return Object.fromEntries((table?.rows ?? []).map((r) => [String(r[0]).toLowerCase(), plainTags(r[1])]));
}
