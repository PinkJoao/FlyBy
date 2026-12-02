// =============================================================================
// targetEffects: o que uma fonte faz aos alvos (o turno do jogador no modo de combate, CM3, DDL-0390)
// =============================================================================
// O QUE FAZ
//   O mestre escolhe a FONTE do que o jogador fez (uma magia com o círculo, Grapple, Shove, uma manobra) e o
//   PlayerComposer se preenche: o jeito (attack, save, damage, effect), a salvaguarda (o atributo, ou "o alvo escolhe",
//   e o que o sucesso faz), as linhas de dano com o dado ao lado e o tipo, as condições e os efeitos com mecânica, a
//   concentração e a salvaguarda que se repete. A maior parte vem dos campos do 5e.tools e da leitura de magias do play
//   mode; o que só o texto diz vem do registro curado.
//
// FUNÇÕES
//   TARGET_EFFECTS: o registro curado por nome (minúsculo): magias cujo efeito no alvo só o texto dá (Bane, Slow, Sleep,
//     Faerie Fire), as ações da mesa (Grapple, Shove) e manobras e features (Stunning Strike, Trip Attack). Cada entrada:
//     `kind` (action, feature, ou nada para magia), `mode`, `save` ({ abilities, chooses, onSave }), `conditions`,
//     `conditionChoices`, `modifier` (os campos do efeito, o vocabulário do playEffects), `repeat`, `stage`, `note`.
//   targetEffectsOf(source, opts): o preparo de uma fonte ({ kind: 'spell', raw } ou { kind: 'curated', key }) no círculo
//     `level` e no nível `casterLevel` (os cantrips): { what, mode, save, damage, effects, conditionChoices, concentration,
//     repeat, levels, note }.
//   curatedSources(): as entradas curadas que não são magia (as ações e as features), para a lista da entity.
//   spellDamageLines(raw, level, casterLevel): as linhas de dano da magia (o dado e o tipo, com o upcast na primeira).
//   onSaveOf(raw): 'half' quando o texto diz metade no sucesso, senão 'none'.
//   addDice(base, per, n): o dado base mais n vezes o dado do upcast.
//   ABILITY: o nome inteiro do 5e.tools para as três letras. titleCase(s): cada palavra com a inicial maiúscula.
//
// DECISÕES E ARMADILHAS
//   - As condições do dado (`conditionInflict`) só entram sozinhas quando são UMA; com várias, a magia escolhe entre elas
//     (Eyebite, Command em versões antigas) e elas viram sugestões (`conditionChoices`), que o mestre toca.
//   - O dano de vários tipos sai do texto ({@damage 5d6} fire ... {@damage 5d6} radiant): uma linha por tipo; o upcast
//     do play mode (`spellMechanics`) vale para a primeira e para cada tipo que o texto do círculo maior nomeia ("The Fire
//     damage and the Radiant damage increase"). Um tipo à escolha (Chromatic Orb) vem sem tipo, com as opções.
//   - "O alvo escolhe" (Grapple, Shove: STR ou DEX) é `chooses`: a ação do jogador rola o atributo de bônus maior de cada
//     monstro.
//   - O texto curado é um resumo de regra, como os do SPELL_EFFECTS do play mode: nunca texto de livro.
//   - O registro é medido por `scripts/survey-target-effects.js`: as magias que atingem outros e ficam sem conta.
// -----------------------------------------------------------------------------

import { spellMechanics } from './playCatalog';

export const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };

export const TARGET_EFFECTS = {
  bane: { modifier: { label: 'Bane', effects: [{ targets: ['attack', 'save'], formula: '-1d4', label: 'Bane' }] } },
  slow: {
    modifier: { label: 'Slow', ac: -2, speedTimes: 0.5, notes: ['-2 to Dexterity saves; no Reactions; an action or a Bonus Action, not both; one attack per Attack action'] },
    repeat: true,
  },
  'faerie fire': { modifier: { label: 'Faerie Fire', notes: ['Attack rolls against it have Advantage; it gains no benefit from being Invisible'] } },
  'ray of frost': { modifier: { label: 'Ray of Frost', speed: -10, notes: ['Speed 10 feet lower until the start of the caster\'s next turn'] } },
  'guiding bolt': { modifier: { label: 'Guiding Bolt', notes: ['The next attack roll against it before the end of the caster\'s next turn has Advantage'] } },
  sleep: { conditions: ['Incapacitated'], conditionChoices: [], repeat: true, stage: 'Unconscious' },
  'hold person': { repeat: true },
  'hold monster': { repeat: true },
  grapple: {
    kind: 'action', source: 'XPHB', mode: 'save', save: { abilities: ['str', 'dex'], chooses: true, onSave: 'none' },
    conditions: ['Grappled'], note: 'DC 8 + the player\'s Strength modifier + Proficiency Bonus; the target chooses Strength or Dexterity',
  },
  shove: {
    kind: 'action', source: 'XPHB', mode: 'save', save: { abilities: ['str', 'dex'], chooses: true, onSave: 'none' },
    conditionChoices: ['Prone'], note: 'Prone, or pushed 5 feet away; DC 8 + the player\'s Strength modifier + Proficiency Bonus',
  },
  'stunning strike': {
    kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['con'], onSave: 'none' },
    conditions: ['Stunned'], note: 'Until the start of the Monk\'s next turn; on a success its Speed is halved and the next attack against it has Advantage',
  },
  'trip attack': { kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['str'], onSave: 'none' }, conditions: ['Prone'], note: 'Add the Superiority Die to the damage' },
  'menacing attack': { kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['wis'], onSave: 'none' }, conditions: ['Frightened'], note: 'Add the Superiority Die to the damage; Frightened until the end of the Fighter\'s next turn' },
  'pushing attack': { kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['str'], onSave: 'none' }, note: 'Add the Superiority Die to the damage; pushed up to 15 feet on a failure' },
};

