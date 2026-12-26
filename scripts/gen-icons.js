// =============================================================================
// gen-icons: gera src/components/common/iconsData.js (npm run gen:icons)
// =============================================================================
// O QUE FAZ
//   Extrai só os ícones que o app usa (o registro ICONS abaixo) dos conjuntos
//   Iconify instalados como devDependency: game-icons.net (CC BY 3.0) para os
//   temáticos e Lucide (ISC) para os de interface. Grava o SVG de cada um e,
//   para os do game-icons, o AUTOR, que o crédito pede ícone a ícone e que o
//   pacote Iconify não traz: ele vem da árvore do repositório oficial
//   (game-icons/icons), onde cada autor é uma pasta. A SAÍDA é commitada.
//
// FUNÇÕES
//   authorsOf(): nome do ícone -> pasta do autor, pela API do GitHub (uma
//     chamada).
//   authorName(folder): o nome de exibição de um autor.
//   main(): lê, monta e grava.
//
// DECISÕES E ARMADILHAS
//   - Ícone novo: uma linha em ICONS (`nome: 'game:<ícone>'` ou
//     `'lucide:<ícone>'`) e rodar o gerador; o nome à esquerda é o que o app usa
//     (`<Icon name="..." />`), então trocar o desenho não muda nenhum componente.
//   - A API do GitHub só é chamada aqui, no desenvolvimento: o app não busca nada.
//   - 63 nomes se repetem entre pastas do repositório; a pasta `badges` não é um
//     autor e perde para a outra. Ícone sem autor encontrado FALHA o gerador, para
//     nunca publicar um crédito incompleto.
//   - O cabeçalho do arquivo gerado já segue o modelo de comentários (DDL-0090).
// -----------------------------------------------------------------------------

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'src', 'components', 'common', 'iconsData.js');
const TREE = 'https://api.github.com/repos/game-icons/icons/git/trees/master?recursive=1';

