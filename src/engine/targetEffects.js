// =============================================================================
// targetEffects: o que uma fonte faz aos alvos (o turno do jogador no modo de combate, CM3)
// =============================================================================
// O QUE FAZ
//   O mestre escolhe a FONTE do que o jogador fez (uma magia com o círculo, Grapple, Shove, uma manobra) e o
//   PlayerActionPanel se preenche: o jeito (attack, save, damage, effect), a salvaguarda (o atributo, ou "o alvo escolhe",
//   e o que o sucesso faz), as linhas de dano com o dado ao lado e o tipo, as condições e os efeitos com mecânica, a
//   concentração e a salvaguarda que se repete. A maior parte vem dos campos do 5e.tools e da leitura de magias do play
//   mode; o que só o texto diz vem do registro curado.
//
// FUNÇÕES
//   TARGET_EFFECTS: o registro curado por nome (minúsculo): magias cujo efeito no alvo só o texto dá (Bane, Slow, Sleep,
//     Faerie Fire), as ações da mesa (Grapple, Shove) e manobras e features (Stunning Strike, Trip Attack). Cada entrada:
//     `kind` (action, feature, ou nada para magia), `mode`, `save` ({ abilities, chooses, onSave }), `conditions`,
//     `conditionChoices`, `chosen(escolha)` (o efeito pela escolha de quem lançou: o atributo do Hex), `modifier` (os campos do efeito, o vocabulário do playEffects), `repeat`, `stage`, `time` (até quando, engine/until), `endsOnDamage`, `zone` (a área que pega de novo, engine/zones), `note`.
//   targetEffectsOf(source, opts): o preparo de uma fonte ({ kind: 'spell', raw } ou { kind: 'curated', key }) no círculo
//     `level` e no nível `casterLevel` (os cantrips), com a `choice` do jogador,: { what, mode, save, damage, effects, conditionChoices, concentration,
//     repeat, levels, note }.
//   curatedSources(): as entradas curadas que não são magia (as ações e as features), para a lista da entity.
//   spellDamageLines(raw, level, casterLevel): as linhas de dano da magia (o dado e o tipo, com o upcast nas que crescem; `joined` na que vem junto da primeira).
//   spellHealLine(raw, level): a linha de cura, ou null quando a cura não é o que a magia faz ao ser lançada.
//   onSaveOf(raw): 'half' quando o texto diz metade no sucesso, senão 'none'.
//   addDice(base, per, n): o dado base mais n vezes o dado do upcast.
//   spellTime(raw): por dentro, até quando dura o que a magia deixa (engine/until), só nas sem concentração.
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
//   - Nenhuma magia que atinge outros fica sem conta. Uma magia narrativa (Polymorph, Forcecage, Zone of Truth) entra só com o `note`, o resumo do que a falha
//     faz: o mestre narra, e a janela diz o que narrar. Um número do texto vai no `modifier` (Ray of Enfeeblement, Inflict
//     Doubt); o que só vale num caso (a reação de Strength, o teste de Concentração) vai `optional`, desligado na rolagem.
//   - O `speeds` do modificador só aumenta (o maior vence, playEffects): uma velocidade que cai a 0 (Earthbind) fica na nota.
//   - Enlarge/Reduce num alvo hostil é o Reduce (o alvo só salva quando não quer); o Enlarge num aliado vai pelo "Add effect".
// -----------------------------------------------------------------------------

import { damagePairs, spellMechanics } from './playCatalog';
import { readTime } from './until';
import { zoneWhen } from './zones';

export const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };

const FULL = Object.fromEntries(Object.entries(ABILITY).map(([name, ab]) => [ab, name[0].toUpperCase() + name.slice(1)]));

/** "Until the start of your next turn". */
const YOURS = { whose: 'source', when: 'start' };