const titleCase = (s) => String(s).replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/** O dado base mais n vezes o dado do upcast. */
export function addDice(base, per, n) {
  if (!n || !per) return base;
  const m = String(per).match(/^(\d*)d(\d+)$/);
  const b = String(base ?? '').match(/^(\d*)d(\d+)$/);
  if (m && b && m[2] === b[2]) return `${(Number(b[1]) || 1) + (Number(m[1]) || 1) * n}d${b[2]}`;
  if (m) return `${base} + ${(Number(m[1]) || 1) * n}d${m[2]}`;
  return `${base} + ${n} x (${per})`;
}

/** 'half' quando o texto diz metade no sucesso, senão 'none'. */
export function onSaveOf(raw) {
  return /half as much damage|half damage|takes half/i.test(JSON.stringify(raw?.entries ?? [])) ? 'half' : 'none';
}

/** As linhas de dano de uma magia: o dado e o tipo de cada uma, com o upcast na primeira. */
export function spellDamageLines(raw, level, casterLevel) {
  const m = spellMechanics(raw, casterLevel);
  if (!m.damage) return [];
  const extra = raw.level > 0 && m.upcast ? Math.max(0, level - raw.level) : 0;
  if (m.damage.typeOptions) return [{ dice: addDice(m.damage.dice, m.upcast, extra), type: '', typeOptions: m.damage.typeOptions }];
  const text = JSON.stringify(raw.entries ?? []);
  const pairs = [];
  for (const hit of text.matchAll(/\{@damage ([^}|]+)[^}]*\}\s+([a-z]+) damage/gi)) {
    const type = hit[2].toLowerCase();
    if ((raw.damageInflict ?? []).includes(type) && !pairs.some((p) => p.type === type)) pairs.push({ dice: hit[1], type });
  }
  const higher = JSON.stringify(raw.entriesHigherLevel ?? []).toLowerCase();
  if (pairs.length > 1) return pairs.map((p, i) => ({ dice: i === 0 || higher.includes(`${p.type} damage`) ? addDice(i === 0 ? m.damage.dice ?? p.dice : p.dice, m.upcast, extra) : p.dice, type: p.type }));
  return [{ dice: addDice(m.damage.dice, m.upcast, extra), type: m.damage.types[0] ?? '' }];
}

/** As entradas curadas que não são magia: as ações da mesa e as features. */
export function curatedSources() {
  return Object.entries(TARGET_EFFECTS).filter(([, e]) => e.kind).map(([key, e]) => ({ key, name: titleCase(key), kind: e.kind, source: e.source ?? '' }));
}

/**
 * O que uma fonte faz aos alvos, pronto para o PlayerComposer.
 * @param {{ kind: 'spell', raw: object }|{ kind: 'curated', key: string }} source
 * @param {{ level?: number, casterLevel?: number }} [opts]
 */
export function targetEffectsOf(source, { level = null, casterLevel = 1 } = {}) {
  if (source.kind === 'curated') {
    const e = TARGET_EFFECTS[source.key] ?? {};
    return {
      what: titleCase(source.key),
      mode: e.mode ?? 'effect',
      save: e.save ? { ability: e.save.abilities[0], abilities: e.save.abilities, chooses: !!e.save.chooses, onSave: e.save.onSave ?? 'none' } : null,
      damage: [],
      effects: [...(e.conditions ?? []).map((name) => ({ kind: 'condition', name })), ...(e.modifier ? [{ kind: 'effect', name: e.modifier.label, modifier: e.modifier }] : [])],
      conditionChoices: e.conditionChoices ?? [],
      concentration: false,
      repeat: !!e.repeat,
      stage: e.stage ?? null,
      levels: null,
      note: e.note ?? '',
    };
  }
  const raw = source.raw;
  const curated = TARGET_EFFECTS[String(raw.name).toLowerCase()] ?? {};
  const at = raw.level > 0 ? Math.max(raw.level, Math.min(9, level ?? raw.level)) : 0;
  const saves = (raw.savingThrow ?? []).map((a) => ABILITY[a] ?? String(a).slice(0, 3));
  const damage = spellDamageLines(raw, at, casterLevel);
  const fromData = (raw.conditionInflict ?? []).map(titleCase);
  const conditions = curated.conditions ?? (fromData.length === 1 ? fromData : []);
  const choices = curated.conditionChoices ?? (fromData.length > 1 ? fromData : []);
  const mode = curated.mode ?? (raw.spellAttack?.length ? 'attack' : saves.length ? 'save' : damage.length ? 'damage' : 'effect');
  return {
    what: raw.name,
    mode,
    save: saves.length ? { ability: saves[0], abilities: saves, chooses: saves.length > 1 && /choice/i.test(JSON.stringify(raw.entries ?? [])), onSave: onSaveOf(raw) } : null,
    damage,
    effects: [...conditions.map((name) => ({ kind: 'condition', name })), ...(curated.modifier ? [{ kind: 'effect', name: curated.modifier.label, modifier: curated.modifier }] : [])],
    conditionChoices: choices,
    concentration: !!raw.duration?.some((d) => d.concentration),
    repeat: !!curated.repeat || /repeats? the sav/i.test(JSON.stringify(raw.entries ?? [])),
    stage: curated.stage ?? null,
    levels: raw.level > 0 ? { min: raw.level, max: 9, at } : null,
    note: curated.note ?? '',
  };
}
