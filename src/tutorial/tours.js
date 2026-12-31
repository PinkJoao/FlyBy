// =============================================================================
// tours: a definição dos tutoriais de uso
// =============================================================================
// O QUE FAZ
//   Cada tour é uma lista de passos:
//     anchor: a chave do TUT a destacar (sem ela, balão central);
//     title, body: o texto (body pode ser { desktop, mobile });
//     placement: 'auto', 'top', 'bottom', 'left' ou 'right' (só uma dica);
//     only: 'mobile' ou 'desktop', quando a ÂNCORA muda entre as interfaces (se só o
//       texto muda, use o body com as duas versões);
//     optional: o passo some quando a âncora não está na página ao começar o tour (as
//       sub-abas de origem do grimório só existem com mais de uma origem).
//   O tutorial é SEPARADO da Character Guidance: a guidance ensina O QUE
//   decidir; o tour ensina COMO usar o app.
//
// FUNÇÕES
//   getTour(id): o tour de um id.
//
// DECISÕES E ARMADILHAS
//   - Tours: `selector` (na 1a abertura do seletor), `selector-view` (o botão View, na
//     1a abertura de um seletor que o tem, depois do `selector`), `sheet` (F2, na 1a ficha) e os
//     micro-tours por ABA (F3, na 1a abertura de cada uma; curtos, só os elementos
//     estáveis).
//   - O play mode tem os seus: `play-start` (na 1a abertura da tela de jogo; era `play`, renomeado no lançamento, para quem já o viu ver o novo), um por aba como na ficha (`play-tab-actions`, `play-tab-features`,
//     `play-tab-spells`, `play-tab-inventory`, `play-tab-story`, na 1a abertura de cada aba), `play-combat` (no 1o combate, sobre a
//     barra que só existe então), `play-summons` (na 1a abertura da aba Summons) e `play-form` (na 1a forma).
//   - O FlyBy do mestre: `campaign` (na 1a campanha aberta), `adventure` (na 1a aventura aberta), `scene-build` e `scene-play` (na 1a cena em
//     cada modo), `scene-combat` (na 1a abertura da página de combate), `creature-play` e `creature-edit` (na 1a ficha de criatura
//     em cada modo).
//   - A sessão: `session-player` (na 1a vez que a ficha entra numa mesa), `session-order` (no 1o combate dela), `session-host`
//     (na 1a sessão aberta) e `session-scene` (na 1a cena em jogo com sessão). O antes da mesa é a janela SessionLesson.
//   - No mobile o tour do seletor ABRE a gaveta e a tela de detalhe
//     (`mobileAction`) e as fecha ao avançar e terminar; por isso a âncora é o
//     painel, não o botão "Filters" (que some com a gaveta aberta).
//   - O passo do botão do guia degrada para balão central quando o botão não está
//     na tela.
// -----------------------------------------------------------------------------

import { TUT } from './anchors';

const selector = {
  id: 'selector',
  steps: [
    {
      title: 'Picking things',
      body: 'This panel is how you choose species, classes, spells, items and more. Here is a quick tour of it.',
    },
    {
      anchor: TUT.SELECTOR_SEARCH,
      title: 'Search',
      body: 'Type here to find something by name.',
      placement: 'bottom',
    },
    {
      only: 'desktop',
      anchor: TUT.SELECTOR_FILTERS,
      title: 'Filters',
      body: 'Narrow the list with these filters. Tap a chip once to require it (purple), twice to exclude it (red).',
      placement: 'right',
    },
    {
      only: 'mobile',
      anchor: TUT.SELECTOR_FILTERS,
      mobileAction: 'filters',
      title: 'Filters',
      body: 'The "Filters" button opens this drawer. Tap a chip once to include it (purple), twice to exclude it (red).',
      placement: 'top',
    },
    {
      anchor: TUT.SELECTOR_RESULTS,
      title: 'Results',
      body: 'Matches show up here with a line about each one, on shelves you can fold.',
      placement: 'auto',
    },
    {
      only: 'desktop',
      anchor: TUT.SELECTOR_PREVIEW,
      title: 'Preview',
      body: 'Point at any result to see its art, lore and full details here, and what it would change on your sheet.',
      placement: 'left',
    },
    {
      only: 'mobile',
      anchor: TUT.SELECTOR_DETAIL,
      mobileAction: 'detail',
      title: 'Details',
      body: 'Tapping a row opens its full details, art and lore, and what it would change on your sheet. Select adds it - or go back to pick another. When you get to choose more than one, the button says Next and the panel stays open for the rest.',
      placement: 'top',
    },
    {
      only: 'desktop',
      anchor: TUT.SELECTOR_SELECT,
      title: 'Select',
      body: 'Happy with it? Press Select, or double-click the row, to add it to your character. When you get to choose more than one, the button says Next and the panel stays open for the rest.',
      placement: 'top',
    },
  ],
};

