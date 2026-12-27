// =============================================================================
// guideTrial: o teste do personagem no fim do guia, tirado dos dados da ficha
// =============================================================================
// O QUE FAZ
//   A conta de cada desafio: com que ataque ou magia responder ao ogro, a salvaguarda dele, uma perícia treinada e outra não, e as
//   regras que cada um usa. Também as três perguntas que sugerem classes e o traço que dá o emblema da espécie. Puro: nada de tela;
//   os dados do personagem rolam por playActions.
//
// FUNÇÕES
//   RIVAL: o ogro (CA, ataque, o dano de quem está cansado, os bônus de salvaguarda).
//   LESSONS: as regras usadas no teste, com o texto curto e o nome da regra.
//   odds(bonus, dc): a chance, em %, de um d20 com o bônus alcançar o número.
//   hits(result, dc): um d20 rolado acertou (o 1 erra e o 20 acerta)?
//   trialSheet(character, db): a ficha com o que falta para provar (o kit da classe e um truque de ataque).
//   attackCantrip(db, list), average(attack), attackVerb(attack): o truque, a média e o verbo do ataque.
//   trialAttack(character, db): { attack, catalog, bonus, verb } do melhor ataque, ou null.
//   halfOnSave(raw), spellOption(entry, origin, raw), trialOptions(character, db): os golpes e as magias com que responder.
//   strike(option, roll, damage): o que o golpe fez, com os dados já rolados.
//   plain(entries), traitsOf(raceObj): o texto sem marcas e os traços com texto.
//   trialTrait(raceObj, derived): { kind, name, feet, type, entries } do traço que dá a cara da espécie, ou null.
//   trialSkills(character, derived, names): { trained, untrained }, cada uma { skill, name, ability, bonus, without } ou null.
//   tasteOf(raw): o que os dados de uma classe dizem dela.
//   QUESTIONS, suggestClasses(classes, answers): as três perguntas e as três classes que combinam.
//
// DECISÕES E ARMADILHAS
//   - Tudo sai do que o dado DIZ (tem ataque, pede salvaguarda, cura), nunca de uma lista de nomes: vale para conteúdo legado,
//     importado e futuro.
//   - A ficha do teste é uma cópia: nada daqui é gravado. O kit entra só com o inventário vazio, e o truque só para quem
//     conjura e ainda não escolheu um de ataque.
//   - O ogro está cansado: o dano dele (1d4 + 1) nunca derruba um personagem de nível 1 no primeiro golpe.
//   - Só entram magias que se resolvem na hora: ataque, salvaguarda ou cura. A que causa dano depois (Hunter's Mark) fica fora.
//   - A classe é sugerida pelo dado de vida, pela conjuração, pelas armaduras e pelo atributo principal da própria classe.
// -----------------------------------------------------------------------------

import { resolveClassObj } from './resolve';
import { derivePlayCatalog } from './playCatalog';
import { allSpells, classSpellList, rangeRank, resolveSpellObj } from './spells';
import { parseStartingEquipment, isGoldOnlyOption, startingKitInventory } from './startingEquipment';

export const RIVAL = { name: 'ogre', ac: 11, attack: 6, damage: '1d4 + 1', saves: { str: 4, dex: -1, con: 3, int: -3, wis: -2, cha: -2 } };

export const LESSONS = [
  { id: 'ac', icon: 'armorClass', name: 'Armor Class', text: 'The number an attack must reach to hit.', rule: 'Armor Class' },
  { id: 'hp', icon: 'heal', name: 'Hit points', text: 'Damage lowers them. At 0 you fall. A rest brings them back.', rule: 'Hit Points' },
  { id: 'd20', icon: 'dice', name: 'The d20 roll', text: 'Roll a d20 and add your bonus. Reach the number and it works.', rule: 'D20 Test' },
  { id: 'save', icon: 'dice', name: 'Saving throw', text: 'Some spells make the target roll instead of you.', rule: 'Saving Throw' },
  { id: 'slot', icon: 'concentration', name: 'Spell slots', text: 'A leveled spell spends one. Cantrips are free.', rule: 'Spell Slot' },
  { id: 'prof', icon: 'proficiency', name: 'Proficiency', text: 'A bonus on everything you trained for. It grows with your level.', rule: 'Proficiency' },
  { id: 'mods', icon: 'stepAbilities', name: 'Modifiers', text: 'Without training, only your ability counts.', rule: 'Ability Score and Modifier' },
];

