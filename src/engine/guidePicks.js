// =============================================================================
// guidePicks: o que costuma cair bem em cada classe, e por quê
// =============================================================================
// O QUE FAZ
//   O guia mostra poucas opções por tela, as que mais combinam com a classe, e o resto atrás de "All ...". Aqui moram essas listas, na
//   ordem, e a frase curta de cada opção conhecida. Servem às fichas do guia, ao "?" ("A good pick for a Fighter") e aos personagens
//   prontos (src/heroes).
//
// FUNÇÕES
//   articleOf(name): "a Fighter", "an Artificer". capital(text): a primeira letra maiúscula.
//   lineOfPick(name): a frase de uma opção, ou null.
//   suggestedNames(kind, classId): os nomes de um tipo, o melhor primeiro.
//   rankPicks(kind, raws, opts): as opções de um tipo, as sugeridas antes, depois as do SRD, depois as outras. Com `owned` (os nomes do
//     inventário), as armas que a pessoa carrega vêm primeiro; nas magias, o círculo mais alto antes.
//   backgroundFit(abilities, classId): quanto um background serve à classe, de 0 a 7.
//   rankBackgrounds(list, classId, abilitiesOf): os que servem, o melhor primeiro.
//   whySpecies(name): por que uma espécie é uma boa escolha.
//
// DECISÕES E ARMADILHAS
//   - Só nomes do SRD 5.2, e o guidePicks.test.js confere cada um no pacote embutido. As frases são nossas, não do livro.
//   - Uma classe de fora da tabela não tem sugestão própria: a ordem é a do SRD, e nada quebra.
//   - O background se mede pelos atributos recomendados da classe (engine/abilityMethods.js): 4, 2 e 1 para os três mais altos. Os de
//     `background` vêm antes por gosto: o Acolyte é o clérigo de sempre, mesmo com a conta dizendo Sage.
// -----------------------------------------------------------------------------

import { RECOMMENDED_SCORES } from './abilityMethods';

const LANGUAGES = ['Elvish', 'Dwarvish', 'Goblin', 'Orc', 'Giant', 'Draconic', 'Halfling', 'Gnomish'];
const FEATS = ['Ability Score Improvement', 'Grappler'];