const selectorView = {
  id: 'selector-view',
  steps: [
    {
      anchor: TUT.SELECTOR_VIEW,
      title: 'View',
      body: 'Choose here how the options look (rows with text, compact rows, or big cards with art, one at a time) and in which order. FlyBy remembers the look for each kind of picker.',
      placement: 'bottom',
    },
  ],
};

const sheet = {
  id: 'sheet',
  steps: [
    {
      title: 'Your character sheet',
      body: 'Everything about your character lives here. Let us walk through it - the numbers up top update on their own as you make choices below.',
    },
    {
      anchor: TUT.SHEET_IDENTITY,
      title: 'Portrait & name',
      body: {
        desktop: 'Set the name here, and click the portrait to add art (upload a file or paste an image URL).',
        mobile: 'Tap the name to edit it, and tap the portrait to add art (upload a file or paste an image URL).',
      },
      placement: 'bottom',
    },
    {
      anchor: TUT.MODE_SWITCH,
      title: 'Build and Play',
      body: 'Build is where you make the character. Play is the sheet for the table: rolls, hit points, resources and spells, with a history you can undo.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_LEVEL,
      title: 'Level',
      body: 'Raise or lower your level here. When a new level unlocks a decision, the guide opens to help.',
      placement: 'auto',
    },
    {
      anchor: TUT.SHEET_TILES,
      title: 'Key numbers',
      body: 'Hit Points, Armor Class, Speed and Alignment. Tap a tile to turn it over and see what makes the number; tap again to turn it back. Hit Points and Alignment open a window. The class line under the name opens the levels.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_ABILITIES,
      title: 'Ability scores',
      body: 'Your six abilities, each with its total and modifier. Tap a card to turn it over and set the base score; tap again to turn it back. Bonuses from your species and background are added for you.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_PROFICIENCIES,
      title: 'Proficiencies',
      body: 'Your proficiency bonus, plus every save, skill, tool, language and more you are proficient in. Tap to expand the full list - it all comes from your choices.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_TABS,
      title: 'Building tabs',
      body: {
        desktop: 'Switch between Species, Background, Class, Inventory, Spellbook and Biography here. This is where you actually build the character.',
        mobile: 'Tap through Species, Background, Class, Inventory, Spellbook and Biography here. This is where you actually build the character.',
      },
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_GUIDE,
      title: 'The guide',
      body: 'When required choices are still missing, this button appears with a count. Tap it to be walked through what is left.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_MENU,
      title: 'Menu',
      body: "The first row is the same on every screen: the rules glossary, the connected session, the settings and the help. Below it is what you can do with this character: export, guide, duplicate or delete.",
      placement: 'bottom',
    },
  ],
};

const tabSpecies = {
  id: 'tab-species',
  steps: [
    {
      title: 'Species',
      body: 'Your species sets your size, speed and innate traits. Here is how this tab works.',
    },
    {
      anchor: TUT.TAB_SPECIES_PICKER,
      title: 'Choose a species',
      body: "Your species, with its size and speed: tap a number to learn what it means. The lineages sit side by side below, then the choices and the traits, which turn when tapped.",
      placement: 'bottom',
    },
  ],
};