/** A chance, em %, de alcançar o número (o 1 erra, o 20 acerta). */
export const odds = (bonus, dc) => Math.max(5, Math.min(95, (21 - (dc - bonus)) * 5));

/** O d20 rolado alcançou o número? */
export function hits(result, dc) {
  const natural = result?.natural ?? null;
  if (natural === 1) return false;
  if (natural === 20) return true;
  return (result?.total ?? 0) >= dc;
}

/** Um truque da lista da classe que ataca e causa dano, ou null. */
function attackCantrip(db, list) {
  const names = classSpellList(db, list);
  const damage = (s) => Number(JSON.stringify(s.entries ?? []).match(/\{@damage \d+d(\d+)/)?.[1] ?? 0);
  return allSpells(db)
    .filter((s) => s.level === 0 && s.spellAttack?.length && s.damageInflict?.length && names.has(s.name.toLowerCase()))
    .sort((a, b) => rangeRank(b) - rangeRank(a) || damage(b) - damage(a) || a.name.localeCompare(b.name))[0] ?? null;
}

/** A ficha com o que falta para provar; a original não muda. */
export function trialSheet(character, db) {
  const cls = character?.classes?.[0];
  const classObj = cls?.classId ? resolveClassObj(db, cls.classId, cls.source) : null;
  if (!classObj) return character;
  let next = character;
  if (!(character.inventory ?? []).length) {
    const kit = parseStartingEquipment(db, classObj).find((o) => !isGoldOnlyOption(o));
    if (kit) next = { ...next, inventory: startingKitInventory(kit, db) };
  }
  if (classObj.cantripProgression?.[0] && !(cls.spells ?? []).length) {
    const raw = attackCantrip(db, classObj.name);
    if (raw) next = { ...next, classes: next.classes.map((c, i) => (i ? c : { ...c, spells: [{ id: raw.name, source: raw.source }] })) };
  }
  return next;
}

/** A média de um ataque ("2d6" + bônus). */
function average(attack) {
  const [, n = 0, faces = 0] = String(attack.damage?.dice ?? '').match(/^(\d*)d(\d+)/) ?? [];
  return (Number(n) || (faces ? 1 : 0)) * ((Number(faces) + 1) / 2) + (attack.damage?.bonus ?? 0);
}

/** O verbo do botão de um ataque, com o nome dele. */
function attackVerb(attack) {
  if (attack.attack) return `Cast ${attack.name}`;
  if (attack.kind === 'unarmed') return 'Throw a punch';
  return `${attack.range === 'ranged' ? 'Shoot' : 'Swing'} the ${attack.name}`;
}

/** O ataque da prova: o truque de quem conjura, a arma ou o golpe de quem não. */
export function trialAttack(character, db) {
  if (!character?.classes?.some((c) => c.classId)) return null;
  const catalog = derivePlayCatalog(trialSheet(character, db), db);
  const rows = (catalog?.attacks ?? [])
    .filter((a) => a.toHit || a.attack)
    .map((a) => ({ attack: a, bonus: a.toHit?.total ?? a.attack.bonus ?? 0, mean: average(a) }))
    .filter((r) => r.mean > 0);
  const best = rows.sort((a, b) => odds(b.bonus, RIVAL.ac) * b.mean - odds(a.bonus, RIVAL.ac) * a.mean || !!b.attack.attack - !!a.attack.attack)[0];
  return best ? { attack: best.attack, bonus: best.bonus, catalog, verb: attackVerb(best.attack) } : null;
}

/** O sucesso na salvaguarda ainda sofre metade? */
const halfOnSave = (raw) => /half as much|half (?:the |that )?damage/i.test(plain(raw?.entries));

/** Uma magia preparada como resposta ao ogro, ou null se ela não se resolve na hora. */
function spellOption(entry, origin, raw) {
  const m = entry.mechanics ?? {};
  const mod = origin.abilityMod ?? 0;
  const base = { key: entry.key, name: entry.name, spell: true, level: entry.level, verb: `Cast ${entry.name}` };
  if (m.damage?.dice && !m.damage.later && (m.attack || m.save)) {
    const attack = {
      key: entry.key, kind: 'spell', name: entry.name, level: entry.level,
      attack: m.attack ? { bonus: origin.attackBonus ?? 0 } : null,
      damage: { dice: m.damage.dice, bonus: m.damage.addMod ? mod : 0, types: m.damage.types.slice(0, 1) },
    };
    return m.attack
      ? { ...base, kind: 'attack', attack, bonus: origin.attackBonus ?? 0 }
      : { ...base, kind: 'save', attack, save: { ability: m.save, dc: origin.saveDc ?? 10 }, half: halfOnSave(raw) };
  }
  if (m.heal?.dice) return { ...base, kind: 'heal', heal: `${m.heal.dice}${m.heal.addMod && mod ? ` + ${mod}` : ''}` };
  return null;
}

/** Os golpes e as magias com que responder ao ogro, o melhor ataque primeiro. */
export function trialOptions(character, db) {
  const plan = trialAttack(character, db);
  if (!plan) return null;
  const { catalog } = plan;
  const list = [];
  const add = (o) => {
    if (o && !list.some((x) => x.name === o.name)) list.push(o);
  };
  const strikeOf = (a) => {
    if (a.save) return { key: a.key, name: a.name, spell: true, level: 0, kind: 'save', verb: `Cast ${a.name}`, attack: a, save: { ability: a.save.ability, dc: a.save.dc ?? 10 }, half: halfOnSave(resolveSpellObj(db, a.name)) };
    return { key: a.key, name: a.name, spell: !!a.cantrip, level: 0, kind: 'attack', verb: attackVerb(a), attack: a, bonus: a.toHit?.total ?? a.attack?.bonus ?? 0 };
  };
  add(strikeOf(plan.attack));
  for (const a of catalog.attacks ?? []) if (average(a) > 0 || a.damage?.dice) add(strikeOf(a));
  for (const o of catalog.spells ?? []) {
    for (const s of o.spells ?? []) if (s.level > 0 && s.prepared) add(spellOption(s, o, resolveSpellObj(db, s.name, s.source)));
  }
  const slot = (catalog.resources ?? []).find((r) => (r.kind === 'slot' || r.kind === 'pact') && r.max > 0) ?? null;
  return { catalog, options: list, slot: slot && { level: slot.level ?? 1, max: slot.max } };
}

/** O que o golpe fez: `roll` é o d20 (o do herói no ataque, o do ogro na salvaguarda), `damage` o total rolado. */
export function strike(option, roll, damage) {
  if (option.kind === 'attack') {
    const hit = hits(roll, RIVAL.ac);
    return { hit, damage: hit ? Math.max(1, damage) : 0 };
  }
  const saved = (roll?.total ?? 0) >= option.save.dc;
  return { hit: !saved, damage: saved ? (option.half ? Math.floor(damage / 2) : 0) : Math.max(1, damage) };
}

const plain = (entries) => JSON.stringify(entries ?? []).replace(/\{@\w+ ([^|}]*)[^}]*\}/g, '$1');
const traitsOf = (raceObj) => (raceObj?.entries ?? []).filter((e) => e?.name && e.entries);