export const CLASS_PICKS = {
  barbarian: {
    species: ['Orc', 'Goliath', 'Dwarf', 'Human'], background: ['Soldier'], skill: ['prc', 'ath', 'sur', 'itm'], feat: ['Savage Attacker', 'Alert', 'Skilled'],
    weapon: ['Greataxe', 'Handaxe', 'Greatsword', 'Maul', 'Battleaxe'], subclass: 'Berserker',
  },
  bard: {
    species: ['Tiefling', 'Halfling', 'Human', 'Elf'], background: ['Acolyte'], skill: ['per', 'prf', 'dec', 'prc', 'ste', 'ins'], feat: ['Magic Initiate', 'Alert', 'Skilled'],
    tool: ['Lute', 'Flute', 'Drum'], subclass: 'Lore',
    spell: ['Vicious Mockery', 'Minor Illusion', 'Mage Hand', 'Light', 'Healing Word', 'Dissonant Whispers', 'Faerie Fire', 'Thunderwave', 'Sleep', 'Charm Person', 'Shatter', 'Suggestion', 'Invisibility', 'Hold Person', 'Hypnotic Pattern', 'Mass Healing Word', 'Dispel Magic', 'Greater Invisibility', 'Dimension Door', 'Polymorph', 'Mass Cure Wounds', 'Hold Monster'],
  },
  cleric: {
    species: ['Dwarf', 'Human', 'Goliath'], background: ['Acolyte'], skill: ['ins', 'med', 'rel', 'per'], feat: ['Magic Initiate', 'Alert', 'Skilled'], subclass: 'Life',
    option: ['Protector', 'Thaumaturge', 'Divine Strike', 'Potent Spellcasting'],
    spell: ['Sacred Flame', 'Guidance', 'Thaumaturgy', 'Light', 'Healing Word', 'Bless', 'Guiding Bolt', 'Shield of Faith', 'Cure Wounds', 'Command', 'Spiritual Weapon', 'Hold Person', 'Lesser Restoration', 'Aid', 'Spirit Guardians', 'Revivify', 'Dispel Magic', 'Mass Healing Word', 'Banishment', 'Guardian of Faith', 'Flame Strike', 'Mass Cure Wounds', 'Heal'],
  },
  druid: {
    species: ['Elf', 'Gnome', 'Human'], background: ['Sage'], skill: ['prc', 'nat', 'ani', 'sur'], feat: ['Magic Initiate', 'Alert', 'Skilled'], subclass: 'Land',
    option: ['Warden', 'Magician', 'Potent Spellcasting', 'Primal Strike'],
    spell: ['Produce Flame', 'Guidance', 'Druidcraft', 'Shillelagh', 'Healing Word', 'Entangle', 'Faerie Fire', 'Thunderwave', 'Goodberry', 'Cure Wounds', 'Moonbeam', 'Flaming Sphere', 'Pass without Trace', 'Barkskin', 'Call Lightning', 'Conjure Animals', 'Dispel Magic', 'Polymorph', 'Ice Storm', 'Wall of Fire', 'Mass Cure Wounds', 'Conjure Elemental', 'Heal'],
  },
  fighter: {
    species: ['Human', 'Orc', 'Dragonborn', 'Goliath'], background: ['Soldier'], skill: ['prc', 'ath', 'itm', 'sur'], feat: ['Alert', 'Savage Attacker', 'Skilled'],
    style: ['Defense', 'Great Weapon Fighting', 'Archery', 'Two-Weapon Fighting'], weapon: ['Greatsword', 'Flail', 'Javelin', 'Longsword', 'Longbow'], subclass: 'Champion',
  },
  monk: {
    species: ['Goliath', 'Human', 'Elf', 'Halfling'], background: ['Criminal'], skill: ['acr', 'ste', 'ins', 'ath'], feat: ['Alert', 'Skilled', 'Magic Initiate'],
    tool: ["Calligrapher's Supplies", "Cook's Utensils", 'Flute', "Woodcarver's Tools", 'Drum'], subclass: 'Open Hand',
  },
  paladin: {
    species: ['Dwarf', 'Dragonborn', 'Human'], background: ['Soldier', 'Acolyte'], skill: ['per', 'ath', 'ins', 'rel'], feat: ['Alert', 'Savage Attacker', 'Magic Initiate'],
    style: ['Defense', 'Great Weapon Fighting'], weapon: ['Longsword', 'Javelin', 'Warhammer', 'Greatsword'], subclass: 'Devotion',
    spell: ['Bless', 'Shield of Faith', 'Cure Wounds', 'Divine Favor', 'Command', 'Aid', 'Find Steed', 'Lesser Restoration', 'Revivify', 'Dispel Magic'],
  },
  ranger: {
    species: ['Elf', 'Halfling', 'Human'], background: ['Criminal'], skill: ['prc', 'ste', 'sur', 'nat'], feat: ['Alert', 'Skilled', 'Magic Initiate'],
    style: ['Archery', 'Defense', 'Two-Weapon Fighting'], weapon: ['Longbow', 'Shortsword', 'Scimitar', 'Rapier'], subclass: 'Hunter',
    option: ['Colossus Slayer', 'Horde Breaker', 'Multiattack Defense', 'Escape the Horde'],
    spell: ['Cure Wounds', 'Goodberry', 'Ensnaring Strike', 'Longstrider', 'Fog Cloud', 'Pass without Trace', 'Spike Growth', 'Aid', 'Conjure Animals', 'Water Breathing'],
  },
  rogue: {
    species: ['Halfling', 'Elf', 'Human', 'Gnome'], background: ['Criminal'], skill: ['ste', 'prc', 'slt', 'acr', 'inv', 'dec', 'per'], feat: ['Alert', 'Skilled', 'Magic Initiate'],
    weapon: ['Shortsword', 'Shortbow', 'Dagger', 'Rapier'], subclass: 'Thief',
  },
  sorcerer: {
    species: ['Dragonborn', 'Tiefling', 'Human'], background: ['Acolyte'], skill: ['per', 'arc', 'ins', 'dec'], feat: ['Magic Initiate', 'Alert', 'Skilled'], subclass: 'Draconic',
    metamagic: ['Quickened Spell', 'Twinned Spell', 'Empowered Spell', 'Heightened Spell', 'Careful Spell', 'Subtle Spell'],
    spell: ['Fire Bolt', 'Sorcerous Burst', 'Mage Hand', 'Minor Illusion', 'Light', 'Prestidigitation', 'Shield', 'Magic Missile', 'Burning Hands', 'Mage Armor', 'Sleep', 'Chromatic Orb', 'Scorching Ray', 'Misty Step', 'Mirror Image', 'Fireball', 'Counterspell', 'Haste', 'Fly', 'Greater Invisibility', 'Wall of Fire', 'Polymorph', 'Cone of Cold', 'Hold Monster', 'Telekinesis', 'Disintegrate', 'Chain Lightning'],
  },
  warlock: {
    species: ['Tiefling', 'Human', 'Elf'], background: ['Acolyte'], skill: ['arc', 'dec', 'itm', 'inv'], feat: ['Magic Initiate', 'Alert', 'Skilled'], subclass: 'Fiend',
    invocation: ['Pact of the Tome', 'Agonizing Blast', 'Pact of the Chain', 'Armor of Shadows', 'Pact of the Blade', "Devil's Sight", 'Repelling Blast', 'Eldritch Mind', 'Fiendish Vigor', 'Mask of Many Faces'],
    spell: ['Eldritch Blast', 'Minor Illusion', 'Mage Hand', 'Prestidigitation', 'Hex', 'Hellish Rebuke', 'Charm Person', 'Protection from Evil and Good', 'Misty Step', 'Invisibility', 'Hold Person', 'Suggestion', 'Hypnotic Pattern', 'Counterspell', 'Fly', 'Dimension Door', 'Banishment', 'Hold Monster', 'Scrying', 'Circle of Death', 'Eyebite'],
  },
  wizard: {
    species: ['Gnome', 'Elf', 'Human'], background: ['Sage'], skill: ['inv', 'arc', 'his', 'ins'], feat: ['Magic Initiate', 'Alert', 'Skilled'], subclass: 'Evoker',
    spell: ['Fire Bolt', 'Mage Hand', 'Light', 'Minor Illusion', 'Ray of Frost', 'Prestidigitation', 'Shield', 'Magic Missile', 'Mage Armor', 'Sleep', 'Detect Magic', 'Find Familiar', 'Burning Hands', 'Thunderwave', 'Misty Step', 'Scorching Ray', 'Web', 'Mirror Image', 'Fireball', 'Counterspell', 'Fly', 'Haste', 'Greater Invisibility', 'Wall of Fire', 'Polymorph', 'Ice Storm', 'Wall of Force', 'Cone of Cold', 'Telekinesis', 'Disintegrate', 'Chain Lightning'],
  },
  artificer: {
    species: ['Gnome', 'Dwarf', 'Human'], background: ['Sage'], skill: ['inv', 'arc', 'prc', 'slt'], feat: ['Magic Initiate', 'Alert', 'Skilled'],
    tool: ["Smith's Tools", "Tinker's Tools", "Alchemist's Supplies", "Leatherworker's Tools"],
    spell: ['Fire Bolt', 'Mending', 'Mage Hand', 'Light', 'Cure Wounds', 'Faerie Fire', 'Grease', 'Detect Magic', 'Longstrider', 'Aid', 'Heat Metal', 'Invisibility', 'Haste', 'Fly', 'Revivify'],
  },
};