const tabBackground = {
  id: 'tab-background',
  steps: [
    {
      title: 'Background',
      body: 'Your origin: where the character came from, and the mechanical benefits it grants.',
    },
    {
      anchor: TUT.TAB_BG_PICK,
      title: 'Custom or ready-made',
      body: 'Custom lets you choose every piece below. Change takes one from the books, which fills them in at once; its name opens the text, and the X brings Custom back.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_BG_BOOSTS,
      title: 'Ability boosts',
      body: 'In the 2024 rules your ability increases come from your background: +2 and +1, or +1 to three. The lines below show what each score and modifier become.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_BG_FEAT,
      title: 'Origin feat',
      body: 'Your starting feat goes here. If it has choices of its own, like Magic Initiate, they open inside its card.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_BG_PROFS,
      title: 'Proficiencies & languages',
      body: 'Pick your background skills, a tool and two languages here. A ready-made background already gives the skills and usually the tool.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_BG_STORY,
      title: 'Story',
      body: 'Write where they came from. Not sure how to start? Tap a question and answer it. It also fills the background description when you export.',
      placement: 'top',
    },
  ],
};

const tabClass = {
  id: 'tab-class',
  steps: [
    {
      title: 'Class',
      body: 'Your class drives most of the sheet - hit points, proficiencies, features and spells.',
    },
    {
      anchor: TUT.TAB_CLASS_TABS,
      title: 'Your class',
      body: 'The crest shows your class, its subclass and its level. Tap the name to read about it. Add a class to split your levels between two or more; tap a crest to open it.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_CLASS_CARD,
      title: 'Choices and features',
      body: 'What is left to choose always comes first. Tap a choice to read it, change it or remove it. Below are the features of each level.',
      placement: 'auto',
    },
  ],
};

const tabInventory = {
  id: 'tab-inventory',
  steps: [
    {
      title: 'Inventory',
      body: 'Everything the character carries - gear, weapons, armor, coins.',
    },
    {
      anchor: TUT.TAB_INV_TOP,
      title: 'Coins and load',
      body: 'Your gold and what you carry. Tap either of them: coins can be counted, spent and converted there. What you wear and hold sits in the sockets below.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_INV_CONTROLS,
      title: 'Search & shop',
      body: 'Search what you carry, or open the Shop to buy gear - it stays open across purchases.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_INV_LIST,
      title: 'Show, group & sort',
      body: 'Pick what the list shows (all items, weapons, armor...), how it is grouped, and the order. Each button says what is on screen.',
      placement: 'bottom',
    },
  ],
};

const tabSpellbook = {
  id: 'tab-spellbook',
  steps: [
    {
      title: 'Spellbook',
      body: 'Your spells, grouped by where they come from. Only shown for spellcasters.',
    },
    {
      anchor: TUT.TAB_SPELL_ORIGINS,
      optional: true,
      title: 'By source',
      body: 'All shows every spell together, each one saying where it comes from. The other buttons keep one source: a caster class, your species or a feat. With two or more caster classes, each button also counts the spells you chose, and All adds them up.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_SPELL_CARDS,
      title: 'Your magic in numbers',
      body: 'Save DC, attack bonus, spell slots and how many cantrips and spells you can have. Tap any number to learn what it means; the slots of each level show as gems in its group. Tap the small marks on a spell to read what each one means.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_SPELL_CONTROLS,
      title: 'Prepare spells',
      body: 'Search your list, or use "Prepare spell" to add one. If your class changes its spells every day, the bookmark on each row prepares it. Spells granted for free show "Always Prepared" and do not count against your limit.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_SPELL_LIST,
      title: 'Show, group & sort',
      body: 'Show every spell or one spell level, group them by level, school, roll or casting time, and pick the order.',
      placement: 'bottom',
    },
  ],
};

const tabBiography = {
  id: 'tab-biography',
  steps: [
    {
      title: 'Biography',
      body: 'Who the character is, outside the rules - none of this affects your numbers.',
    },
    {
      anchor: TUT.TAB_BIO_TRAITS,
      title: 'Traits',
      body: 'Personality, ideals, bonds and flaws. Write your own, or let Suggest deal three cards: turn them and keep the one that fits. It never replaces what you wrote.',
      placement: 'bottom',
    },
    {
      anchor: TUT.TAB_BIO_DETAILS,
      title: 'Appearance',
      body: 'What people notice first, and the details: age, height, eyes, faith and more.',
      placement: 'top',
    },
    {
      anchor: TUT.TAB_BIO_NOTES,
      title: 'Notes',
      body: 'Names, promises, clues. Only you see them, and they are in the Story tab while you play.',
      placement: 'top',
    },
  ],
};