/** O traço da espécie que se prova. */
export function trialTrait(raceObj, derived) {
  if (!raceObj) return null;
  const traits = traitsOf(raceObj);
  const find = (re) => traits.find((t) => re.test(plain(t.entries)));
  const luck = find(/roll a 1 on (?:the|a) d20[^.]*reroll|reroll[^.]*roll a 1 on/i);
  if (luck) return { kind: 'reroll', name: luck.name, entries: luck.entries };
  const feet = Number(derived?.senses?.darkvision ?? raceObj.darkvision ?? 0);
  if (feet) return { kind: 'dark', name: 'Darkvision', feet, entries: find(/darkvision/i)?.entries ?? null };
  const type = derived?.damageTraits?.resist?.[0] ?? raceObj.resist?.find((r) => typeof r === 'string') ?? null;
  if (type) return { kind: 'resist', name: find(/resistance/i)?.name ?? 'Resistance', type, entries: find(/resistance/i)?.entries ?? null };
  const edge = traits.find((t) => /you have advantage on/i.test(plain(t.entries)) && !/level \d/i.test(plain(t.entries)));
  if (edge) return { kind: 'advantage', name: edge.name, entries: edge.entries };
  const first = traits.find((t) => !/^(age|size|speed|alignment|languages?|creature type|ability score)/i.test(t.name));
  return first ? { kind: 'text', name: first.name, entries: first.entries } : null;
}

