// =============================================================================
// recipes: os doze personagens prontos, cada escolha feita à mão
// =============================================================================
// O QUE FAZ
//   Um herói por classe do SRD, pensado para se jogar sem ler nada antes: uma ideia clara, os números certos e poucas peças por turno.
//
// FUNÇÕES
//   Exporta HERO_LEVELS e HEROES. Um herói: `easy` (bom para a primeira vez), `tags` (close, far, magic), `line` e `turn` (o cartão e o
//   "On your turn"), `gains` (o que chega em cada nível), e as respostas do guia: `answers` por id da pergunta, `cantrips`, `spells`,
//   `forms` (o Wild Shape), `kitPicks`. asi, human e initiate: as respostas que se repetem (os aumentos de atributo, o humano, o Magic Initiate).
//
// DECISÕES E ARMADILHAS
//   - Só conteúdo do SRD, e nomes nossos: os heróis prontos de outros programas não são livres.
//   - Uma lista que cresce com o nível vai na ordem em que a pessoa aprende: cada nível leva o começo dela.
//   - Bard e Monk ficam com o emblema da classe: nenhum retrato livre do app serve a um tiefling ou a um goliath.
//   - Os números (PV, CA) nunca se escrevem aqui: quem mostra pergunta ao motor.
//   - Trocar algo aqui: rode src/heroes/buildHero.test.js, que monta as 48 fichas e acusa o que falta ou não é do SRD.
// -----------------------------------------------------------------------------

export const HERO_LEVELS = [1, 3, 5, 11];

const ASI = 'Ability Score Improvement|XPHB';
const asi = (...rows) => Object.fromEntries(rows.flatMap(([level, ...abilities]) => [[`class/feat@${level}`, ASI], [`class/feat@${level}/${ASI}/ability-0`, abilities]]));
const human = (skill) => ({ 'species/size-0': 'M', 'species/skill-0': skill, 'species/feat-0': 'Alert|XPHB' });
const initiate = (ability, cantrips, spell) => ({ 'feat/spellAbility-0': ability, 'feat/spell-0': cantrips.map((n) => `${n}|XPHB`), 'feat/spell-1': `${spell}|XPHB` });