const playStart = {
  id: 'play-start',
  steps: [
    {
      title: 'Play mode',
      body: 'This is the sheet you play with at the table. Every roll and every change is saved in the history, and anything can be undone.',
    },
    {
      anchor: TUT.MODE_SWITCH,
      title: 'Build and Play',
      body: 'Build is where you make the character; Play is where you use it. Switch any time: both are the same character.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SHEET_LEVEL,
      title: 'Rests',
      body: 'Short rest lets you spend Hit Point Dice and brings back what a Short Rest recovers; Long rest brings back the rest. Each feature recovers when its own text says.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_STATS,
      title: 'Hit points, initiative and movement',
      body: {
        desktop: 'Click Hit points to take damage or heal in one click; Hurt, Heal and Hit dice there do the rest. Roll initiative starts combat. Move and Armor Class turn over: your speeds with Move and Dash, and what makes up your AC.',
        mobile: 'Tap Hit points to take damage or heal in one tap; Hurt, Heal and Hit dice there do the rest. When you scroll, they stay at the top. Roll initiative starts combat. Move and Armor Class turn over: your speeds with Move and Dash, and what makes up your AC.',
      },
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_ABILITIES,
      title: 'Checks and saves',
      body: {
        desktop: 'Click an ability to turn it over. Check asks which skill (or none) and shows every bonus that applies; Save rolls the saving throw. In Proficiencies, a save, skill or tool rolls when you click it.',
        mobile: 'Tap an ability to turn it over, and again to turn it back. Check asks which skill (or none) and shows every bonus that applies; Save rolls the saving throw. In Proficiencies, a save, skill or tool rolls when you tap it.',
      },
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_CONDITIONS,
      title: 'Conditions and effects',
      body: 'Conditions, statuses like Concentration, diseases and Heroic Inspiration go in the first; effects go in the second, found by the spell or feature that caused them or made up by the DM. Rolls take them into account.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_TABS,
      title: 'Tabs',
      body: 'Actions has the basic actions and what each costs; Features, your abilities and resources; Spells, slots and casting; Summons, while something you summoned is on the field; Inventory, items to use; Story, your notes and who you are. On a narrow screen, the clock button at the side opens the history.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_HISTORY,
      title: 'History',
      body: 'Every roll and change lands in the history, like a chat log. Tap a card to read what it was; its buttons do the next step. Right after a roll, the result shows that step too, with Adjust to add advantage or a bonus to the same dice. Undo takes back the last action, even a long rest, and redo brings it again.',
      placement: 'auto',
    },
  ],
};

const playTabActions = {
  id: 'play-tab-actions',
  steps: [
    {
      anchor: TUT.PLAY_ROLLS,
      title: 'Actions',
      body: {
        desktop: 'The basic actions you can take, with what each one costs you. Click one to choose how: which weapon, which spell, which skill. In combat, a cost you already used this turn fades.',
        mobile: 'The basic actions you can take, with what each one costs you. Tap one to choose how: which weapon, which spell, which skill. In combat, a cost you already used this turn fades.',
      },
      placement: 'auto',
    },
  ],
};

const playTabFeatures = {
  id: 'play-tab-features',
  steps: [
    {
      anchor: TUT.PLAY_FEATURES_SOURCES,
      optional: true,
      title: 'Whose features',
      body: 'All shows everything together. Pick a class, your species or your feats to see only what comes from there.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_FEATURES_CONTROLS,
      title: 'What you can do now',
      body: 'Ready lists what you can use right now, by what it costs in your turn. After rest holds what you spent, Always on what works by itself, and By source every feature by class, species and feat.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_FEATURES_LIST,
      title: 'Use and resources',
      body: 'Use spends the resource of a feature and rolls what it rolls. The dots are its uses: tap them to set the count by hand when the DM gives or takes some. Tap a name to read the full text; a creature it names opens its stat block.',
      placement: 'auto',
    },
  ],
};