const TOOLS = ["Thieves' Tools", 'Herbalism Kit', "Cook's Utensils", "Smith's Tools", 'Lute'];

const LINES = {
  acr: 'Tumble, balance, slip out of a grip.', ani: 'Calm a horse, read a wolf.', arc: 'Know spells, runes and strange planes.', ath: 'Climb, swim, wrestle.',
  dec: 'Tell a lie that holds.', his: 'Recall old wars, crowns and ruins.', ins: 'Tell when someone lies to you.', itm: 'Scare an answer out of them.',
  inv: 'Find the clue and what it means.', med: 'Keep the dying alive, name the illness.', nat: 'Know beasts, plants and weather.', prc: 'Spot the ambush before it starts.',
  prf: 'Hold a crowd with a song or a story.', per: 'Get a yes.', rel: 'Know gods, rites and holy signs.', slt: 'Pick a pocket, palm a coin.',
  ste: 'Not be where they look.', sur: 'Follow tracks, find the way, find food.',
  Alert: 'Act sooner in every fight.', 'Savage Attacker': 'Roll weapon damage twice once a turn, keep the best.', Skilled: 'Three more things you know how to do.',
  'Magic Initiate': 'Two cantrips and one spell, whatever your class.', 'Ability Score Improvement': 'Raise one score by 2, or two scores by 1.', Grappler: 'Punch and grab in one move, and hold on.',
  Defense: '+1 Armor Class while you wear armor.', 'Great Weapon Fighting': 'With two-handed weapons, damage dice of 1 or 2 count as 3.', Archery: '+2 to hit with bows and crossbows.', 'Two-Weapon Fighting': 'Full damage with the second blade.',
  Protector: 'Heavy armor and martial weapons. Stand in front.', Thaumaturge: 'One more cantrip, and a sharper mind for lore.', Warden: 'Medium armor and martial weapons. Stand in front.', Magician: 'One more cantrip, and a sharper mind for lore.',
  'Divine Strike': 'Once a turn, your weapon hits harder.', 'Potent Spellcasting': 'Your cantrips hit harder.', 'Primal Strike': 'Once a turn, your weapon or claws hit harder.',
  'Colossus Slayer': 'Hurt more what is already hurt.', 'Horde Breaker': 'One more attack when they stand close together.',
  'Pact of the Tome': 'A book with three more cantrips and two rituals.', 'Pact of the Chain': 'A small, clever creature at your side.', 'Pact of the Blade': 'A magic weapon you call to your hand.',
  'Armor of Shadows': 'Magic armor on yourself, as often as you like.', 'Eldritch Mind': 'Hard to distract while you hold a spell.', 'Agonizing Blast': 'Your cantrip hits harder.', 'Repelling Blast': 'Your cantrip pushes them back.',
  "Devil's Sight": 'See in the dark, even magical dark.', 'Fiendish Vigor': 'Extra hit points before the fight.', 'Mask of Many Faces': 'Look like someone else, as often as you like.',
  'Quickened Spell': 'Cast a spell as a Bonus Action.', 'Twinned Spell': 'Reach a second target with some spells.', 'Empowered Spell': 'Reroll damage dice you do not like.', 'Heightened Spell': 'Make a spell harder to resist.', 'Careful Spell': 'Spare your friends from your blast.', 'Subtle Spell': 'Cast without a word or a gesture.',
  'Fire Bolt': 'Throw fire from far away.', 'Ray of Frost': 'Cold that hurts and slows.', 'Mage Hand': 'A ghostly hand that lifts, opens and pulls.', Light: 'Make an object shine like a torch.', 'Minor Illusion': 'A sound, or an image that stays still.', Prestidigitation: 'Small tricks: clean, warm, mark, spark.',
  'Vicious Mockery': 'An insult that hurts, and spoils their next attack.', 'Sacred Flame': 'Holy fire that ignores cover.', Guidance: 'Help a friend do something they know.', Thaumaturgy: 'A booming voice, a trembling floor, an open door.', 'Produce Flame': 'Fire in your hand, to see by or to throw.', Druidcraft: 'Small signs of nature: a bloom, a breeze.', Shillelagh: 'Your staff hits with your magic, not your muscle.',
  'Eldritch Blast': 'The beam a Warlock is known for.', 'Sorcerous Burst': 'Raw magic of the kind you choose. Lucky rolls grow.', Mending: 'Fix a single break or tear.',
  Shield: 'A last-second wall: +5 Armor Class until your next turn.', 'Magic Missile': 'Three darts that never miss.', 'Mage Armor': 'Better protection for those without armor.', Sleep: 'Put a group to sleep.', 'Detect Magic': 'See the magic around you.', 'Find Familiar': 'A small animal that scouts for you.', 'Burning Hands': 'A fan of fire, up close.', Thunderwave: 'A blast that pushes everyone away.', 'Chromatic Orb': 'A burst of the element you choose.',
  'Healing Word': 'Heal a friend from afar, and still attack.', 'Cure Wounds': 'Heal with a touch.', Bless: 'Three friends hit and resist better.', 'Guiding Bolt': 'Hurts a lot, and helps the next attack hit.', 'Shield of Faith': '+2 Armor Class for one of you.', Command: 'One word they must obey.',
  'Dissonant Whispers': 'A tune that hurts and makes them run.', 'Faerie Fire': 'Outline them in light, and everyone hits more.', 'Charm Person': 'Someone sees you as a friend for an hour.',
  Entangle: 'Vines that hold a group in place.', Goodberry: 'Ten berries that heal a little and feed for a day.', 'Ensnaring Strike': 'Your hit grows vines that hold them.', Longstrider: 'Someone walks faster for an hour.', 'Fog Cloud': 'Fog that hides everyone.', 'Divine Favor': 'Your weapon burns with a little extra damage.',
  Hex: 'A curse: you hurt them more, and they get worse at one thing.', 'Hellish Rebuke': 'Whoever hurts you burns.', 'Protection from Evil and Good': 'Guard someone from fiends, undead and the like.', Grease: 'A slick floor that drops them.',
  'Dice Set': 'Bones and luck. You also spot loaded dice.', 'Playing Cards': 'A game in every tavern, and an eye for cheats.', 'Dragonchess Set': 'A slow game that starts long talks.', 'Three-Dragon Ante Set': 'Bluff, bet, and read faces.',
  Lute: 'The one everybody asks you to play.', Flute: 'Small, light, easy to carry.', Drum: 'Loud enough for a march.', "Thieves' Tools": 'Open locks, take traps apart.', 'Herbalism Kit': 'Find plants, make healing potions.', "Cook's Utensils": 'A good meal, and a nose for poison.', "Smith's Tools": 'Mend and forge metal.',
  'Drow Lineage': 'See twice as far in the dark, with a little dark magic.', 'High Elf Lineage': 'A small spell you can trade for another each day.', 'Wood Elf Lineage': 'Faster on your feet, at home in the wild.',
  'Forest Gnome Lineage': 'Whisper to small animals, and make small illusions.', 'Rock Gnome Lineage': 'Mend things, and build tiny clockwork toys.',
  'Cloud Giant Ancestry': 'Blink to another spot, up to 30 feet away.', 'Fire Giant Ancestry': 'Your hits can burn.', 'Frost Giant Ancestry': 'Your hits can freeze, and slow them down.', 'Hill Giant Ancestry': 'Knock over whoever you hit.', 'Stone Giant Ancestry': 'Shrug off part of a blow.', 'Storm Giant Ancestry': 'Answer a hit with thunder.',
  'Abyssal Legacy': 'Poison hurts you less, and you can spray it.', 'Chthonic Legacy': 'Death magic hurts you less, and you can use it.', 'Infernal Legacy': 'Fire hurts you less, and you can throw it.',
  Berserker: 'Rage wilder, and hit harder.', Lore: 'More skills, and words that spoil an enemy roll.', Life: 'Your healing heals more.', Land: 'More spells, from the land you call home.', Champion: 'Land critical hits more often. Simple and strong.', 'Open Hand': 'Push, trip and stun with your blows.',
  Devotion: 'A weapon that shines, and hits more often.', Hunter: 'Learn what your prey fears.', Thief: 'Climb fast, and use things in the blink of an eye.', Draconic: 'Dragon scales, and more hit points.', Fiend: 'Every foe that falls gives you strength.', Evoker: 'Bigger blasts that spare your friends.',
  "Calligrapher's Supplies": 'Fine letters, and an eye for forged ones.', "Woodcarver's Tools": 'Carve arrows, staves and small gifts.',
};