export const HEROES = [
  {
    id: 'brakka', classId: 'barbarian', name: 'Brakka', portrait: 'orcs-grunt-2', easy: true, tags: ['close'],
    line: 'Hits hard, and shrugs off the rest.',
    turn: [['featRage', 'Rage: hits hurt you half as much'], ['featAttack', 'Swing the greataxe'], ['featFist', 'Reckless Attack, from level 2: hit easier, get hit easier']],
    gains: { 1: ['Rage', 'Unarmored Defense'], 3: ['Berserker', 'Frenzy'], 5: ['Extra Attack', 'Fast Movement'], 11: ['Relentless Rage', 'Retaliation'] },
    identity: { personality: 'I laugh in the middle of a fight, and I never start one over an insult.', backstory: 'Ten winters guarding caravans taught me two things: who runs first, and who stays. I stay.' },
    species: 'orc', background: 'Soldier', subclass: 'Berserker', scores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, boosts: ['str', 'con'],
    answers: { 'origin/tool': 'Dice Set', 'origin/language': ['Orc', 'Goblin'], 'class/skill': ['prc', 'sur'], 'class/skill@primal knowledge@3': 'ani', 'class/weaponMastery': ['Greataxe', 'Handaxe', 'Maul', 'Battleaxe'], ...asi([4, 'str', 'con'], [8, 'str']) },
  },
  {
    id: 'osric', classId: 'fighter', name: 'Osric Vane', portrait: 'humans-general', easy: true, tags: ['close'],
    line: 'Heavy armor, a big sword, and a plan.',
    turn: [['featAttack', 'Swing the greatsword'], ['heal', 'Second Wind: catch your breath and heal'], ['nextTurn', 'Action Surge, from level 2: act twice']],
    gains: { 1: ['Second Wind', 'Defense'], 3: ['Champion', 'Improved Critical'], 5: ['Extra Attack', 'Tactical Shift'], 11: ['Two Extra Attacks', 'Heroic Warrior'] },
    identity: { personality: 'I draw the plan in the dirt first. Then I draw what we do when it fails.', backstory: 'I led a company once, and brought most of them home. I still write to the families of the others.' },
    species: 'human', background: 'Soldier', subclass: 'Champion', scores: { str: 15, dex: 12, con: 14, int: 10, wis: 13, cha: 8 }, boosts: ['str', 'con'],
    answers: { ...human('prc'), 'origin/tool': 'Playing Cards', 'origin/language': ['Dwarvish', 'Orc'], 'class/skill': ['ins', 'sur'], 'class/feat@1': 'Defense|XPHB', 'class/sub:feat@champion|additional fighting style@7': 'Great Weapon Fighting|XPHB', 'class/weaponMastery': ['Greatsword', 'Flail', 'Javelin', 'Longbow', 'Halberd'], ...asi([4, 'str', 'con'], [6, 'str'], [8, 'con']) },
  },
  {
    id: 'pim', classId: 'rogue', name: 'Pim Thistledown', portrait: 'humans-assassin-female', easy: true, tags: ['far', 'close'],
    line: 'Small, quiet, and already behind you.',
    turn: [['featHidden', 'Hide, then strike'], ['featAttack', 'Sneak Attack: extra dice when they look away'], ['nextTurn', 'Cunning Action, from level 2: slip away']],
    gains: { 1: ['Sneak Attack', 'Expertise'], 3: ['Thief', 'Fast Hands'], 5: ['Cunning Strike', 'Uncanny Dodge'], 11: ['Improved Cunning Strike', 'Supreme Sneak'] },
    identity: { personality: 'I count the exits of every room, and the spoons.', backstory: 'I stole a ring once and it came with a curse, a duke and a very long chase. I am still in the chase.' },
    species: 'halfling', background: 'Criminal', subclass: 'Thief', scores: { str: 8, dex: 15, con: 14, int: 13, wis: 12, cha: 10 }, boosts: ['dex', 'con'],
    answers: { 'origin/language': ['Halfling', 'Elvish'], 'class/classgrant-lang@1': 'Goblin', 'class/skill': ['acr', 'prc', 'dec', 'inv'], 'class/expertise@1': ['ste', 'slt'], 'class/expertise@6': ['prc', 'acr'], 'class/weaponMastery': ['Shortsword', 'Dagger'], ...asi([4, 'dex', 'con'], [8, 'dex'], [10, 'con']) },
  },
  {
    id: 'sylwen', classId: 'ranger', name: 'Sylwen', portrait: 'elves-archer-female', easy: true, tags: ['far', 'magic'],
    line: 'Never misses a trail. Rarely misses a shot.',
    turn: [['featBow', 'Shoot the longbow from far away'], ['featEye', "Hunter's Mark: extra damage on one foe"], ['featHidden', 'Track, scout, find the way']],
    gains: { 1: ["Hunter's Mark", 'Weapon Mastery'], 3: ['Hunter', 'Colossus Slayer'], 5: ['Extra Attack', 'Pass without Trace'], 11: ["Superior Hunter's Prey", 'Multiattack Defense'] },
    identity: { personality: 'I talk to animals more than to people. The animals listen.', backstory: 'Poachers burned the wood where I was born. I know four of their names, and I am patient.' },
    species: 'elf', lineage: 'Wood Elf Lineage', background: 'Criminal', subclass: 'Hunter', scores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 }, boosts: ['dex', 'con'],
    answers: { 'species/skill-0': 'prc', 'species/spellAbility-0': 'wis', 'origin/language': ['Elvish', 'Halfling'], 'class/skill': ['sur', 'nat', 'ani'], 'class/weaponMastery': ['Longbow', 'Shortsword'], 'class/expertise@deft explorer@2': 'ste', 'class/language@deft explorer@2': ['Goblin', 'Giant'], 'class/feat@2': 'Archery|XPHB', "class/sub:featopt@Hunter's Prey@3": 'Colossus Slayer', 'class/sub:featopt@Defensive Tactics@7': 'Multiattack Defense', 'class/expertise@9': ['prc', 'sur'], ...asi([4, 'dex', 'wis'], [8, 'dex']) },
    spells: ['Cure Wounds', 'Ensnaring Strike', 'Goodberry', 'Longstrider', 'Pass without Trace', 'Spike Growth', 'Lesser Restoration', 'Silence', 'Conjure Animals', 'Revivify'],
  },
  {
    id: 'dorrin', classId: 'paladin', name: 'Dorrin Ashbeard', portrait: 'dwarves-lord', easy: false, tags: ['close', 'magic'],
    line: 'A promise in plate armor.',
    turn: [['featAttack', 'Swing the longsword'], ['featHoly', 'Divine Smite, from level 2: turn a hit into holy fire'], ['heal', 'Lay on Hands: heal a friend']],
    gains: { 1: ['Lay on Hands', 'Spells'], 3: ['Oath of Devotion', 'Sacred Weapon'], 5: ['Extra Attack', 'Faithful Steed'], 11: ['Radiant Strikes', 'Aura of Courage'] },
    identity: { personality: 'I keep my word, even when I gave it to someone who does not.', backstory: 'My clan hall fell while I was away. I swore that no other door would fall while I stand in front of it.' },
    species: 'dwarf', background: 'Soldier', subclass: 'Devotion', scores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 }, boosts: ['str', 'con'],
    answers: { 'origin/tool': 'Dragonchess Set', 'origin/language': ['Dwarvish', 'Giant'], 'class/skill': ['per', 'ins'], 'class/weaponMastery': ['Longsword', 'Javelin'], 'class/feat@2': 'Defense|XPHB', ...asi([4, 'str', 'cha'], [8, 'str']) },
    spells: ['Bless', 'Cure Wounds', 'Heroism', 'Command', 'Lesser Restoration', 'Magic Weapon', 'Revivify', 'Create Food and Water', 'Daylight', 'Prayer of Healing'],
    kitPicks: ['Emblem'],
  },
  {
    id: 'amara', classId: 'cleric', name: 'Amara Voss', portrait: 'humans-mage-light-female', easy: false, tags: ['magic'],
    line: 'Keeps everyone standing.',
    turn: [['heal', 'Heal a friend who is down, from afar'], ['featSun', 'Sacred Flame on a foe'], ['featHoly', 'Guiding Bolt: hurt one, and light it up for the others']],
    gains: { 1: ['Spells', 'Heavy armor training'], 3: ['Life Domain', '2nd-level spells'], 5: ['3rd-level spells', 'Sear Undead'], 11: ['6th-level spells', 'Divine Intervention'] },
    identity: { personality: 'I ask everyone how they slept, and I mean it.', backstory: 'The temple sent me out with a blessing and a list of villages without a healer. I have crossed out nine.' },
    species: 'human', background: 'Acolyte', subclass: 'Life', scores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 }, boosts: ['wis', 'cha'],
    answers: { ...human('prc'), ...initiate('wis', ['Guidance', 'Thaumaturgy'], 'Healing Word'), 'origin/language': ['Elvish', 'Dwarvish'], 'class/skill': ['med', 'per'], 'class/featopt@Divine Order@1': 'Protector|XPHB', 'class/featopt@Blessed Strikes@7': 'Potent Spellcasting|XPHB', ...asi([4, 'wis', 'con'], [8, 'wis']) },
    cantrips: ['Sacred Flame', 'Light', 'Spare the Dying', 'Mending', 'Resistance'],
    spells: ['Guiding Bolt', 'Shield of Faith', 'Command', 'Sanctuary', 'Spiritual Weapon', 'Hold Person', 'Spirit Guardians', 'Dispel Magic', 'Beacon of Hope', 'Banishment', 'Guardian of Faith', 'Flame Strike', 'Raise Dead', 'Heal', 'Silence', 'Detect Magic'],
    kitPicks: ['Amulet', 'Reliquary'],
  },
  {
    id: 'caelis', classId: 'druid', name: 'Caelis', portrait: 'elves-shaman', easy: false, tags: ['magic'],
    line: 'The forest walks with them.',
    turn: [['stepSpells', 'Call vines, thunder or healing'], ['creatureBeast', 'Wild Shape, from level 2: become a beast'], ['featEye', 'Speak with animals']],
    gains: { 1: ['Spells', 'Magician'], 3: ['Circle of the Land', '2nd-level spells'], 5: ['3rd-level spells', 'Wild Resurgence'], 11: ['6th-level spells', "Nature's Ward"] },
    identity: { personality: 'I apologize to a plant before I pick it.', backstory: 'I studied the old maps until I found a forest that is on none of them. It had been waiting for me.' },
    species: 'elf', lineage: 'Wood Elf Lineage', background: 'Sage', subclass: 'Land', scores: { str: 8, dex: 14, con: 13, int: 12, wis: 15, cha: 10 }, boosts: ['wis', 'con'],
    answers: { 'species/skill-0': 'prc', 'species/spellAbility-0': 'wis', ...initiate('wis', ['Fire Bolt', 'Minor Illusion'], 'Shield'), 'origin/language': ['Elvish', 'Giant'], 'class/skill': ['nat', 'ani'], 'class/sub:spellSet-0': 'Temperate Land', 'class/featopt@Primal Order@1': 'Magician|XPHB', 'class/featopt@Elemental Fury@7': 'Potent Spellcasting|XPHB', ...asi([4, 'wis', 'con'], [8, 'wis']) },
    cantrips: ['Produce Flame', 'Guidance', 'Shillelagh', 'Mending', 'Poison Spray'],
    forms: ['Wolf', 'Riding Horse', 'Rat', 'Spider', 'Black Bear', 'Panther', 'Brown Bear', 'Owl'],
    spells: ['Cure Wounds', 'Entangle', 'Faerie Fire', 'Thunderwave', 'Moonbeam', 'Flaming Sphere', 'Call Lightning', 'Conjure Animals', 'Dispel Magic', 'Polymorph', 'Ice Storm', 'Mass Cure Wounds', 'Greater Restoration', 'Heal', 'Sunbeam', 'Healing Word'],
    kitPicks: ['Wooden Staff'],
  },
  {
    id: 'aldous', classId: 'wizard', name: 'Aldous Finch', portrait: 'humans-mage-arch', easy: false, tags: ['magic', 'far'],
    line: 'Has a spell for that. Probably written down.',
    turn: [['featFire', 'Fire Bolt, as often as you like'], ['armorClass', 'Shield: block a hit that just landed'], ['stepSpells', 'Change your spells every morning']],
    gains: { 1: ['A book of spells', 'Arcane Recovery'], 3: ['Evoker', '2nd-level spells'], 5: ['3rd-level spells', 'Fireball'], 11: ['6th-level spells', 'Empowered Evocation'] },
    identity: { personality: 'I correct people. I am trying to stop. Technically, I am trying to try.', backstory: 'The academy asked me to leave after the library fire. The fire was small. The library was, too, afterwards.' },
    species: 'human', background: 'Sage', subclass: 'Evoker', scores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, boosts: ['int', 'con'],
    answers: { ...human('prc'), ...initiate('int', ['Mage Hand', 'Minor Illusion'], 'Find Familiar'), 'origin/language': ['Draconic', 'Gnomish'], 'class/skill': ['inv', 'ins'], 'class/expertise@scholar@2': 'arc', 'class/sub:spell-0': 'Scorching Ray|XPHB', 'class/sub:spell-1': 'Shatter|XPHB', 'class/sub:spell-2': 'Lightning Bolt|XPHB', 'class/sub:spell-3': 'Ice Storm|XPHB', 'class/sub:spell-4': 'Cone of Cold|XPHB', 'class/sub:spell-5': 'Chain Lightning|XPHB', ...asi([4, 'int', 'con'], [8, 'int']) },
    cantrips: ['Fire Bolt', 'Light', 'Ray of Frost', 'Prestidigitation', 'Mending'],
    spells: ['Shield', 'Mage Armor', 'Magic Missile', 'Sleep', 'Misty Step', 'Web', 'Fireball', 'Counterspell', 'Fly', 'Invisibility', 'Dimension Door', 'Polymorph', 'Wall of Force', 'Haste', 'Disintegrate', 'Detect Magic'],
  },
  {
    id: 'vezzra', classId: 'sorcerer', name: 'Vezzra', portrait: 'drakes-burner', easy: false, tags: ['magic', 'far'],
    line: 'Born with the fire already lit.',
    turn: [['featFire', 'Throw fire, again and again'], ['sparkles', 'Innate Sorcery: your spells hit harder'], ['featFire', 'Breathe fire on a whole group']],
    gains: { 1: ['Innate Sorcery', 'Breath Weapon'], 3: ['Draconic Sorcery', '2nd-level spells'], 5: ['3rd-level spells', 'Fireball'], 11: ['6th-level spells', 'Elemental Affinity'] },
    identity: { personality: 'I run warm, I speak loud, and I am sorry about the curtains.', backstory: 'An old dragon called me niece in the middle of a market. I have been looking for that dragon since.' },
    species: 'dragonborn', lineage: 'Red', background: 'Acolyte', subclass: 'Draconic', scores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 }, boosts: ['cha', 'wis'],
    answers: { ...initiate('cha', ['Guidance', 'Thaumaturgy'], 'Healing Word'), 'origin/language': ['Draconic', 'Goblin'], 'class/skill': ['per', 'arc'], 'class/optfeat@MM': ['Quickened Spell|XPHB', 'Empowered Spell|XPHB', 'Twinned Spell|XPHB', 'Careful Spell|XPHB'], 'class/sub:resist@draconic|elemental affinity@6': 'fire', ...asi([4, 'cha', 'con'], [8, 'cha']) },
    cantrips: ['Fire Bolt', 'Sorcerous Burst', 'Prestidigitation', 'Mage Hand', 'Minor Illusion', 'Light'],
    spells: ['Burning Hands', 'Shield', 'Magic Missile', 'Scorching Ray', 'Misty Step', 'Mirror Image', 'Fireball', 'Counterspell', 'Haste', 'Invisibility', 'Wall of Fire', 'Dimension Door', 'Cone of Cold', 'Hold Monster', 'Chain Lightning', 'Disintegrate'],
    kitPicks: ['Amulet'],
  },
  {
    id: 'nyra', classId: 'warlock', name: 'Nyra Blackwood', portrait: 'humans-necromancer-female', easy: true, tags: ['magic', 'far'],
    line: 'Made a deal. Reads the small print now.',
    turn: [['featDeath', 'Eldritch Blast, every turn'], ['featEye', 'Hex: a curse that adds damage'], ['featRest', 'Your magic returns on a short rest']],
    gains: { 1: ['Eldritch Blast', 'Armor of Shadows'], 3: ['Fiend Patron', 'Agonizing Blast'], 5: ['3rd-level spells', 'Repelling Blast'], 11: ['Mystic Arcanum', 'Fiendish Resilience'] },
    identity: { personality: 'I never shake hands. Long story, one signature.', backstory: 'I signed to save my sister. She is fine. Now I am learning to read contracts better than the one who wrote mine.' },
    species: 'human', background: 'Acolyte', subclass: 'Fiend', scores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 }, boosts: ['cha', 'int'],
    answers: { ...human('prc'), ...initiate('cha', ['Guidance', 'Light'], 'Healing Word'), 'origin/language': ['Orc', 'Elvish'], 'class/skill': ['arc', 'dec'], 'class/optfeat@EI': ['Armor of Shadows|XPHB', 'Agonizing Blast|XPHB', "Devil's Sight|XPHB", 'Repelling Blast|XPHB', 'Fiendish Vigor|XPHB', 'Eldritch Mind|XPHB', 'Mask of Many Faces|XPHB'], 'class/optfeat@EI/Agonizing Blast|XPHB/cantripTarget': 'Eldritch Blast', 'class/optfeat@EI/Repelling Blast|XPHB/cantripTarget': 'Eldritch Blast', 'class/sub:featopt@Fiendish Resilience@10': 'Fire', ...asi([4, 'cha', 'con'], [8, 'cha']) },
    cantrips: ['Eldritch Blast', 'Minor Illusion', 'Mage Hand', 'Prestidigitation'],
    spells: ['Hex', 'Hellish Rebuke', 'Misty Step', 'Invisibility', 'Counterspell', 'Hypnotic Pattern', 'Banishment', 'Dimension Door', 'Hold Monster', 'Fly', 'Dispel Magic'],
    arcana: ['Circle of Death'],
    kitPicks: ['Reliquary'],
  },
  {
    id: 'riff', classId: 'bard', name: 'Riff', portrait: null, easy: false, tags: ['magic'],
    line: 'Talks first. Sings second. Stabs third.',
    turn: [['featTalk', 'Inspire a friend: an extra die'], ['stepSpells', 'Charm, trick, or heal'], ['person', 'Good at almost every skill']],
    gains: { 1: ['Bardic Inspiration', 'Spells'], 3: ['College of Lore', 'Cutting Words'], 5: ['3rd-level spells', 'Font of Inspiration'], 11: ['6th-level spells', 'Magical Secrets'] },
    identity: { personality: 'I give everyone a nickname. Most of them stick.', backstory: 'I wrote a song about the wrong baron. It is very popular, and I cannot go home until it stops being popular.' },
    species: 'tiefling', lineage: 'Infernal Legacy', background: 'Acolyte', subclass: 'Lore', scores: { str: 8, dex: 14, con: 12, int: 10, wis: 13, cha: 15 }, boosts: ['cha', 'wis'],
    answers: { 'species/size-0': 'M', 'species/spellAbility-0': 'cha', ...initiate('cha', ['Guidance', 'Sacred Flame'], 'Bless'), 'origin/language': ['Elvish', 'Halfling'], 'class/skill': ['per', 'prf', 'dec'], 'class/tool@start-0': ['Lute', 'Flute', 'Drum'], 'class/expertise@2': ['per', 'prf'], 'class/sub:skill@lore|bonus proficiencies@3': ['ste', 'inv', 'prc'], 'class/sub:spell-0': 'Counterspell|XPHB', 'class/sub:spell-1': 'Fireball|XPHB', 'class/expertise@9': ['ste', 'prc'], ...asi([4, 'cha', 'con'], [8, 'cha']) },
    cantrips: ['Vicious Mockery', 'Minor Illusion', 'Mage Hand', 'Prestidigitation'],
    spells: ['Healing Word', 'Dissonant Whispers', 'Faerie Fire', 'Charm Person', 'Suggestion', 'Invisibility', 'Hypnotic Pattern', 'Dispel Magic', 'Lesser Restoration', 'Polymorph', 'Greater Invisibility', 'Dimension Door', 'Hold Monster', 'Mass Cure Wounds', 'Mass Suggestion', 'Detect Magic'],
    kitPicks: ['Lute', 'Amulet'],
  },
  {
    id: 'toma', classId: 'monk', name: 'Toma Stillwater', portrait: null, easy: false, tags: ['close'],
    line: 'No armor. No weapon. No problem.',
    turn: [['featFist', 'Strike twice, bare handed'], ['nextTurn', 'Focus, from level 2: dash, dodge, or strike again'], ['featRest', 'Your Focus returns on a short rest']],
    gains: { 1: ['Martial Arts', 'Unarmored Defense'], 3: ['Warrior of the Open Hand', 'Deflect Attacks'], 5: ['Extra Attack', 'Stunning Strike'], 11: ['Martial Arts die: d10', 'Fleet Step'] },
    identity: { personality: 'I wait three breaths before I answer. People fill the silence with the truth.', backstory: 'I broke stones for a living, then for practice. The monastery let me in because I had broken their gate.' },
    species: 'goliath', lineage: 'Stone Giant Ancestry', background: 'Criminal', subclass: 'Open Hand', scores: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 }, boosts: ['dex', 'con'],
    answers: { 'origin/language': ['Giant', 'Dwarvish'], 'class/skill': ['acr', 'ins'], 'class/tool@start-0': 'Flute', ...asi([4, 'dex', 'wis'], [8, 'dex']) },
    kitPicks: ['Flute'],
  },
];