const playTabSpells = {
  id: 'play-tab-spells',
  steps: [
    {
      anchor: TUT.PLAY_SPELLS_SLOTS,
      title: 'Your slots',
      body: 'Every spell slot you have, as gems, always in sight while the list scrolls. Cast spends one, and a higher slot casts the spell at that level. Tap the gems to fix the count by hand.',
      placement: 'auto',
    },
    {
      anchor: TUT.PLAY_SPELLS_TOGGLE,
      title: 'Prepared spells',
      body: 'Only the spells you have prepared show here; this switch lists the others. Preparing a spell is done in Build.',
      placement: 'top',
    },
  ],
};

const playTabInventory = {
  id: 'play-tab-inventory',
  steps: [
    {
      anchor: TUT.PLAY_INV_GROUPS,
      title: 'Items in play',
      body: 'Weapons first, the ones in hand on top, then what you use up. The rest of the backpack is folded; the search finds everything. Buying, equipping and attuning stay in Build.',
      placement: 'bottom',
    },
  ],
};

const playTabStory = {
  id: 'play-tab-story',
  steps: [
    {
      anchor: TUT.PLAY_STORY,
      title: 'Your notes',
      body: 'Write down a name, a promise or a clue. Only you see it: not the DM, not the others. Below are the traits and the story you wrote in Build.',
      placement: 'auto',
    },
  ],
};

const playCombat = {
  id: 'play-combat',
  steps: [
    {
      anchor: TUT.PLAY_COMBAT,
      title: 'Combat',
      body: 'Your action, bonus action and reaction. Tap one to see what it can pay for. It goes dark when you use it, and still opens, in case something gave you another.',
      placement: 'auto',
    },
    {
      anchor: TUT.PLAY_TURN_POD,
      title: 'Next turn',
      body: 'Press Next turn when your turn starts: your action, bonus action and reaction come back, and effects that ran out end on their own. End combat (the flag) when the fight is over.',
      placement: 'auto',
    },
  ],
};

const playSummons = {
  id: 'play-summons',
  steps: [
    {
      anchor: TUT.PLAY_SUMMONS,
      title: 'Summons',
      body: 'One card for each thing you brought to the fight: a creature, a group of the same creature, or a spell you track like Spiritual Weapon. It shows the AC, the hit points of each one with Hurt and Heal, the actions to roll, and when it acts and how you command it.',
      placement: 'auto',
    },
    {
      anchor: TUT.PLAY_SUMMONS,
      title: 'When it ends',
      body: 'A summon tied to your concentration leaves when the concentration ends, and one with a duration leaves when its time runs out in combat. Dismiss removes it yourself. Undo brings any of them back. In combat, the order lists it under you.',
      placement: 'auto',
    },
  ],
};

const playForm = {
  id: 'play-form',
  steps: [
    {
      anchor: TUT.PLAY_FORM,
      title: 'In another form',
      body: 'Armor Class, speed, Strength, Dexterity, Constitution, checks and attacks now come from the form; what the form keeps of you (your hit points, and for Wild Shape your mind and proficiencies) stays. Revert ends it. A form from a spell also ends with your concentration.',
      placement: 'bottom',
    },
  ],
};

const campaign = {
  id: 'campaign',
  steps: [
    {
      title: 'Your campaign',
      body: 'This is the DM side of FlyBy: a screen for running the game at the table. Each player keeps their own sheet; here you keep the world, the adventures, the monsters and NPCs, and what happened.',
    },
    {
      anchor: TUT.CAMP_TABS,
      title: 'What the whole table shares',
      body: 'The Adventures, each with its own scenes, in the order you want; the Party, only names and levels; the NPCs who keep coming back; and the World, with your DM notes.',
      placement: 'top',
    },
    {
      anchor: TUT.TABLE,
      title: 'Your table',
      body: 'The QR code your players scan to join, and who is in. This button is on every screen of the DM side; with a session on, it says how many are connected.',
      placement: 'bottom',
    },
  ],
};

