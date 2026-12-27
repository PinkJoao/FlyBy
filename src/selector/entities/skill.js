// =============================================================================
// skill: a entity de perícia
// =============================================================================
// O QUE FAZ
//   O seletor de perícia (Background, pools mistos): para que serve cada uma, no card e na
//   descrição, o atributo que ela usa e, com a ficha, o bônus que ela dá a este personagem.
//
// FUNÇÕES
//   signed(n): o número com o sinal.
//   abilityOf(s): a habilidade da perícia.
//   makeSkillEntity(derived, expertise): a entity com o bônus desta ficha: o de agora e o que fica com a escolha.
//
// DECISÕES E ARMADILHAS
//   - `sorts`: Ability, pela habilidade da perícia.
// -----------------------------------------------------------------------------

import { plainWindow } from '../plainWindow';
import { latestOnly } from '../reprints';
import { blurbOf } from '../blurb';
import { skillCode } from '../../engine/classData';

const ABILITY_NAME = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

const ABILITY_ICON = { Strength: 'abilityStr', Dexterity: 'abilityDex', Constitution: 'abilityCon', Intelligence: 'abilityInt', Wisdom: 'abilityWis', Charisma: 'abilityCha' };

function abilityOf(s) {
  const a = Array.isArray(s.ability) ? s.ability[0] : s.ability;
  return a ? (ABILITY_NAME[a] ?? a) : null;
}

const skillEntity = {
  type: 'skill',
  title: 'Skill',

  list: (db) => latestOnly(db?.skills?.skill ?? []),

  idOf: (s) => s.name,

  precompute: (s) => ({
    searchText: `${s.name} ${s.source}`.toLowerCase(),
    filterValues: {
      source: [s.source].filter(Boolean),
      ability: [abilityOf(s)].filter(Boolean),
    },
  }),

  icon: (s) => ABILITY_ICON[abilityOf(s)] ?? 'proficiency',

  sorts: [
    { value: 'ability', label: 'Ability', defaultDir: 'asc', dirLabels: ['A to Z', 'Z to A'], keyOf: (s) => abilityOf(s) ?? null },
  ],

  filters: [
    { id: 'ability', header: 'Ability', derive: true },
    { id: 'source', header: 'Source', derive: true },
  ],

  meta: (s) => (abilityOf(s) ? [{ label: 'Ability', value: abilityOf(s) }] : []),

  window: plainWindow((s) => (abilityOf(s) ? `${abilityOf(s)} skill` : null), ['Ability']),

  card: (s) => ({ title: s.name, meta: abilityOf(s) ?? undefined, text: blurbOf(s.entries), badges: [] }),
};

const signed = (n) => (n < 0 ? `${n}` : `+${n}`);

/** A entity de perícia com o bônus desta ficha. */
export function makeSkillEntity(derived, expertise = false) {
  if (!derived?.skills) return skillEntity;
  const pb = derived.proficiencyBonus ?? 2;
  const bonusOf = (raw) => {
    const now = derived.skills[skillCode(raw.name)];
    if (!now) return null;
    const mod = derived.modifiers?.[now.ability] ?? 0;
    const after = expertise ? now.bonus + pb : now.proficiency > 0 ? now.bonus : mod + pb;
    return { now: now.bonus, after };
  };
  return {
    ...skillEntity,
    meta: (s, db) => {
      const b = bonusOf(s);
      return [...skillEntity.meta(s, db), ...(b ? [{ label: 'Your bonus', value: signed(b.now) }, ...(b.after === b.now ? [] : [{ label: expertise ? 'With Expertise' : 'With proficiency', value: signed(b.after), highlight: true }])] : [])];
    },
    card: (s, db) => {
      const base = skillEntity.card(s, db);
      const b = bonusOf(s);
      return b ? { ...base, meta: `${base.meta ?? ''}: ${signed(b.now)} now, ${signed(b.after)} with this` } : base;
    },
  };
}

export default skillEntity;