/** A perícia treinada de maior bônus (a do background primeiro) e a não treinada de menor, a que o teste compara. */
export function trialSkills(character, derived, names) {
  const past = new Set(Object.values(character?.origin?.choices ?? {}).flatMap((v) => v?.picks ?? []).map((p) => String(p).toLowerCase()));
  const pb = derived?.proficiencyBonus ?? 2;
  const rows = Object.entries(derived?.skills ?? {}).map(([id, s]) => ({
    skill: id, name: names[id] ?? id, ability: s.ability, bonus: s.bonus, rank: s.proficiency ?? 0, without: s.bonus - Math.floor((s.proficiency ?? 0) * pb),
  }));
  const own = (r) => past.has(r.skill) || past.has(String(r.name).toLowerCase());
  const byName = (a, b) => a.name.localeCompare(b.name);
  return {
    trained: rows.filter((r) => r.rank >= 1).sort((a, b) => own(b) - own(a) || b.bonus - a.bonus || byName(a, b))[0] ?? null,
    untrained: rows.filter((r) => r.rank < 1).sort((a, b) => a.rank - b.rank || a.bonus - b.bonus || byName(a, b))[0] ?? null,
  };
}

export const QUESTIONS = [
  { ask: 'A locked door stands in your way. What do you do?', options: [
    { label: 'Kick it down', icon: 'featFist', gives: { tough: 2 } },
    { label: 'Pick the lock', icon: 'featHidden', gives: { sly: 2 } },
    { label: 'Whisper a spell', icon: 'sparkles', gives: { magic: 2 } },
    { label: 'Knock and talk', icon: 'featTalk', gives: { talk: 2 } },
  ] },
  { ask: 'The fight starts. Where are you?', options: [
    { label: 'In front, taking the hits', icon: 'armorClass', gives: { tough: 2, armor: 1 } },
    { label: 'In the back, taking aim', icon: 'featBow', gives: { sly: 1, magic: 1 } },
    { label: 'Next to a wounded friend', icon: 'heal', gives: { holy: 2 } },
    { label: 'Where nobody looks', icon: 'featHidden', gives: { sly: 2 } },
  ] },
  { ask: 'Where does your strength come from?', options: [
    { label: 'Training', icon: 'featAttack', gives: { armor: 1, body: 2 } },
    { label: 'Study', icon: 'stepSpells', gives: { magic: 1, book: 2 } },
    { label: 'Faith or nature', icon: 'featSun', gives: { holy: 2 } },
    { label: 'Something you should not talk about', icon: 'featDeath', gives: { magic: 1, talk: 2 } },
  ] },
];

const CASTING = { full: 3, pact: 3, artificer: 1.5, '1/2': 1.5, '1/3': 1 };

/** O que os dados de uma classe dizem dela, de 0 a 3 em cada gosto. */
function tasteOf(raw) {
  const magic = CASTING[raw.casterProgression] ?? 0;
  const armor = (raw.startingProficiencies?.armor ?? []).filter((a) => /^(light|medium|heavy)$/.test(a?.proficiency ?? a)).length;
  const main = new Set((raw.primaryAbility ?? []).flatMap((o) => Object.keys(o)));
  const mind = raw.spellcastingAbility;
  return {
    tough: ((raw.hd?.faces ?? 8) - 6) / 2,
    magic,
    armor,
    sly: main.has('dex') ? (magic || armor === 3 ? 2 : 3) : 0,
    body: magic ? 0 : armor ? 2 : 3,
    book: mind === 'int' ? 3 : 0,
    holy: mind === 'wis' ? 1 + magic / 1.5 : magic && armor === 3 ? 2.5 : 0,
    talk: main.has('cha') ? 1 + magic / 1.5 : 0,
  };
}

/** As três classes que mais combinam com as respostas (índices das opções). */
export function suggestClasses(classes, answers) {
  const want = {};
  answers.forEach((pick, i) => {
    for (const [k, v] of Object.entries(QUESTIONS[i]?.options[pick]?.gives ?? {})) want[k] = (want[k] ?? 0) + v;
  });
  const score = (raw) => Object.entries(tasteOf(raw)).reduce((sum, [k, v]) => sum + v * (want[k] ?? 0), 0);
  return [...classes].map((raw) => ({ raw, score: score(raw) })).sort((a, b) => b.score - a.score || a.raw.name.localeCompare(b.raw.name)).slice(0, 3).map((x) => x.raw);
}