const ICONS = {
  close: 'lucide:x',
  info: 'lucide:info',
  lock: 'lucide:lock',
  chevron: 'lucide:chevron-down',
  chevronUp: 'lucide:chevron-up',
  chevronLeft: 'lucide:chevron-left',
  chevronRight: 'lucide:chevron-right',
  plus: 'lucide:plus',
  minus: 'lucide:minus',
  sort: 'lucide:arrow-up-down',
  menu: 'lucide:menu',
  more: 'lucide:ellipsis-vertical',
  check: 'lucide:check',
  swap: 'lucide:arrow-left-right',
  flipCard: 'lucide:repeat-2',
  down: 'lucide:arrow-down',
  up: 'lucide:arrow-up',
  fullscreen: 'lucide:maximize-2',
  search: 'lucide:search',
  external: 'lucide:external-link',
  cart: 'lucide:shopping-cart',
  addImage: 'lucide:image-plus',
  idea: 'lucide:lightbulb',
  light: 'lucide:sun',
  focus: 'lucide:crosshair',
  undo: 'lucide:undo-2',
  redo: 'lucide:redo-2',
  refresh: 'lucide:refresh-cw',
  trash: 'lucide:trash',
  econAction: 'lucide:circle',
  econBonus: 'lucide:triangle',
  econReaction: 'lucide:zap',
  nextTurn: 'lucide:skip-forward',
  endCombat: 'lucide:flag',
  history: 'lucide:scroll-text',
  edit: 'lucide:pencil',
  glossary: 'lucide:book-open',
  session: 'lucide:radio',
  qr: 'lucide:qr-code',
  importFile: 'lucide:file-up',
  nextScene: 'lucide:chevrons-right',
  settings: 'lucide:settings',
  help: 'lucide:circle-question-mark',
  appearance: 'lucide:palette',
  person: 'lucide:user-cog',
  gameData: 'lucide:database',
  experimental: 'lucide:flask-conical',

  dice: 'game:dice-twenty-faces-twenty',
  guide: 'game:compass',
  proficiency: 'game:skills',
  portrait: 'game:cowled',
  sparkles: 'game:sparkles',
  condition: 'game:knockout',
  condBlinded: 'game:blindfold',
  condCharmed: 'game:charm',
  condDeafened: 'game:hearing-disabled',
  condExhaustion: 'game:tired-eye',
  condFrightened: 'game:terror',
  condGrappled: 'game:grab',
  condIncapacitated: 'game:knocked-out-stars',
  condInvisible: 'game:invisible',
  condParalyzed: 'game:internal-injury',
  condPetrified: 'game:stone-bust',
  condPoisoned: 'game:poison-bottle',
  condProne: 'game:falling',
  condRestrained: 'game:manacles',
  condStunned: 'game:star-swirl',
  condUnconscious: 'game:sleepy',
  concentration: 'game:meditation',
  effect: 'game:aura',
  heal: 'game:heart-plus',
  hurt: 'game:broken-heart',
  hitDice: 'game:rolling-dices',
  stepAbilities: 'game:biceps',
  stepBoosts: 'game:upgrade',
  stepGear: 'game:knapsack',
  stepStory: 'game:scroll-quill',
  stepAlignment: 'game:scales',
  stepFeatures: 'game:star-swirl',
  stepCantrips: 'game:magic-swirl',
  stepSpells: 'game:spell-book',
  move: 'game:footprint',
  armorClass: 'game:checked-shield',
  dash: 'game:sprint',

  itemAll: 'game:chest',
  itemWeapon: 'game:crossed-swords',
  itemArmor: 'game:breastplate',
  itemFocus: 'game:crystal-ball',
  itemAmmo: 'game:quiver',
  itemTool: 'game:toolbox',
  itemInstrument: 'game:lyre',
  itemGear: 'game:knapsack',
  itemFood: 'game:meat',
  itemWondrous: 'game:magic-swirl',
  itemRing: 'game:diamond-ring',
  itemWand: 'game:fairy-wand',
  itemRod: 'game:wizard-staff',
  itemPotion: 'game:round-potion',
  itemScroll: 'game:scroll-unfurled',
  itemTreasure: 'game:cut-diamond',
  itemOther: 'game:uncertainty',

  originClass: 'game:spell-book',
  originSpecies: 'game:dna2',
  originFeat: 'game:laurel-crown',

  classArtificer: 'game:tinker',
  classBarbarian: 'game:barbarian',
  classBard: 'game:lyre',
  classCleric: 'game:holy-symbol',
  classDruid: 'game:oak-leaf',
  classFighter: 'game:swords-emblem',
  classMonk: 'game:meditation',
  classPaladin: 'game:templar-shield',
  classRanger: 'game:bow-arrow',
  classRogue: 'game:hooded-assassin',
  classSorcerer: 'game:fire-ray',
  classWarlock: 'game:warlock-eye',
  classWizard: 'game:wizard-face',

  creatureAberration: 'game:eyestalk',
  creatureBeast: 'game:wolf-head',
  creatureCelestial: 'game:angel-wings',
  creatureConstruct: 'game:rock-golem',
  creatureDragon: 'game:dragon-head',
  creatureElemental: 'game:fluffy-flame',
  creatureFey: 'game:fairy',
  creatureFiend: 'game:imp-laugh',
  creatureGiant: 'game:ogre',
  creatureHumanoid: 'game:hooded-figure',
  creatureMonstrosity: 'game:minotaur',
  creatureOoze: 'game:slime',
  creaturePlant: 'game:carnivorous-plant',
  creatureUndead: 'game:shambling-zombie',

  viewList: 'lucide:list',
  viewCards: 'lucide:gallery-horizontal',
  viewGrid: 'lucide:layout-grid',
  play: 'lucide:play',
  build: 'lucide:scroll-text',
  group: 'lucide:layers',
  filter: 'lucide:sliders-horizontal',

  schoolAbjuration: 'game:magic-shield',
  schoolConjuration: 'game:magic-portal',
  schoolDivination: 'game:third-eye',
  schoolEnchantment: 'game:charm',
  schoolEvocation: 'game:fireball',
  schoolIllusion: 'game:drama-masks',
  schoolNecromancy: 'game:death-skull',
  schoolTransmutation: 'game:cycle',
  schoolPsionic: 'game:brain',

  abilityStr: 'game:biceps',
  abilityDex: 'game:running-ninja',
  abilityCon: 'game:heart-organ',
  abilityInt: 'game:brain',
  abilityWis: 'game:owl',
  abilityCha: 'game:public-speaker',

  traitPersonality: 'game:duality-mask',
  traitIdeals: 'game:justice-star',
  traitBonds: 'game:linked-rings',
  traitFlaws: 'game:cracked-mask',
  featCrown: 'game:laurel-crown',
  featAttack: 'game:crossed-swords',
  featCrit: 'game:bullseye',
  featRage: 'game:enrage',
  featFist: 'game:fist',
  featAura: 'game:aura',
  featCompanion: 'game:paw',
  featHoly: 'game:holy-symbol',
  featDagger: 'game:plain-dagger',
  featFire: 'game:flame',
  featCold: 'game:snowflake-2',
  featStorm: 'game:heavy-lightning',
  featSun: 'game:sun',
  featPoison: 'game:poison-bottle',
  featMind: 'game:psychic-waves',
  featForm: 'game:wolf-head',
  featWings: 'game:feathered-wing',
  featTeleport: 'game:teleport',
  featHidden: 'game:hood',
  featEye: 'game:semi-closed-eye',
  featDeath: 'game:broken-skull',
  featRest: 'game:night-sleep',
  featBow: 'game:bow-arrow',
  featTalk: 'game:talk',

  drawCards: 'game:card-draw',
  notes: 'lucide:notebook-pen',
};