export const TARGET_EFFECTS = {
  hex: {
    modifier: { label: 'Hex', notes: ['Disadvantage on ability checks with the ability the caster chose; the caster deals extra Necrotic damage to it'] },
    chosen: (ab) => FULL[ab] && { label: `Hex (${FULL[ab]})`, notes: ['The caster deals extra Necrotic damage to it'], effects: [{ targets: [`check:${ab}`], mode: 'disadvantage', label: 'Hex' }] },
  },
  "hunter's mark": { modifier: { label: "Hunter's Mark", notes: ['The caster deals extra Force damage to it and has Advantage to find it'] } },
  'bestow curse': {
    modifier: { label: 'Bestow Curse', notes: ['One curse of the caster\'s choice'] },
    chosen: (c) => ({
      harm: { label: 'Bestow Curse', notes: ['The caster deals an extra 1d8 Necrotic damage to it'] },
      attack: { label: 'Bestow Curse', effects: [{ targets: ['attack'], mode: 'disadvantage', optional: true, label: 'Bestow Curse', note: 'Only against the caster' }] },
      dodge: { label: 'Bestow Curse', notes: ['At the start of each of its turns: a Wisdom save, or it takes the Dodge action'] },
    }[c] ?? (FULL[c] && { label: `Bestow Curse (${FULL[c]})`, effects: [{ targets: [`check:${c}`, `save:${c}`], mode: 'disadvantage', label: 'Bestow Curse' }] })),
  },
  'elemental bane': {
    modifier: { label: 'Elemental Bane', notes: ['No Resistance to the chosen type, and an extra 2d6 of it the first time each turn it takes that type'] },
    chosen: (type) => ({ label: `Elemental Bane (${type})`, notes: [`No Resistance to ${type}, and an extra 2d6 ${type} damage the first time each turn it takes that type`] }),
  },
  bane: { modifier: { label: 'Bane', effects: [{ targets: ['attack', 'save'], formula: '-1d4', label: 'Bane' }] } },
  slow: {
    modifier: { label: 'Slow', ac: -2, speedTimes: 0.5, notes: ['-2 to Dexterity saves; no Reactions; an action or a Bonus Action, not both; one attack per Attack action'] },
    repeat: true,
  },
  'faerie fire': { modifier: { label: 'Faerie Fire', notes: ['Attack rolls against it have Advantage; it gains no benefit from being Invisible'] } },
  'ray of frost': { time: YOURS, modifier: { label: 'Ray of Frost', speed: -10, notes: ['Speed 10 feet lower until the start of the caster\'s next turn'] } },
  'guiding bolt': { time: { whose: 'source', when: 'end' }, modifier: { label: 'Guiding Bolt', notes: ['The next attack roll against it before the end of the caster\'s next turn has Advantage'] } },
  sleep: { conditions: ['Incapacitated'], conditionChoices: [], repeat: true, stage: 'Unconscious', endsOnDamage: true },
  'hypnotic pattern': { conditions: ['Charmed', 'Incapacitated'], conditionChoices: [], endsOnDamage: true },
  'hold person': { repeat: true },
  'hold monster': { repeat: true },
  "jim's glowing coin": { modifier: { label: "Jim's Glowing Coin", effects: [{ targets: ['skill:prc', 'initiative'], mode: 'disadvantage', label: 'Distracted' }] } },
  'inflict doubt': { modifier: { label: 'Inflict Doubt', effects: [{ targets: ['attack', 'check', 'save', 'initiative'], mode: 'disadvantage', label: 'Inflict Doubt' }] } },
  'uncertain footing': { modifier: { label: 'Uncertain Footing', speedTimes: 0.5, notes: ["Can't take the Dash action"] } },
  'disruptive tune': { modifier: { label: 'Disruptive Tune', effects: [{ targets: ['save:con'], mode: 'disadvantage', optional: true, label: 'Disruptive Tune (to keep Concentration)' }] }, note: 'A failed save also ends its Concentration now' },
  'ray of enfeeblement': {
    modifier: { label: 'Ray of Enfeeblement', effects: [{ targets: ['check:str', 'save:str'], mode: 'disadvantage', label: 'Ray of Enfeeblement' }, { targets: ['attack'], mode: 'disadvantage', optional: true, label: 'Ray of Enfeeblement (a Strength attack)' }, { targets: ['damage'], formula: '-1d8', label: 'Ray of Enfeeblement' }] },
    note: 'On a success: Disadvantage on its next attack roll before the start of the caster\'s next turn',
  },
  earthbind: { modifier: { label: 'Earthbind', notes: ['Fly Speed 0; an airborne target descends 60 feet per round'] } },
  enthrall: { modifier: { label: 'Enthrall', effects: [{ targets: ['skill:prc'], formula: '-10', label: 'Enthrall' }], notes: ['-10 to Passive Perception too'] }, note: 'A creature you or your allies are fighting succeeds automatically' },
  'compelled duel': { modifier: { label: 'Compelled Duel', notes: ['Disadvantage on attack rolls against anyone but the caster; can\'t willingly move more than 30 feet from the caster'] }, note: 'Ends if the caster attacks or casts at another enemy, an ally damages the target, or the caster ends a turn more than 30 feet away' },
  'enlarge/reduce': {
    modifier: { label: 'Reduce', notes: ['Size one category smaller; weapon damage -1d4 (minimum 1)'], effects: [{ targets: ['check:str', 'save:str'], mode: 'disadvantage', label: 'Reduce' }, { targets: ['damage'], formula: '-1d4', when: 'weaponAttack', label: 'Reduce (weapon, minimum 1)' }] },
    note: 'An unwilling target saves; Reduce here (Enlarge on an ally goes through Add effect)',
  },
  confusion: { modifier: { label: 'Confusion', notes: ['No Bonus Actions or Reactions; at the start of each turn 1d10: 1 moves in a random direction, 2-6 does nothing, 7-8 one melee attack on a random creature in reach, 9-10 acts normally'] } },
  'calm emotions': { note: 'Choose for each: Immunity to Charmed and Frightened (suppressed if already), or Indifferent toward chosen creatures until it or an ally takes damage' },
  'enemies abound': { modifier: { label: 'Enemies Abound', notes: ['Every creature is an enemy: it picks targets at random among those in range and must take opportunity attacks'] }, note: 'Repeats the save each time it takes damage; immune to Frightened succeeds automatically' },
  'nathair\'s mischief': { note: 'Roll 1d4 at the start of each of the caster\'s turns: 1 Charmed (Wisdom), 2 Blinded (Dexterity), 3 Incapacitated and moves randomly (Wisdom), 4 Difficult Terrain; each until the caster\'s next turn' },
  'tether essence': { note: 'Both targets must fail: then damage and healing on one also land on the other, and 0 HP on either ends it. Disadvantage on the save within 30 feet of each other' },
  'aura of evasion': { note: 'The caster and allies in the 30-foot aura: Advantage on Dexterity saves; none of the damage on a successful half-damage Dexterity save, half on a failure' },
  'death grip': { note: 'Pulled straight to the nearest free space within 5 feet of the caster' },
  gust: { note: 'A Medium or smaller creature is pushed up to 5 feet' },
  'gust of wind': { note: 'Pushed 15 feet along the line; the save repeats when it ends its turn in the line; moving toward the caster costs 2 feet per foot' },
  'vortex warp': { note: 'Teleported to a free space the caster chooses within range (the target can choose to fail)' },
  scatter: { note: 'Teleported to a free space on the ground within 120 feet of the caster' },
  'temporal shunt': { note: 'Vanishes until the start of its next turn: the attack misses or the spell is wasted' },
  counterspell: { note: 'On a failure the spell fails and its action is wasted; a spell slot is not spent' },
  'levitate': { note: 'Rises up to 20 feet and stays there; moves only by pulling along a surface, like climbing' },
  'reverse gravity': { note: 'A success grabs a fixed object; on a failure it falls up and takes falling damage on what it hits, then falls when the spell ends' },
  "otiluke's resilient sphere": { note: 'Enclosed: nothing passes in or out, it can\'t be harmed from outside nor harm outside; it can roll the sphere at half Speed' },
  forcecage: { note: 'No save to be trapped; the Charisma save is only to leave by teleportation or planar travel' },
  'wall of stone': { note: 'Only a creature that would be enclosed saves: on a success it uses its Reaction to move out' },
  polymorph: { note: 'Becomes a Beast of CR up to its own; Temporary Hit Points equal to the form\'s HP, and it reverts when they are gone' },
  'mass polymorph': { note: 'Each becomes a Beast; Temporary Hit Points equal to the form\'s HP, and it reverts when they are gone' },
  'true polymorph': { note: 'Becomes another creature or an object; as a creature, Temporary Hit Points equal to the new form\'s HP' },
  'magic jar': { note: 'On a failure the caster possesses the body and the target\'s soul goes into the container' },
  'planar binding': { note: 'Bound to serve the caster for the duration' },
  'dispel evil and good': { note: 'Dismissal: a Celestial, Elemental, Fey, Fiend or Undead goes back to its home plane' },
  'magic circle': { note: 'Only to enter (or leave, reversed) by teleportation; the chosen types also have Disadvantage on attacks against those inside' },
  'temple of the gods': { note: 'A chosen type can\'t enter for 24 hours; inside, it subtracts 1d4 from attacks, checks and saves' },
  'summon greater demon': { note: 'The demon saves at the end of each of its turns: a success ends the caster\'s control' },
  sanctuary: { note: 'Whoever targets the warded creature saves or picks a new target; it ends when the warded creature attacks, casts or deals damage' },
  'zone of truth': { note: 'Can\'t speak a deliberate lie in the zone; the caster knows who failed' },
  'detect thoughts': { note: 'Probe deeper: on a failure the caster learns its reasoning and emotions; on a success the spell ends' },
  scrying: { note: 'The save gets +5 to -10 by how well the caster knows the target and the connection; a failure places the sensor' },
  seeming: { note: 'An unwilling target saves to keep its real look' },
  'animal messenger': { note: 'A Tiny Beast of CR 0 carries the message' },
  grapple: {
    kind: 'action', source: 'XPHB', mode: 'save', save: { abilities: ['str', 'dex'], chooses: true, onSave: 'none' },
    conditions: ['Grappled'], note: 'DC 8 + the player\'s Strength modifier + Proficiency Bonus; the target chooses Strength or Dexterity',
  },
  shove: {
    kind: 'action', source: 'XPHB', mode: 'save', save: { abilities: ['str', 'dex'], chooses: true, onSave: 'none' },
    conditionChoices: ['Prone'], conditionOf: { prone: ['Prone'] }, note: 'Prone, or pushed 5 feet away; DC 8 + the player\'s Strength modifier + Proficiency Bonus',
  },
  'stunning strike': {
    kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['con'], onSave: 'none' },
    conditions: ['Stunned'], time: YOURS, note: 'Until the start of the Monk\'s next turn; on a success its Speed is halved and the next attack against it has Advantage',
  },
  'trip attack': { kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['str'], onSave: 'none' }, conditions: ['Prone'], note: 'Add the Superiority Die to the damage' },
  'menacing attack': { kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['wis'], onSave: 'none' }, conditions: ['Frightened'], time: { whose: 'source', when: 'end' }, note: 'Add the Superiority Die to the damage; Frightened until the end of the Fighter\'s next turn' },
  'turn undead': {
    kind: 'feature', source: 'XPHB', mode: 'save', save: { abilities: ['wis'], onSave: 'none' }, conditions: ['Frightened', 'Incapacitated'],
    time: { minute: true }, endsOnDamage: true, note: 'It moves as far from the Cleric as it can; ends early if it takes damage or the Cleric is Incapacitated or dies',
  },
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
  const extra = raw.level > 0 && m.upcast ? (m.upcastAt ? m.upcastAt.filter((n) => n <= level).length : Math.max(0, level - raw.level)) : 0;
  if (m.damage.typeOptions) return [{ dice: addDice(m.damage.dice, m.upcast, extra), type: '', typeOptions: m.damage.typeOptions }];
  const pairs = damagePairs(raw);
  if (pairs.length > 1) return pairs.map((p, i) => ({ dice: p.grows ? addDice(i === 0 ? m.damage.dice ?? p.dice : p.dice, m.upcast, extra) : p.dice, type: p.type, ...(p.joined ? { joined: true } : {}) }));
  return [{ dice: addDice(m.damage.dice, m.upcast, extra), type: m.damage.types[0] ?? '' }];
}