const adventure = {
  id: 'adventure',
  steps: [
    {
      anchor: TUT.ADV_TABS,
      title: 'The parts of the adventure',
      body: 'Scenes in the order you plan to play them (Reorder changes it); the Cast, with the monsters and NPCs of this story and the scenes each one is in; and the Notes. A scene or a creature has Build, to prepare it, and Play, for the table; the next one you open keeps the last mode you used.',
      placement: 'top',
    },
  ],
};

const sceneBuild = {
  id: 'scene-build',
  steps: [
    {
      anchor: TUT.SCENE_TABS,
      title: 'Preparing a scene',
      body: 'Story is the text to read aloud, your notes and the pictures; Cast is who is in it; Finds holds the secrets, each found by a check or told by someone, the traps and hazards, and the treasure. Play has the same three.',
      placement: 'top',
    },
    {
      anchor: TUT.SCENE_XP,
      title: 'How hard it is',
      body: 'The XP of the monsters and NPCs against the budget of your party, from the levels in the Party of the campaign.',
      placement: 'bottom',
      optional: true,
    },
  ],
};

const scenePlay = {
  id: 'scene-play',
  steps: [
    {
      anchor: TUT.SCENE_LINE,
      title: 'Running the scene',
      body: 'What the scene is about, the light, and Effect: weather, terrain, a spell zone or a trap on the whole scene. What is active shows here: tap it to see what it does, or the X to end it. Time lets hours pass, with the saves that cold, heat and water ask for.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SCENE_TABS,
      title: 'Story, Cast and Finds',
      body: 'The text to read; everyone here, with their hit points and attitude (tap one to open the sheet, or a player to log what they did); and the secrets, hazards and treasure, with what you can do with each.',
      placement: 'top',
    },
    {
      anchor: TUT.SCENE_NEXT,
      title: 'Initiative and the next scene',
      body: 'Initiative rolls for everyone and opens the combat; while it lasts, the same button takes you back to it. The arrows go to the next scene of the adventure.',
      placement: 'top',
    },
    {
      anchor: TUT.SCENE_LOG,
      title: 'The history',
      body: { desktop: 'Every roll and change goes here, saved with the scene, and you can undo it. A damage card has Apply to.', mobile: 'Every roll and change goes to the History, saved with the scene, and you can undo it right here. A damage card has Apply to.' },
      placement: 'left',
      optional: true,
    },
  ],
};

const sceneCombat = {
  id: 'scene-combat',
  steps: [
    {
      anchor: TUT.SCENE_STRIP,
      title: 'Initiative',
      body: 'The order of the fight, with the hit points of each monster. Each member of a group takes its own turn on the group initiative; the one acting is highlighted. Tap anyone to look at them. The three small dots (blue action, green bonus action, yellow reaction) glow while someone still has them this round and go dark once used. Groups that are not in the fight yet wait at the end, with Join combat.',
      placement: 'bottom',
    },
    {
      anchor: TUT.SCENE_TURN_CARDS,
      title: 'Who you are looking at',
      body: 'The round buttons are the turn of a monster: action, bonus action, reaction and, for some, legendary actions. Each opens what it can do, from Multiattack to Dash. A player has the same buttons, plus one for anything else: each one logs what they did, with the targets, their AC and hit points, the save and the damage. Looking at someone else does not change the turn: Back to brings you to whose turn it is. On a phone, swipe sideways to go to the next or the previous one.',
      placement: 'top',
    },
    {
      anchor: TUT.SCENE_TURN_POD,
      title: 'Next turn',
      body: 'Next turn passes the turn to the next one, member by member in a group: recharges roll, legendary actions, reactions and movement come back. The round sits beside it, and the arrow before the round goes back one turn. End combat (the flag) gives a summary of who fell, the XP and the hit points of the NPCs.',
      placement: 'auto',
    },
    {
      anchor: TUT.COMBAT_HISTORY,
      title: 'History',
      body: 'Every roll and every turn of the fight, with undo and redo. All shows the whole fight; the last name shows only what the creature you are looking at did and what was done to it.',
      placement: 'auto',
      optional: true,
    },
  ],
};

