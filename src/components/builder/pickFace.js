// =============================================================================
// pickFace: o rosto de uma escolha feita: o emblema e a linha de contexto (DDL-0486)
// =============================================================================
// O QUE FAZ
//   O que a fichinha de uma escolha mostra ao lado do nome: a perícia traz o atributo e o bônus dela na ficha, a arma a
//   maestria e o dano, a magia o nível e a escola, a invocação o que ela faz. Assim o escolhido se entende sem abrir.
//
// FUNÇÕES
//   signed(n): o número com o sinal.
//   pickFace(kind, raw, { db, derived }): { icon, sub }: o ícone do emblema e a linha de baixo.
//
// DECISÕES E ARMADILHAS
//   - A perícia leva o ícone do atributo dela; o nome dele, por extenso, está na linha de baixo (DDL-0490).
//   - Sem `raw` (o valor de uma fonte que não está carregada, ou importado) o rosto é o genérico, nunca um erro.
// -----------------------------------------------------------------------------

import { skillCode } from '../../engine/classData';
import { schoolName, spellLevelLabel } from '../../engine/spells';
import { flatText, languageBlurb, optionBlurb, toolAbility } from '../../selector/blurb';
import { featureIcon } from '../../selector/featureIcon';
import itemEntity from '../../selector/entities/item';
import weaponEntity from '../../selector/entities/weapon';
import toolEntity from '../../selector/entities/tool';
import { ICONS } from '../common/iconsData';
import { ABILITY_FULL } from './labels';

const GENERIC = { skill: 'proficiency', expertise: 'proficiency', tool: 'itemTool', language: 'glossary', weapon: 'itemWeapon', weaponProf: 'itemWeapon', spell: 'stepSpells', cantripTarget: 'stepSpells', optionalfeature: 'sparkles', plan: 'itemWondrous', feat: 'originFeat' };
const ABILITY_ICON = { str: 'abilityStr', dex: 'abilityDex', con: 'abilityCon', int: 'abilityInt', wis: 'abilityWis', cha: 'abilityCha' };
const signed = (n) => (n < 0 ? `${n}` : `+${n}`);

/** O emblema e a linha de contexto de uma escolha. */
export function pickFace(kind, raw, { db, derived } = {}) {
  const base = { icon: GENERIC[kind] ?? 'proficiency', sub: '' };
  if (!raw) return base;
  if (kind === 'skill' || kind === 'expertise') {
    const skill = derived?.skills?.[skillCode(raw.name)];
    const ability = skill?.ability ?? raw.ability;
    return { ...base, icon: ABILITY_ICON[ability] ?? base.icon, sub: [skill ? signed(skill.bonus) : null, ABILITY_FULL[ability]].filter(Boolean).join(' ') };
  }
  if (kind === 'tool') {
    const instrument = String(raw.type ?? '').startsWith('INS');
    return { ...base, icon: instrument ? 'itemInstrument' : 'itemTool', sub: toolAbility(raw) ?? toolEntity.meta(raw)[0].value };
  }
  if (kind === 'language') return { ...base, sub: languageBlurb(raw) };
  if (kind === 'weapon' || kind === 'weaponProf') {
    const card = weaponEntity.card(raw, db);
    return { ...base, sub: [kind === 'weapon' ? card.badges[0] : null, card.meta.split(' · ')[0]].filter(Boolean).join(', ') };
  }
  if (kind === 'spell' || kind === 'cantripTarget') {
    const school = schoolName(raw.school);
    const icon = `school${school}`;
    return { ...base, icon: ICONS[icon] ? icon : base.icon, sub: [raw.level === 0 ? 'Cantrip' : spellLevelLabel(raw.level), school].filter(Boolean).join(', ') };
  }
  if (kind === 'plan') return { ...base, icon: itemEntity.thumb(raw, db)?.icon ?? base.icon, sub: itemEntity.card(raw, db).rarity?.label ?? '' };
  return { ...base, icon: featureIcon(raw.name, flatText(raw.entries)), sub: optionBlurb(raw) };
}