const AUTHOR_NAMES = { 'caro-asercion': 'Caro Asercion', darkzaitzev: 'DarkZaitzev', sbed: 'Sbed' };

/** Nome do ícone -> pasta do autor, pela árvore do repositório do game-icons. */
async function authorsOf() {
  const res = await fetch(TREE, { headers: { 'User-Agent': 'flyby-gen-icons' } });
  if (!res.ok) throw new Error(`API do GitHub respondeu ${res.status}`);
  const { tree } = await res.json();
  const by = {};
  for (const { path } of tree) {
    if (!path.endsWith('.svg')) continue;
    const parts = path.split('/');
    const name = parts[parts.length - 1].slice(0, -4);
    if (by[name] && parts[0] === 'badges') continue;
    by[name] = parts[0];
  }
  return by;
}

/** O nome de exibição de um autor (a pasta, capitalizada). */
function authorName(folder) {
  return AUTHOR_NAMES[folder] ?? folder.charAt(0).toUpperCase() + folder.slice(1);
}

async function main() {
  const sets = {
    game: JSON.parse(readFileSync(join(ROOT, 'node_modules/@iconify-json/game-icons/icons.json'), 'utf8')),
    lucide: JSON.parse(readFileSync(join(ROOT, 'node_modules/@iconify-json/lucide/icons.json'), 'utf8')),
  };
  const authors = await authorsOf();
  const icons = {};
  const credits = {};
  for (const [name, ref] of Object.entries(ICONS)) {
    const [setKey, iconName] = ref.split(':');
    const set = sets[setKey];
    const icon = set.icons[iconName];
    if (!icon) throw new Error(`Ícone inexistente: ${ref}`);
    const w = icon.width ?? set.width;
    const h = icon.height ?? set.height;
    icons[name] = { viewBox: `0 0 ${w} ${h}`, body: icon.body };
    if (setKey === 'game') {
      const folder = authors[iconName];
      if (!folder) throw new Error(`Sem autor no repositório do game-icons: ${iconName}`);
      (credits[authorName(folder)] ??= []).push(iconName);
    }
  }
  const header = `// =============================================================================
// iconsData: os ícones do app, GERADO por scripts/gen-icons.js (npm run gen:icons)
// =============================================================================
// O QUE FAZ
//   ICONS: nome usado no app -> { viewBox, body } (o SVG interno, em currentColor).
//   ICON_CREDITS: os autores dos ícones do game-icons.net (CC BY 3.0) com os
//   ícones de cada um, para a página About. Os de interface são do Lucide (ISC).
//
// DECISÕES E ARMADILHAS
//   - Não editar à mão: mudar o registro no gerador e rodar de novo.
// -----------------------------------------------------------------------------
`;
  const sortedCredits = Object.keys(credits)
    .sort()
    .map((author) => ({ author, icons: credits[author].sort() }));
  const out = `${header}
export const ICONS = ${JSON.stringify(icons, null, 2)};

export const ICON_CREDITS = ${JSON.stringify(sortedCredits, null, 2)};
`;
  writeFileSync(OUT, out);
  console.log(`${Object.keys(icons).length} ícones; ${sortedCredits.length} autores do game-icons.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