const creaturePlay = {
  id: 'creature-play',
  steps: [
    {
      anchor: TUT.CREATURE_TILES,
      title: 'A monster in play',
      body: 'Tap a number to use it: the hit points take damage and healing, the initiative rolls, the armor class and the abilities turn over. The size under the name opens it to scale. A group shows each member above; what you do goes to the one you picked.',
      placement: 'bottom',
    },
    {
      anchor: TUT.CREATURE_ACTIONS,
      title: 'Actions',
      body: 'Attack rolls to hit, and its card has Roll damage; the damage card has Apply to, which takes the hit points of the targets. Use spends a recharge or a use per day. Tap a name to read it in a window; the full stat block is in the menu.',
      placement: 'top',
    },
  ],
};

const creatureEdit = {
  id: 'creature-edit',
  steps: [
    {
      anchor: TUT.CREATURE_EDIT,
      title: 'Editing a stat block',
      body: 'This is the sheet you play with: tap a number to change it, and Edit on an action or a trait. Changing a score or the challenge rating shows what else follows it. Your changes stay apart from the game data, and a monster\'s changes apply in every scene of the adventure.',
      placement: 'bottom',
    },
  ],
};

const sessionPlayer = {
  id: 'session-player',
  steps: [
    {
      anchor: TUT.SESSION_STRIP,
      title: 'You are at the table',
      body: 'Green means connected: the DM sees your hit points, AC, conditions and rolls. If it drops, keep playing, and what you did reaches them when it is back.',
      placement: 'bottom',
    },
    {
      anchor: TUT.PLAY_HISTORY,
      title: 'The table chat',
      body: 'At a table the history becomes the chat: what everyone rolls and does, the pictures they show, and a field to write to the table. Talk shows only the messages and pictures.',
      placement: 'auto',
      optional: true,
    },
  ],
};

const sessionOrder = {
  id: 'session-order',
  steps: [
    {
      anchor: TUT.SESSION_ORDER,
      title: 'The order of the fight',
      body: 'Who acts now, the last thing that happened, and everyone in order with what you can know about them. On a phone, tap the top line to open the list. When you attack, choose the target: whether it hit comes back to you.',
      placement: 'bottom',
    },
  ],
};

const sessionHost = {
  id: 'session-host',
  steps: [
    {
      anchor: TUT.TABLE,
      title: 'Your session is on',
      body: {
        desktop: 'The number is how many players are connected. Click it for the QR code; who arrives late asks to join, and you accept from any screen. Keep FlyBy open on this device: everyone is connected to it.',
        mobile: 'This button is green while the session is open. Tap it for the QR code; who arrives late asks to join, and you accept from any screen. Keep FlyBy open on this phone: everyone is connected to it.',
      },
      placement: 'bottom',
    },
  ],
};

const sessionScene = {
  id: 'session-scene',
  steps: [
    {
      anchor: TUT.SCENE_CAST,
      title: 'Players in the scene',
      body: 'A connected player shows the hit points and AC of their own sheet. Tap them to send damage, healing, a condition or a save. What they do on their phone opens a card here, ready to apply.',
      placement: 'top',
    },
  ],
};

export const TOURS = {
  selector,
  'selector-view': selectorView,
  sheet,
  'tab-species': tabSpecies,
  'tab-background': tabBackground,
  'tab-class': tabClass,
  'tab-inventory': tabInventory,
  'tab-spellbook': tabSpellbook,
  'tab-biography': tabBiography,
  'play-start': playStart,
  'play-tab-actions': playTabActions,
  'play-tab-features': playTabFeatures,
  'play-tab-spells': playTabSpells,
  'play-tab-inventory': playTabInventory,
  'play-tab-story': playTabStory,
  'play-combat': playCombat,
  'play-summons': playSummons,
  'play-form': playForm,
  campaign,
  adventure,
  'scene-build': sceneBuild,
  'scene-play': scenePlay,
  'scene-combat': sceneCombat,
  'creature-play': creaturePlay,
  'creature-edit': creatureEdit,
  'session-player': sessionPlayer,
  'session-order': sessionOrder,
  'session-host': sessionHost,
  'session-scene': sessionScene,
};

export const ALL_TOUR_IDS = Object.keys(TOURS);

export function getTour(id) {
  return TOURS[id] ?? null;
}