const SPECIES_WHY = {
  Human: 'One more skill and one more talent. Good at anything.', Orc: 'Orcs rush in, and get back up once when they should fall.', Goliath: 'Big, fast, and with a gift from the giants.',
  Dwarf: 'More hit points, and poison hardly bothers them.', Elf: 'Sharp senses and a little magic of their own.', Halfling: 'When a d20 shows 1, they roll it again.',
  Dragonborn: 'A breath that burns a whole group.', Gnome: 'A stubborn mind that shrugs off many spells.', Tiefling: 'Magic in the blood: a cantrip now, more spells later.',
};

/** A primeira letra maiúscula. */
export const capital = (text) => String(text ?? '').replace(/^./, (c) => c.toUpperCase());

/** O nome com o artigo. */
export const articleOf = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${capital(name)}`;

/** A frase de uma opção conhecida, ou null. */
export const lineOfPick = (name) => LINES[name] ?? null;

/** Por que uma espécie é uma boa escolha. */
export const whySpecies = (name) => SPECIES_WHY[name] ?? null;

/** Os nomes sugeridos de um tipo, o melhor primeiro. */
export function suggestedNames(kind, classId) {
  const own = CLASS_PICKS[classId] ?? {};
  if (kind === 'expertise') return own.skill ?? [];
  if (kind === 'language') return LANGUAGES;
  if (kind === 'tool') return [...(own.tool ?? []), ...TOOLS];
  if (kind === 'feat') return [...(own.style ?? []), ...(own.feat ?? []), ...FEATS];
  if (kind === 'optionalfeature') return [...(own.invocation ?? []), ...(own.metamagic ?? [])];
  if (kind === 'featureoption') return own.option ?? [];
  if (kind === 'weaponProf') return own.weapon ?? [];
  return own[kind] ?? [];
}

/** As opções na ordem em que o guia as mostra. */
export function rankPicks(kind, raws, { classId = null, owned = null, nameOf = (r) => r.name } = {}) {
  const names = suggestedNames(kind, classId);
  const place = new Map(names.map((n, i) => [n, i]));
  const at = (r) => {
    if (owned && (kind === 'weapon' || kind === 'weaponProf') && owned.has(String(r.name).toLowerCase())) return -1;
    return place.get(nameOf(r)) ?? place.get(r.name) ?? names.length + (r.srd52 || r.basicRules2024 ? 0 : r.source === 'XPHB' ? 1 : 2);
  };
  const circle = (r) => (kind === 'spell' && at(r) < names.length ? r.level ?? 0 : 0);
  return raws.map((r, i) => ({ r, i, at: at(r), circle: circle(r) }))
    .sort((a, b) => b.circle - a.circle || a.at - b.at || a.i - b.i)
    .map((x) => x.r);
}

/** Quanto um background serve à classe. */
export function backgroundFit(abilities, classId) {
  const rec = RECOMMENDED_SCORES[classId];
  if (!rec) return 0;
  const top = Object.keys(rec).sort((a, b) => rec[b] - rec[a]).slice(0, 3);
  return top.reduce((sum, a, i) => sum + (abilities.includes(a) ? [4, 2, 1][i] : 0), 0);
}

/** Os backgrounds que servem à classe, o melhor primeiro. */
export function rankBackgrounds(list, classId, abilitiesOf) {
  const liked = CLASS_PICKS[classId]?.background ?? [];
  const place = (b) => (b.source === 'XPHB' && liked.includes(b.name) ? liked.indexOf(b.name) : liked.length);
  return list.map((b) => ({ b, fit: backgroundFit(abilitiesOf(b), classId) }))
    .filter((x) => x.fit >= 4)
    .sort((x, y) => place(x.b) - place(y.b) || y.fit - x.fit || (y.b.source === 'XPHB') - (x.b.source === 'XPHB') || x.b.name.localeCompare(y.b.name))
    .map((x) => x.b);
}