/** A linha de cura de uma magia, ou null: o dado com o upcast, ou o número fixo do texto. */
export function spellHealLine(raw, level) {
  const m = spellMechanics(raw, 1);
  if (!m.heal || !HEALS_NOW.test(JSON.stringify(raw.entries ?? []).replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1'))) return null;
  const extra = raw.level > 0 && m.upcast ? Math.max(0, level - raw.level) : 0;
  return { dice: `${addDice(m.heal.dice, m.upcast, extra)}${m.heal.addMod ? ' + spellcasting modifier' : ''}`, type: '' };
}

/** O prazo das condições de uma magia sem concentração: o que o texto diz, ou o minuto da duração dela. */
function spellTime(raw) {
  if (raw.duration?.some((d) => d.concentration)) return null;
  const d = raw.duration?.[0]?.duration;
  return readTime(JSON.stringify(raw.entries ?? [])) ?? (d?.type === 'minute' && d.amount === 1 ? { minute: true } : null);
}

const HEALS_NOW = /\bregains?\b|\brestor(?:e|es|ing)\b/i;

/** As entradas curadas que não são magia: as ações da mesa e as features. */
export function curatedSources() {
  return Object.entries(TARGET_EFFECTS).filter(([, e]) => e.kind).map(([key, e]) => ({ key, name: titleCase(key), kind: e.kind, source: e.source ?? '' }));
}

/**
 * O que uma fonte faz aos alvos, pronto para o PlayerActionPanel.
 * @param {{ kind: 'spell', raw: object }|{ kind: 'curated', key: string }} source
 * @param {{ level?: number, casterLevel?: number }} [opts]
 */
export function targetEffectsOf(source, { level = null, casterLevel = 1, choice = null } = {}) {
  if (source.kind === 'curated') {
    const e = TARGET_EFFECTS[source.key] ?? {};
    return {
      what: titleCase(source.key),
      mode: e.mode ?? 'effect',
      save: e.save ? { ability: e.save.abilities[0], abilities: e.save.abilities, chooses: !!e.save.chooses, onSave: e.save.onSave ?? 'none' } : null,
      damage: [],
      effects: [...(e.conditions ?? e.conditionOf?.[choice] ?? []).map((name) => ({ kind: 'condition', name })), ...(e.modifier ? [{ kind: 'effect', name: e.modifier.label, modifier: e.modifier }] : [])],
      conditionChoices: e.conditionChoices ?? [],
      concentration: false,
      repeat: !!e.repeat,
      stage: e.stage ?? null,
      time: e.time ?? null,
      endsOnDamage: !!e.endsOnDamage,
      levels: null,
      note: e.note ?? '',
    };
  }
  const raw = source.raw;
  const curated = TARGET_EFFECTS[String(raw.name).toLowerCase()] ?? {};
  const modifier = (choice && curated.chosen?.(choice)) || curated.modifier;
  const at = raw.level > 0 ? Math.max(raw.level, Math.min(9, level ?? raw.level)) : 0;
  const saves = (raw.savingThrow ?? []).map((a) => ABILITY[a] ?? String(a).slice(0, 3));
  const damage = spellDamageLines(raw, at, casterLevel);
  const fromData = (raw.conditionInflict ?? []).map(titleCase);
  const conditions = curated.conditions ?? (fromData.length === 1 ? fromData : []);
  const choices = curated.conditionChoices ?? (fromData.length > 1 ? fromData : []);
  const heal = raw.spellAttack?.length || saves.length || damage.length ? null : spellHealLine(raw, at);
  const mode = curated.mode ?? (raw.spellAttack?.length ? 'attack' : saves.length ? 'save' : damage.length ? 'damage' : heal ? 'heal' : 'effect');
  return {
    what: raw.name,
    mode,
    save: saves.length ? { ability: saves[0], abilities: saves, chooses: saves.length > 1 && /choice/i.test(JSON.stringify(raw.entries ?? [])), onSave: onSaveOf(raw) } : null,
    damage: heal ? [heal] : damage,
    effects: [...conditions.map((name) => ({ kind: 'condition', name })), ...(modifier ? [{ kind: 'effect', name: modifier.label, modifier }] : [])],
    conditionChoices: choices,
    concentration: !!raw.duration?.some((d) => d.concentration),
    repeat: !!curated.repeat || /repeats? the sav/i.test(JSON.stringify(raw.entries ?? [])),
    stage: curated.stage ?? null,
    time: curated.time ?? spellTime(raw),
    endsOnDamage: !!curated.endsOnDamage,
    zone: saves.length || damage.length ? zoneWhen(raw) : null,
    levels: raw.level > 0 ? { min: raw.level, max: 9, at } : null,
    note: curated.note ?? '',
  };
}
