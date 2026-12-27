// =============================================================================
// itemReading: a janela de um item em números e passos
// =============================================================================
// O QUE FAZ
//   O par do spellReading para os itens: lê os campos do item (dano, CA, bônus, cargas, magias, o que cabe nele) e quem o segura, e devolve os
//   números que decidem e os passos do uso. O que só o texto sabe fica no texto.
//
// FUNÇÕES
//   itemWho({ character, derived, raw, uid }): quem segura o item: { attack, dex, strength, trained, medium, active, attuned, sheetAc }; o item que não
//     está na ficha entra só na conta (a loja, o seletor). `medium` é o teto de Destreza da armadura média.
//   itemReading(raw, opts): { tiles, levels, levelLabel, level, steps, castName }. `who` é quem segura (ou nada: só o livro), `resolve(nome, fonte)` acha
//     a magia do item e `level` é quantas cargas gastar.
//   itemCast(raw): a única magia que o item lança por cargas: { uid, max, base, dc, attack }, ou null.
//   Por dentro: codes(raw), signed(n), cap(s), tight(dice), num(v), sum(parts), joined(list), times(n), WHERE, weaponTiles, weaponSteps, armorTiles, armorSteps, extraTiles,
//     spellSteps, chargeStep, placeTiles.
//
// DECISÕES E ARMADILHAS
//   - O ataque é o do jogo (weaponAttacks): a janela, a linha de Play e a rolagem dizem o mesmo número.
//   - A CA do quadro é a DESTA peça com a Destreza de quem veste (leve inteira, média com teto, pesada nenhuma); a da ficha, com escudo e anel, vai na conta.
//   - O dano extra que o texto condiciona (Flame Tongue acesa) não entra no número: fica na regra.
//   - Uma parte sem dado não aparece: uma corda não tem número nem passo, e a janela dela é só a regra e os detalhes.
//   - A CD de uma varinha é a do texto dela ("save DC 15"), não a de quem a segura: por isso a magia dela é lida com um `who` próprio.
// -----------------------------------------------------------------------------

import { flatBonusAc } from './armorClass';
import { itemChargeMax, plainItemText } from './itemEffects';
import { attunementInfo, itemTypeInfo } from './items';
import { DAMAGE_NAME, weaponAttacks } from './playCatalog';
import { healOf, itemCostOf, typeCode } from './playInventory';
import { collectFeatIds } from './proficiency';
import { ABILITY_NAME, spellReading } from './spellReading';
import { isTrained } from './whatIf';

const DONNING = {
  light: 'It takes 1 minute to put on and 1 to take off.',
  medium: 'It takes 5 minutes to put on and 1 to take off.',
  heavy: 'It takes 10 minutes to put on and 5 to take off.',
  shield: 'Putting it on or taking it off takes the Utilize action.',
};
const WHEN = { dawn: 'At dawn', dusk: 'At dusk', midnight: 'At midnight', restLong: 'After a Long Rest', restShort: 'After a Short Rest' };
const WHERE = { ring: 'Wear it', wondrous: 'Wear or carry it', armor: 'Wear it', weapon: 'Hold it', rod: 'Hold it', wand: 'Hold it', spellcastingFocus: 'Hold it' };

const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tight = (dice) => String(dice).replace(/\s*([+-])\s*/g, '$1');
const num = (v) => Number(String(v ?? 0).replace(/[^0-9-]/g, '')) || 0;
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const joined = (list) => (list.length < 3 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const sum = (parts) => parts.filter((p) => p.formula).map((p) => `${typeof p.formula === 'number' ? signed(p.formula) : p.formula} ${p.label}`).join(', ');
const codes = (raw) => (raw.property ?? []).map((p) => String(p?.uid ?? p).split('|')[0]);

/** Quem segura o item; o que não está na ficha entra só na conta. */
export function itemWho({ character, derived, raw, uid = null }) {
  if (!character || !derived || !raw) return null;
  const info = itemTypeInfo(raw);
  const own = uid ? derived.inventory?.find((e) => e.uid === uid) ?? null : null;
  const entry = own ?? { ...info, raw, uid: 'reading', equipped: true };
  const attack = raw.dmg1 ? weaponAttacks(character, { ...derived, inventory: [entry] })[0] ?? null : null;
  const { required } = attunementInfo(raw);
  return {
    attack,
    dex: derived.modifiers?.dex ?? 0,
    strength: derived.finalScores?.str ?? null,
    trained: isTrained(derived, raw),
    medium: collectFeatIds(character).some((id) => /^medium armor master\|/i.test(id)) ? 3 : 2,
    active: !!own && (required ? !!own.attuned : !!own.equipped),
    attuned: !!own?.attuned,
    owned: !!own,
    sheetAc: own?.equipped ? derived.armorClass?.total ?? null : null,
  };
}

/** Os números de uma arma. */
function weaponTiles(raw, info, who) {
  const props = codes(raw);
  const a = who?.attack;
  const type = cap(DAMAGE_NAME[raw.dmgType] ?? raw.dmgType ?? '');
  const magic = num(raw.bonusWeapon);
  const bonus = a?.damage?.bonus ?? 0;
  const from = a ? [bonus - magic ? `${signed(bonus - magic)} from ${ABILITY_NAME[a.ability]}` : null, magic ? `${signed(magic)} from its magic` : null].filter(Boolean).join(', ') : '';
  const die = (d) => `${tight(d)}${bonus ? signed(bonus) : ''}`;
  const out = [];
  if (a) out.push({ key: 'attack', value: signed(a.toHit.total), label: 'to hit', how: `${signed(a.toHit.total)} = ${sum(a.toHit.parts) || 'nothing to add'}.${who.trained ? '' : ' You are not trained with it, so your proficiency does not count.'}`, tone: who.trained ? null : 'bad' });
  else if (magic) out.push({ key: 'attack', value: signed(magic), label: 'to hit and damage', how: 'From its magic, on top of the ability modifier and the proficiency of who holds it.' });
  if (raw.dmg1) out.push({ key: 'damage', value: die(raw.dmg1), label: type || 'damage', tint: raw.dmgType, how: `${raw.dmg1} from the weapon${from ? `, ${from}` : a ? '' : ', plus the ability modifier of who holds it'}.` });
  if (raw.dmg2 && props.includes('V')) out.push({ key: 'versatile', value: die(raw.dmg2), label: 'with two hands', tint: raw.dmgType, how: `Versatile: with both hands on it, the die is ${raw.dmg2}.` });
  const [near, far] = String(raw.range ?? '').split('/');
  if (raw.range) out.push({ key: 'range', value: `${raw.range} ft`, label: info.kind === 'ranged' ? 'range' : 'thrown', how: far ? `Up to ${near} feet. From there to ${far} feet, with Disadvantage.` : `Up to ${near} feet.` });
  else if (props.includes('R')) out.push({ key: 'range', value: '10 ft', label: 'reach', how: 'Its reach is 5 feet longer than usual.' });
  return out;
}

/** Os passos de uma arma. */
function weaponSteps(raw, info, who, tiles) {
  const props = codes(raw);
  const near = String(raw.range ?? '').split('/')[0];
  const reach = props.includes('R') ? 10 : 5;
  const where = info.kind === 'ranged' ? `within ${near || 'its range'} feet` : `within ${reach} feet${props.includes('T') && near ? `, or throw it up to ${near} feet` : ''}`;
  const hit = tiles.find((t) => t.key === 'attack')?.value;
  const damage = tiles.find((t) => t.key === 'damage');
  const mastery = String(raw.mastery?.[0] ?? '').split('|')[0];
  const ammo = String(raw.ammoType ?? '').split('|')[0];
  const out = [{ cost: 'action', text: `${props.includes('2H') ? 'With both hands, take' : 'Take'} the Attack action against a target ${where}${who?.attack ? `: 1d20 ${hit.replace(/^([+-])/, '$1 ')}` : ''}.` }];
  if (damage) out.push({ cost: null, text: `On a hit: ${damage.value} ${damage.label} damage.${mastery ? (who?.attack?.mastery ? ` Your mastery, ${mastery}, also applies.` : who ? ` Its mastery, ${mastery}, is not one you know.` : '') : ''}` });
  if (props.includes('A') || props.includes('AF')) out.push({ cost: null, text: `Each attack spends one ${ammo ? ammo.split(' ').map(cap).join(' ') : 'piece of ammunition'}.` });
  if (props.includes('L')) out.push({ cost: 'bonus', text: 'With another Light weapon, one more attack in the same turn, without the ability modifier in its damage.' });
  return out;
}

/** Os números de uma armadura ou de um escudo. */
function armorTiles(raw, info, who) {
  const slot = info.armorSlot;
  const base = (raw.ac ?? 0) + flatBonusAc(raw);
  const magic = flatBonusAc(raw) ? ` with its ${signed(flatBonusAc(raw))}` : '';
  const sheet = who?.sheetAc ? ` With everything you wear, the sheet shows ${who.sheetAc}.` : '';
  const out = [];
  if (slot === 'shield') out.push({ key: 'ac', value: signed(base), label: 'Armor Class', how: `While you hold it in one hand.${sheet}` });
  else if (raw.ac != null) {
    const top = slot === 'heavy' ? 0 : slot === 'medium' ? who?.medium ?? 2 : null;
    const dex = !who || top === 0 ? 0 : top == null ? who.dex : Math.min(who.dex, top);
    const rule = slot === 'heavy' ? 'Heavy armor: Dexterity does not count.' : slot === 'medium' ? `Medium armor: Dexterity adds at most ${top}.` : 'Light armor: all of your Dexterity counts.';
    out.push({ key: 'ac', value: String(base + dex), label: who || top === 0 ? 'Armor Class' : top ? `plus Dexterity, up to ${top}` : 'plus Dexterity', how: `${base} from the armor${magic}${dex ? `, ${signed(dex)} from Dexterity` : ''}. ${rule}${sheet}` });
  }
  const need = num(raw.strength);
  if (need) {
    const short = who?.strength != null && who.strength < need;
    out.push({ key: 'strength', value: String(need), label: 'Strength needed', tone: who?.strength == null ? null : short ? 'bad' : 'ok', how: who?.strength == null ? 'With less, the Speed drops by 10 feet.' : short ? `You have ${who.strength}: your Speed drops by 10 feet.` : `You have ${who.strength}, so your Speed stays the same.` });
  }
  if (raw.stealth) out.push({ key: 'stealth', value: 'Stealth', label: 'Disadvantage', tone: 'bad', how: 'Dexterity (Stealth) checks roll two dice and keep the lower one.' });
  if (who && !who.trained) out.push({ key: 'training', value: 'Untrained', label: 'no spells in it', tone: 'bad', how: slot === 'shield' ? 'Without the training, the shield gives you no Armor Class.' : 'Without the training you have Disadvantage on Strength and Dexterity rolls, and you cannot cast spells.' });
  return out;
}

/** Os bônus que o item dá a quem o usa. */
function extraTiles(raw, info, who) {
  const counted = who?.active ? 'Already in the numbers on your sheet.' : attunementInfo(raw).required ? 'It counts while you are attuned to it.' : 'It counts while you use it.';
  const tone = who?.active ? 'ok' : null;
  const out = [];
  const add = (key, value, label, how = counted) => out.push({ key, value, label, how, tone: how === counted ? tone : null });
  if (info.group !== 'armor' && flatBonusAc(raw)) add('bonusAc', signed(flatBonusAc(raw)), 'Armor Class');
  if (raw.bonusSavingThrow) add('saves', signed(num(raw.bonusSavingThrow)), 'every saving throw');
  if (info.group !== 'weapon' && raw.bonusWeapon) add('bonusWeapon', signed(num(raw.bonusWeapon)), 'to hit and damage');
  if (raw.bonusSpellAttack) add('spellAttack', signed(num(raw.bonusSpellAttack)), 'spell attacks');
  if (raw.bonusSpellSaveDc) add('spellDc', signed(num(raw.bonusSpellSaveDc)), 'spell save DC');
  if (raw.bonusSpellDamage) add('spellDamage', signed(num(raw.bonusSpellDamage)), 'spell damage');
  for (const [k, n] of Object.entries(raw.ability?.static ?? {})) add(`ability-${k}`, String(n), ABILITY_NAME[k] ?? k, `Your ${ABILITY_NAME[k] ?? k} becomes ${n}, unless it is already higher.`);
  if (raw.resist?.length) add('resist', raw.resist.length > 2 || raw.resist.some((x) => typeof x !== 'string') ? 'Resistance' : raw.resist.map(cap).join(', '), raw.resist.length > 2 ? 'to several damage types' : 'Resistance', 'You take half of that damage.');
  return out;
}

/** O que cabe nele, a luz, o veículo e a montaria. */
function placeTiles(raw) {
  const out = [];
  const holds = raw.containerCapacity;
  if (holds?.weight) out.push({ key: 'holds', value: `${holds.weight.reduce((a, n) => a + n, 0)} lb`, label: holds.weight.length > 1 ? `in ${holds.weight.length} compartments` : 'it holds', how: holds.weightless ? 'What is inside does not weigh on you.' : 'What is inside counts in your load.' });
  else if (holds?.volume) out.push({ key: 'holds', value: `${holds.volume[0]} cubic ft`, label: 'it holds', how: 'How much fits in it.' });
  else if (holds?.item?.[0]) {
    const [uid, n] = Object.entries(holds.item[0])[0];
    out.push({ key: 'holds', value: String(n), label: `${uid.split('|')[0].split(' ').map(cap).join(' ')}s`, how: 'How many fit in it.' });
  }
  const light = raw.light?.[0];
  if (light?.bright) out.push({ key: 'light', value: `${light.bright} ft`, label: 'Bright Light', how: light.dim > light.bright ? `Dim Light reaches ${light.dim} feet in all.` : 'It has no Dim Light beyond that.' });
  if (raw.vehSpeed) out.push({ key: 'speed', value: `${raw.vehSpeed} mph`, label: 'speed', how: 'How fast it travels.' });
  if (raw.vehAc) out.push({ key: 'vehAc', value: String(raw.vehAc), label: 'its Armor Class', how: 'What an attack needs to hit it.' });
  if (raw.vehHp) out.push({ key: 'vehHp', value: String(raw.vehHp), label: 'its Hit Points', how: raw.vehDmgThresh ? `Damage below ${raw.vehDmgThresh} in one hit does nothing to it.` : 'How much damage it takes.' });
  if (raw.speed) out.push({ key: 'mount', value: `${raw.speed} ft`, label: 'its Speed', how: 'How far it moves in a turn.' });
  if (raw.carryingCapacity) out.push({ key: 'carries', value: `${raw.carryingCapacity} lb`, label: 'it carries', how: 'How much weight it bears.' });
  return out;
}

/** A única magia que o item lança por cargas, com o que o texto dele diz. */
export function itemCast(raw) {
  const by = raw?.attachedSpells?.charges;
  if (!by || Object.keys(raw.attachedSpells).length > 1) return null;
  const list = Object.entries(by).flatMap(([n, l]) => l.map((uid) => ({ n: Number(n) || 0, uid })));
  if (list.length !== 1 || !list[0].n) return null;
  const text = plainItemText(raw);
  const tagged = JSON.stringify(raw.entries ?? []);
  const grows = /for each additional charge/i.test(text);
  const max = Number(text.match(/no more than (\d+) charges/i)?.[1]) || itemChargeMax(raw);
  return {
    uid: list[0].uid,
    base: list[0].n,
    max: grows ? max : list[0].n,
    dc: Number(tagged.match(/[{]@dc (\d+)/)?.[1]) || null,
    attack: Number(tagged.match(/[{]@hit [+]?(\d+)/)?.[1]) || null,
  };
}

/** As magias do item, cada uma com o que gasta. */
function spellSteps(raw, resolve) {
  const a = raw.attachedSpells;
  if (!a) return [];
  const nameOf = (uid) => {
    const [name, source] = String(uid).split('|');
    const [plain, level] = name.split('#');
    const hit = resolve?.(plain, source);
    return `${hit?.name ?? plain.split(' ').map(cap).join(' ')}${level ? ` at level ${level}` : ''}`;
  };
  const names = (list) => joined(list.map(nameOf));
  if (Array.isArray(a)) return [`It casts ${names(a)}, as the rule says.`];
  const out = [];
  if (a.will) out.push(`As often as you like: ${names(a.will)}.`);
  for (const [n, list] of Object.entries(a.charges ?? {})) out.push(`${Number(n) ? `Spend ${n} charge${n === '1' ? '' : 's'}` : 'With no charge'}: ${names(list)}.`);
  for (const [n, list] of Object.entries(a.daily ?? {})) out.push(`${cap(times(parseInt(n, 10)))} a day${n.endsWith('e') && list.length > 1 ? ' each' : ''}: ${names(list)}.`);
  for (const [n, list] of Object.entries(a.rest ?? {})) out.push(`${cap(times(parseInt(n, 10)))} between rests${n.endsWith('e') && list.length > 1 ? ', each' : ''}: ${names(list)}.`);
  for (const [n, list] of Object.entries(a.limited ?? {})) out.push(`${cap(times(parseInt(n, 10)))} in all: ${names(list)}.`);
  if (a.ritual) out.push(`As a Ritual: ${names(a.ritual)}.`);
  if (a.other) out.push(`When the rule says: ${names(a.other)}.`);
  return out;
}

/** Quando as cargas voltam, ou null. */
function chargeStep(raw) {
  const when = WHEN[raw.recharge];
  if (!when || !itemChargeMax(raw)) return null;
  const back = String(raw.rechargeAmount ?? '').replace(/[{]@dice ([^}|]+)[^}]*[}]/g, '$1');
  return `${when} it regains ${!back || Number(back) >= itemChargeMax(raw) ? 'all its charges' : `${back} charge${back === '1' ? '' : 's'}`}.`;
}

/** Os passos de uma armadura. */
function armorSteps(info, who) {
  const slot = info.armorSlot;
  return [
    { cost: null, text: `${slot === 'shield' ? 'Hold it in one hand' : 'Wear it'}${who ? ': the sheet counts the Armor Class while it is equipped' : ''}.` },
    ...(DONNING[slot] ? [{ cost: null, text: DONNING[slot] }] : []),
  ];
}

/** A janela do item. */
export function itemReading(raw, { who = null, resolve = null, level = null } = {}) {
  const info = itemTypeInfo(raw);
  const attune = attunementInfo(raw);
  const weapon = info.group === 'weapon' && !!raw.dmg1;
  const armor = info.group === 'armor';
  const tiles = weapon ? weaponTiles(raw, info, who) : armor ? armorTiles(raw, info, who) : [];
  const steps = [];
  if (attune.required && !who?.attuned) steps.push({ cost: null, text: `Attune to it${attune.prereqText ? ` (${attune.prereqText})` : ''} during a Short Rest.` });
  if (weapon) steps.push(...weaponSteps(raw, info, who, tiles));
  if (armor) steps.push(...armorSteps(info, who));

  const heal = healOf(raw);
  if (heal) {
    tiles.push({ key: 'heal', value: tight(heal), label: 'Hit Points back', tint: 'heal', how: 'The potion rolls it. Nothing of yours is added.' });
    tiles.push({ key: 'range', value: '5 ft', label: 'you or a creature', how: 'You drink it, or give it to a creature within 5 feet.' });
  }
  if (typeCode(raw) === 'P') {
    steps.push({ cost: itemCostOf(raw), text: 'Drink it, or give it to a creature within 5 feet.' });
    steps.push({ cost: null, text: heal ? `Whoever drinks regains ${heal} Hit Points. The potion is used up.` : 'The rule says what it does. The potion is used up.' });
  } else if (typeCode(raw) === 'SC') {
    steps.push(raw.spellScrollLevel != null
      ? { cost: null, text: 'Read it in the casting time of its spell. The scroll is used up.' }
      : { cost: 'action', text: 'Read it. The scroll is used up.' });
  }

  const cast = weapon || armor ? null : itemCast(raw);
  const [castUid, castSource] = String(cast?.uid ?? '').split('|');
  const [castPlain, castAt] = castUid.split('#');
  const spell = cast ? resolve?.(castPlain, castSource) : null;
  let levels = null;
  let castName = null;
  const spend = cast ? Math.min(cast.max, Math.max(cast.base, level ?? cast.base)) : null;
  if (spell) {
    const at = Math.max(spell.level, Number(castAt) || 0) + (spend - cast.base);
    const numbers = [cast.dc ? { key: 'dc', value: cast.dc, parts: [] } : null, cast.attack ? { key: 'atk', value: cast.attack, parts: [] } : null].filter(Boolean);
    const inner = spellReading(spell, { who: { whose: "the item's", numbers, mod: null, level: 1 }, level: at, slot: false });
    tiles.push(...inner.tiles.filter((t) => t.key !== 'ritual').map((t) => (t.key === 'save' && cast.dc ? { ...t, how: 'The item has its own DC. Yours does not count here.' } : t)).slice(0, Math.max(0, 4 - tiles.length)));
    castName = `${spell.name}${spell.level ? ` at level ${at}` : ''}`;
    if (cast.max > cast.base) levels = Array.from({ length: cast.max - cast.base + 1 }, (_, i) => ({ value: cast.base + i, far: false }));
    steps.push({ cost: inner.cost, text: `Spend ${levels ? `${cast.base} to ${cast.max} charges` : `${cast.base} charge${cast.base === 1 ? '' : 's'}`} to cast ${spell.name}.` });
    steps.push(...inner.steps.map((s) => ({ ...s, cost: null })));
  } else steps.push(...spellSteps(raw, resolve).map((text) => ({ cost: null, text })));

  tiles.push(...extraTiles(raw, info, who), ...placeTiles(raw));
  const charges = itemChargeMax(raw);
  const back = chargeStep(raw);
  if (charges && !spell) tiles.push({ key: 'charges', value: String(charges), label: charges === 1 ? 'charge' : 'charges', how: back ?? 'What it does with them is in the rule.' });
  if (back) steps.push({ cost: null, text: back });
  if (steps.length === (attune.required && !who?.attuned ? 1 : 0) && tiles.some((t) => t.how?.startsWith('It counts') || t.tone === 'ok')) steps.push({ cost: null, text: `${WHERE[info.group] ?? 'Use it'}${who ? ': the sheet counts its bonus' : ''}.` });
  return { tiles: tiles.slice(0, 4), levels, levelLabel: 'Charges to spend', level: spend, castName, cost: steps.find((s) => s.cost)?.cost ?? null, steps };
}
