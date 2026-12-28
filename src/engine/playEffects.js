// =============================================================================
// playEffects: condições, modificadores e efeitos que mexem nas rolagens
// =============================================================================
// O QUE FAZ
//   As três camadas de modificador do play mode:
//   (1) as CONDIÇÕES, com o efeito mecânico do texto do XPHB (CONDITIONS);
//   (2) os modificadores MANUAIS do mestre ou de uma magia que o registro não
//   conhece ("-2 em tudo nesta cena"); (3) os efeitos CURADOS de feature e de
//   magia (Rage, Bless, Hunter's Mark), mais os "riders" de dano sempre
//   disponíveis (Sneak Attack) e as passivas (Improved Critical, Reliable
//   Talent). Para cada rolagem, rollEffects lista o que se aplica, com a origem,
//   e applyEffects soma o que o jogador deixou ligado.
//
// FUNÇÕES
//   healDiceMaxed(state): um efeito ligado põe no máximo os dados de toda cura que o personagem
//     recebe (`healMax`, o Gift of the Ever-Living Ones).
//   Registro
//     conditionList(state): as condições ativas, com as incluídas (Paralyzed
//       inclui Incapacitated), e o nível da exaustão.
//     conditionLines(condition, level, levels): o que uma condição faz, uma linha por regra.
//     STARVING, airless(exhaustion, was, level): as que seguram a Exhaustion no descanso, e a Exhaustion que a falta de ar dá e devolve.
//     conditionId(name), conditionName(id): a chave de uma condição, status ou
//       doença no estado, e o nome dela de volta.
//   Rolagens
//     rollEffects(state, catalog, roll): o que se aplica a uma rolagem.
//     conditionEffects(state, roll, opts): só as condições (a primeira parte do rollEffects), que a
//       cena do mestre usa sobre os nomes do membro (com a exaustão).
//     modifierEffects(state, roll): só os modificadores (a segunda parte), que a cena usa nos
//       efeitos com mecânica de um monstro.
//     applyEffects(effects, enabledIds): vantagem, desvantagem, partes, piso,
//       limiar de crítico, falha automática e gastos do que ficou ligado; `oncePerCast`, os ids
//       do que vale numa rolagem de dano por lançamento.
//     castOnceEffects(effects, used): numa magia de várias rolagens (os grupos do Magic Missile, os
//       meteoros), o extra "one damage roll of that spell" já usado sai desligado com a nota.
//     matches(targets, roll): um efeito de modificador vale para esta rolagem?
//   Ficha
//     effectiveDefenses(catalog, state): defesas com Rage, Petrified e afins (resistência e imunidade de um
//       modificador: o Tasha's Otherworldly Guise).
//     attackRollContext(attack, kind, catalog): o contexto de rolagem de um ataque (acerto ou dano); no dano,
//       as mãos da arma (`hands`), a empunhadura padrão (`grip`), e a escola e a classe da magia.
//     defaultGrip(attack, catalog): a empunhadura padrão: duas mãos só se a arma pede, ou a Lance sem escudo
//       na mão (montado, uma mão, com escudo); um efeito com `grip` (o Dueling, o Great Weapon Fighting na
//       versátil e na Lance) começa ligado só nessa empunhadura.
//     fixedRollBonus(state, catalog, roll): os efeitos ligados que são número fixo; a lista
//       de ataques soma (o arco do ranger com Archery dizia +7, e o diálogo rolava +9).
//     woundedEffects(attack), effectsByAim(effects, aim, keys): o dado do alvo ferido (Toll the Dead), e o que entra pelos
//       alvos da mesa: a ferida que o jogador já vê decide sozinha.
//     DAMAGE_TYPES: os 13 tipos de dano (o Petrified e o tipo opcional do Hurt).
//     spellMarks(spell): o que se pergunta ao lançar uma magia que marca um alvo (Hex, Hunter's Mark, Bestow Curse), ou null; o alvo
//       fica em `mark` ({ key, name }) no modificador, e os efeitos dele com `onMark` seguem o alvo da rolagem.
//     effectiveAc(catalog, state), effectiveSpeed(catalog, state): CA e
//       deslocamento com condições e modificadores.
//     effectiveSpeeds(catalog, state): cada deslocamento (voo, natação...) com as
//       mesmas regras; o bônus de modificador vale só a pé.
//     effectiveSenses(senses, state): os sentidos da ficha com os dos efeitos ativos (a magia Darkvision dá 150
//       pés; o maior de cada sentido fica).
//     conditionWards(state, catalog): as condições a que a ficha é imune agora, e por quê; auraOf(state, catalog): a aura do paladino como os
//       aliados a recebem; auraEffects(catalog, roll): a deles numa salvaguarda daqui (`catalog.allyAuras`).
//     spellGiftOf(spell): o efeito da magia vale em outros? (engine/gifts)
//   Modificadores
//     makeModifier(fields): um modificador com id.
//     spellEffectChoice(spell, catalog), spellEffectReplacesRoll(spell): a escolha do lançamento e se o
//       efeito curado toma o lugar da rolagem da magia; speedTimes(state): o multiplicador do Haste.
//     curseNote(choice): o que o Bestow Curse faz ao alvo, em palavras.
//     typeOptions(types), labelOf(options, value), named(name, picked): as opções da escolha de tipo de dano, o
//       rótulo de uma escolha e o nome do efeito com ela (sem escolha ainda, só o nome da magia).
//     featureModifier(action, catalog), spellModifier(spell, catalog): o efeito
//       curado de uma feature usada ou de uma magia lançada, ou null.
//     sourceModifier(name): o efeito curado de uma magia lançada por OUTRO (o Add
//       effect do card), sem ligação com a concentração do personagem, ou null.
//     endConcentrationOps(state): termina a concentração e o que dependia dela (os
//       efeitos e, os summons ligados a ela, a
//       forma de uma magia de concentração, com os PV temporários dela).
//     restModifierOps(state, period): o que um descanso tira (o efeito `longRest` de feature, o Hex
//       Warrior e o Blessing of the Forge, só sai no longo).
//     incapacitatedOps(state): o que ficar incapacitado termina. longest(state, id, until): o prazo que fica quando a condição já estava ligada.
//     conditionEvent(args), modifierEvent(args), removeModifierEvent(args): os
//       eventos.
//
// DECISÕES E ARMADILHAS
//   Condições (texto do XPHB, conditionsdiseases.json)
//   - CONDITIONS guarda o efeito de cada condição: `attack`/`check`/
//     `initiative` ('adv' ou 'dis'), `autoFail` e `saveDis` por atributo,
//     `speedZero`, `resistAll`, `includes` (as condições que ela traz junto),
//     `conditional` (quando vale) e `notes` (o que vale para quem ataca).
//   - Só entra o que mexe numa rolagem ou número DO PRÓPRIO personagem; o que é
//     sobre quem ataca ("ataques contra você têm vantagem") fica como LEMBRETE.
//   - Frightened e Grappled são CONDICIONAIS (a fonte à vista, o alvo que não é
//     quem agarra): entram ligados, mas o diálogo os mostra para desligar.
//   - Exaustão: -2 por nível em todo teste de d20 (ataque, teste, save, morte,
//     concentração, iniciativa) e -5 pés por nível; nível 6 é a morte (lembrete).
//   - Incapacitated quebra a concentração e a Rage NO MESMO evento que o aplica.
//   - Petrified: resistência a todo dano (`resistAll`).
//   - Burning, Suffocation, Dehydration e Malnutrition são perigos do ambiente (trapshazards), e não condições do livro: ficam aqui porque estão NUMA
//     criatura, e assim ganham o pedido do mestre, a etiqueta e a linha da ficha. O nível de Suffocation menos 1 é a Exhaustion que ela deu.
//   - Status e doença (Surprised, Sewer Plague) também são condições no estado:
//    a chave é o NOME em minúsculas (conditionId), e o que não está
//     em CONDITIONS só aparece, sem mexer em rolagem. A concentração é a exceção:
//     tem o campo próprio `concentration`, e a tela a mostra entre as condições.
//   - Efeito de OUTRO jogador (sourceModifier): o mesmo registro SPELL_EFFECTS
//     pelo nome, com `source` de magia (some no descanso), sem `concentration`:
//     a concentração é de quem lançou, e tirar o efeito é à mão.
//   Modificador (o `modifiers[]` do estado de jogo)
//   - `{ id, label, source, duration, concentration?, endsOnIncapacitated?,
//     effects: [{ targets, formula?, mode?, when?, optional? }], resist?, ac?,
//     speed? }`. Alvos: 'attack', 'save', 'check', 'damage', 'initiative',
//     'save:<atributo>', 'check:<atributo>', 'skill:<perícia>'. `when` restringe
//     o dano: 'strAttack' (Rage), 'weaponAttack', 'heldWeapon' (sem o Unarmed Strike: Divine Favor) ou 'attackRoll' (Hex);
//     `melee`, só corpo a corpo. `optional`
//     começa DESLIGADO no diálogo (um rider por alvo marcado).
//   - Duração: 'manual' (até remover), 'shortRest' e 'longRest' (o descanso
//     tira). Efeito de feature e de magia sem concentração some em qualquer
//     descanso; o de concentração some quando ela termina (endConcentrationOps).
//   Registros curados (texto do XPHB)
//   - FEATURE_EFFECTS: Rage (resistência a contundente, perfurante e cortante;
//     vantagem em testes e saves de FOR; dano extra da escala em ataque com FOR;
//     termina incapacitado; em combate dura no máximo 10 minutos, `maxRounds`) e
//     Dodge (vantagem em saves de DES, e a nota "ataques contra você têm
//     desvantagem", que é do atacante: até o começo do seu próximo turno, 1 rodada).
//   - A Rage soma a resistência do Primordial Bond (Path of the Elements, nível 10: frio, fogo e
//     raio) quando o catálogo tem a feature.
//   - FEATURE_EFFECTS 'action:starry-form': o Use da Starry Form liga o modificador da
//     forma: a resistência do Full of Stars, o piso 10 do Dragon como opção na rolagem (um
//     efeito de modificador aceita `d20Min`), o voo do Twinkling Constellations e o resto como nota.
//   - Os autobuffs de magia em SPELL_EFFECTS, uma linha por frase do texto: `make(catalog, ctx)` recebe o
//     círculo, a origem e a escolha do lançamento (`choice`: a perícia do Guidance, o atributo do Enhance Ability, o tipo
//     do Protection from Energy, Enlarge ou Reduce); campos novos do modificador: `acMin` (Barkskin: a CA não fica abaixo
//     de 17), `speedTimes` (Haste dobra todo deslocamento) e `hpMax` (Aid: o máximo e o atual sobem; ao sair, o dano
//     baixa o mesmo tanto, então o atual só cai se passar do máximo novo, playState). `rolls` marca a magia que continua
//     com a rolagem dela (Fire Shield, as Investitures, Tenser's Transformation): o efeito entra e o dano não some.
//   - `turnTemp` (Heroism, lido no nextTurnEvent) e `deathWard` (Death Ward, lido no damageOutcome).
//   - As magias com dado na prosa e nenhum caminho no jogo. Gift of Alacrity ("add 1d8 to its initiative
//     rolls") e Zone of Amicability ("treat a d20 roll of 9 or lower as a 10" ao influenciar uma criatura na área: as
//     perícias de influência, opcional) viram efeito; o resto é efeito em outra criatura ou rolagem que o texto não
//     soma ao personagem.
//   - O checkup das invocações. Cloak of Flies liga vantagem no Intimidation e desvantagem nas outras
//     perícias de CAR, com o dano da aura na nota; Mage Armor (SPELL_EFFECTS, a Armor of Shadows) põe `acBase` 13:
//     effectiveAc troca a base sem armadura (a do acBreakdown) por 13 + DES se for maior, e nada com armadura.
//   - Dispersion (resistência a todo dano e voo 40 até o fim do próximo turno) e Holy Deliverance (a cura
//     de CAR + PB do aliado Bloodied na aura, como nota com o número) ligam no Use.
//   - PROSE_OWNED: a feature cuja prosa um efeito curado já carrega; o piso do Dragon ("a roll of 9 or lower on
//     the d20") passou a ser lido pela prosa e repetiria o da Starry Form.
//   - FEATURE_EFFECTS das formas: Rage of the Gods, Ghost Walk, Djinni's Escape, Shadowform,
//     Form of Dread e Wrath of the Wild ligam no Use (a activity, ou o "Use" do registro e do Channel Divinity) as
//     resistências, a CA, o voo (`speeds` do modificador: um número ou 'walk', o maior vence em
//     effectiveSpeeds) e as notas; o 1d6 do Void Empowerment é efeito opcional só no dano de magia com espaço
//     psíquico ou necrótico (`when: 'slotSpell'`, `types`).
//   - FEATURE_EFFECTS 'action:defensive-duelist': a reação do talento liga +PB na CA por uma rodada;
//     o export já levava o efeito, e o jogo só registrava o uso.
//   - FEATURE_EFFECTS das runas do Rune Knight: o Use do Frost Rune liga +2 nos
//     testes e salvaguardas de FOR e CON por 10 minutos, o do Hill Rune a resistência a contundente,
//     perfurante e cortante por 1 minuto, o do Storm Rune o estado profético como nota. No ator esses
//     efeitos saem desligados (INVOKED_EFFECTS em engine/foundryItems): antes valiam o tempo todo.
//   - SPELL_EFFECTS: Bless (+1d4 em ataques e saves), Shield of Faith (+2 CA),
//     Divine Favor (+1d4 radiante com arma), Hunter's Mark (+1d6 de força no alvo
//     marcado; 1d10 com o Foe Slayer do catálogo), Hex (+1d6 necrótico no alvo amaldiçoado). `self` diz se a magia é
//     só em si mesmo; senão a tela pergunta.
//   - RIDERS: os extras das features (Sneak Attack, Brutal Strike, Divine Strike,
//     Peerless Skill...) moram em engine/playFeatureRolls.js; o que gasta
//     um pool leva `spend`, e applyEffects devolve os `spends` ligados.
//   - A vantagem que só a prosa declara (Fey Ancestry, Brave) vem de
//     engine/playProseEffects; a feature com FEATURE_EFFECTS (a Rage) fica fora
//     dela pela chave da ação, e o Bloodied e a Rage ativa vão pelo estado.
//   - PASSIVES (pelo nome da feature no catálogo): Improved Critical (19),
//     Superior Critical (18), Reliable Talent (piso 10 nos testes com
//     proficiência), Indomitable Might (o TOTAL de teste e salvaguarda de FOR não fica abaixo
//     do valor de FOR, `totalMin`).
// -----------------------------------------------------------------------------

import { makeId } from '../schema/character';
import { rollFormula } from './dice';
import { makeEvent, hpView } from './playState';
import { revertOps } from './playForms';
import { featureRiders } from './playFeatureRolls';
import { bridgedEffects } from './playActorEffects';
import { proseEffects } from './playProseEffects';
import { SKILL_NAME_TO_CODE } from './classData';
import { later } from './until';

/** Os 13 tipos de dano do XPHB, em ordem alfabética. */
export const DAMAGE_TYPES = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];

export const CONDITIONS = {
  blinded: { name: 'Blinded', attack: 'dis', notes: ['Auto-fail checks that need sight', 'Attacks against you have Advantage'] },
  charmed: { name: 'Charmed', notes: ["Can't attack the charmer", 'The charmer has Advantage on social checks against you'] },
  deafened: { name: 'Deafened', notes: ['Auto-fail checks that need hearing'] },
  exhaustion: { name: 'Exhaustion', levels: 6, notes: ['You die at level 6'] },
  frightened: { name: 'Frightened', attack: 'dis', check: 'dis', conditional: 'while the source of fear is in sight', notes: ["Can't move closer to the source"] },
  grappled: { name: 'Grappled', attack: 'dis', speedZero: true, conditional: 'against targets other than the grappler' },
  incapacitated: { name: 'Incapacitated', initiative: 'dis', breaksConcentration: true, notes: ["No Actions, Bonus Actions or Reactions; can't speak"] },
  invisible: { name: 'Invisible', attack: 'adv', initiative: 'adv', notes: ['Attacks against you have Disadvantage'] },
  paralyzed: { name: 'Paralyzed', includes: ['incapacitated'], speedZero: true, autoFail: ['str', 'dex'], notes: ['Hits from within 5 feet are critical'] },
  petrified: { name: 'Petrified', includes: ['incapacitated'], speedZero: true, autoFail: ['str', 'dex'], resistAll: true },
  poisoned: { name: 'Poisoned', attack: 'dis', check: 'dis' },
  prone: { name: 'Prone', attack: 'dis', notes: ['Attacks from within 5 feet have Advantage against you', 'You can only crawl, and each foot costs 1 extra foot'] },
  restrained: { name: 'Restrained', attack: 'dis', speedZero: true, saveDis: ['dex'], notes: ['Attacks against you have Advantage'] },
  stunned: { name: 'Stunned', includes: ['incapacitated'], autoFail: ['str', 'dex'], notes: ['Attacks against you have Advantage'] },
  unconscious: { name: 'Unconscious', includes: ['incapacitated', 'prone'], speedZero: true, autoFail: ['str', 'dex'], notes: ['Hits from within 5 feet are critical'] },
  burning: { name: 'Burning', notes: ['1d4 Fire damage at the start of each turn', 'An action puts it out: Prone, rolling on the ground. Water puts it out too'] },
  suffocation: { name: 'Suffocation', notes: ['+1 Exhaustion at the end of each turn with no air', 'Breathing again takes back the Exhaustion it gave'] },
  dehydration: { name: 'Dehydration', notes: ["Its Exhaustion stays until you drink a full day's water"] },
  malnutrition: { name: 'Malnutrition', notes: ["Its Exhaustion stays until you eat a full day's food"] },
};

/** As duas que seguram a Exhaustion num descanso longo. */
export const STARVING = ['dehydration', 'malnutrition'];

/** A Exhaustion depois de o nível de Suffocation mudar: o nível menos 1 é quanto ela já deu. */
export const airless = (exhaustion, was, level) => Math.min(6, Math.max(0, exhaustion + Math.max(level - 1, 0) - Math.max(was - 1, 0)));

/** Features cuja prosa um efeito curado já carrega: o leitor da prosa não as repete (o piso do Dragon está na Starry Form). */
const PROSE_OWNED = ['dragon'];

const FEATURE_EFFECTS = {
  'action:uncanny-dodge': () => ({ label: 'Uncanny Dodge', source: 'feature', duration: 'manual', maxRounds: 1, halveNext: true, notes: ['The next damage you take is halved, rounded down'] }),
  'action:starry-form': (catalog) => {
    const has = (n) => (catalog?.features ?? []).includes(n);
    return {
      label: 'Starry Form',
      source: 'feature',
      duration: 'manual',
      maxRounds: 100,
      endsOnIncapacitated: true,
      ...(has('full of stars') ? { resist: ['bludgeoning', 'piercing', 'slashing'] } : {}),
      notes: [
        'Archer: the Archer attack on the Features tab; Chalice: its Use after a healing spell with a slot',
        'Dragon: a d20 of 9 or lower counts as 10 on Intelligence and Wisdom checks and on Constitution saves to keep Concentration (an option in those rolls)',
        ...(has('twinkling constellations') ? ['Dragon: Fly Speed 20 feet, can hover; change the constellation at the start of each turn'] : []),
      ],
      effects: [{ targets: ['check:int', 'check:wis', 'save:con'], d20Min: 10, optional: true, label: 'Starry Form: Dragon' }],
    };
  },
  'action:frost-rune': () => ({
    label: 'Frost Rune',
    source: 'feature',
    duration: 'manual',
    maxRounds: 100,
    effects: [{ targets: ['check:str', 'save:str', 'check:con', 'save:con'], formula: '2', label: 'Frost Rune' }],
  }),
  'action:hill-rune': () => ({ label: 'Hill Rune', source: 'feature', duration: 'manual', maxRounds: 10, resist: ['bludgeoning', 'piercing', 'slashing'], effects: [] }),
  'action:storm-rune': () => ({
    label: 'Storm Rune',
    source: 'feature',
    duration: 'manual',
    maxRounds: 10,
    endsOnIncapacitated: true,
    notes: ['prophetic state: a Reaction gives Advantage or Disadvantage to an attack roll, save or check you can see within 60 feet'],
    effects: [],
  }),
  'action:rage': (catalog) => ({
    label: 'Rage',
    source: 'feature',
    duration: 'manual',
    endsOnIncapacitated: true,
    maxRounds: 100,
    resist: ['bludgeoning', 'piercing', 'slashing', ...((catalog.features ?? []).includes('primordial bond') ? ['cold', 'fire', 'lightning'] : [])],
    effects: [
      { targets: ['damage'], formula: catalog.rollData?.['scale.barbarian.rage-damage'] != null ? '@scale.barbarian.rage-damage' : '2', when: 'strAttack', label: 'Rage damage' },
      { targets: ['check:str', 'save:str'], mode: 'advantage', label: 'Rage' },
    ],
  }),

  'action:rage-of-the-gods': () => ({
    label: 'Rage of the Gods',
    source: 'feature',
    duration: 'manual',
    maxRounds: 10,
    resist: ['necrotic', 'psychic', 'radiant'],
    speeds: { fly: 'walk' },
    notes: ['Can hover; ends at 0 Hit Points', 'Revivification: a Reaction and a Rage use set a creature within 30 feet that would drop to 0 Hit Points to your Barbarian level in Hit Points'],
    effects: [],
  }),
  'action:ghost-walk': () => ({
    label: 'Ghost Walk',
    source: 'feature',
    duration: 'manual',
    maxRounds: 100,
    speeds: { fly: 10 },
    notes: ['Can hover', 'Attack rolls have Disadvantage against you', 'Move through creatures and objects as Difficult Terrain; 1d10 Force damage if you end your turn inside one'],
    effects: [],
  }),
  'action:djinnis-escape': () => ({
    label: "Djinni's Escape",
    source: 'feature',
    duration: 'manual',
    maxRounds: 2,
    resist: ['bludgeoning', 'piercing', 'slashing'],
    notes: ['Teleport up to 30 feet first', 'Immune to the Grappled, Prone and Restrained conditions', 'Lasts until the end of your next turn'],
    effects: [],
  }),
  'action:shadowform': () => ({
    label: 'Shadowform',
    source: 'feature',
    duration: 'manual',
    maxRounds: 10,
    endsOnIncapacitated: true,
    notes: ['Shadow Stealth: the Hide action as a Bonus Action in Dim Light or Darkness', 'Ends if you deal Radiant damage with a spell'],
    effects: [{ targets: ['damage'], formula: '1d6', optional: true, when: 'slotSpell', types: ['psychic', 'necrotic'], label: 'Void Empowerment (one damage roll of the spell)' }],
  }),
  'action:form-of-dread': () => ({
    label: 'Form of Dread',
    source: 'feature',
    duration: 'manual',
    maxRounds: 10,
    endsOnIncapacitated: true,
    notes: ['Immune to the Frightened condition (it ends if you had it)', 'Once per turn on a hit: the target makes a Wisdom save against your spell save DC or is Frightened until the end of your next turn'],
    effects: [],
  }),
  'action:wrath-of-the-wild': (catalog) => ({
    label: 'Wrath of the Wild',
    source: 'feature',
    duration: 'manual',
    maxRounds: 10,
    endsOnIncapacitated: true,
    ac: (catalog?.rollData?.classes?.ranger?.levels ?? 0) >= 11 ? 2 : 1,
    notes: ['Prowling Retribution: an Opportunity Attack against a creature within 5 feet that damages you or an ally', 'Unnerving Aura: at the start of each of your turns, creatures of your choice within 10 feet make a Wisdom save or are Frightened'],
    effects: [],
  }),
  'action:holy-deliverance': (catalog) => {
    const heal = (catalog?.rollData?.abilities?.cha?.mod ?? 0) + (catalog?.rollData?.prof ?? 0);
    return { label: 'Holy Deliverance', source: 'feature', duration: 'manual', maxRounds: 100, notes: [`An ally that starts its turn Bloodied in your Aura of Protection regains ${heal} Hit Points (CHA + PB)`, 'The aura is filled with sunlight'], effects: [] };
  },
  'action:cloak-of-flies': (catalog) => ({
    label: 'Cloak of Flies',
    source: 'feature',
    duration: 'manual',
    endsOnIncapacitated: true,
    notes: [`Another creature that starts its turn in the 5-foot aura takes ${Math.max(0, catalog?.rollData?.abilities?.cha?.mod ?? 0)} Poison damage (Charisma)`, 'Disadvantage on the other Charisma checks (an option in the roll)'],
    effects: [
      { targets: ['skill:itm'], mode: 'advantage', label: 'Cloak of Flies' },
      { targets: ['skill:dec', 'skill:per', 'skill:prf'], mode: 'disadvantage', label: 'Cloak of Flies' },
    ],
  }),
  'action:dispersion': () => ({ label: 'Dispersion', source: 'feature', duration: 'manual', maxRounds: 2, resist: [...DAMAGE_TYPES], speeds: { fly: 40 }, notes: ["No action, Bonus Action or Reaction until it ends (the end of your next turn)", 'When it ends, spend up to half your Hit Point Dice as on a Short Rest (the HP card)'], effects: [] }),
  'action:draconic-flight': () => ({ label: 'Draconic Flight', source: 'feature', duration: 'manual', maxRounds: 100, endsOnIncapacitated: true, speeds: { fly: 'walk' }, notes: ['Spectral wings for 10 minutes, or until you retract them (no action)'], effects: [] }),
  'action:large-form': () => ({ label: 'Large Form', source: 'feature', duration: 'manual', maxRounds: 100, speed: 10, notes: ['You are Large for 10 minutes, or until you end it (no action)'], effects: [{ targets: ['check:str'], mode: 'advantage', label: 'Large Form' }] }),
  'action:otherworldly-wings': () => ({ label: 'Otherworldly Wings', source: 'feature', duration: 'manual', speeds: { fly: 30 }, notes: ['Until you dismiss them (a Bonus Action), are Incapacitated or die'], effects: [] }),
  'action:steps-of-night': () => ({ label: 'Steps of Night', source: 'feature', duration: 'manual', maxRounds: 10, speeds: { fly: 'walk' }, notes: ['Used in Dim Light or Darkness'], effects: [] }),
  'action:wings-unfurled': () => ({ label: 'Wings Unfurled', source: 'feature', duration: 'manual', maxRounds: 1, speeds: { fly: 'walk' }, notes: ['The wings vanish at the end of your turn'], effects: [] }),
  'action:writhing-tide': () => ({ label: 'Writhing Tide', source: 'feature', duration: 'manual', maxRounds: 10, endsOnIncapacitated: true, speeds: { fly: 10 }, notes: ['Can hover'], effects: [] }),
  'action:elemental-gift': () => ({ label: 'Elemental Gift', source: 'feature', duration: 'manual', maxRounds: 100, speeds: { fly: 30 }, notes: ['Can hover'], effects: [] }),
  'action:defensive-duelist': (catalog) => ({ label: 'Defensive Duelist', source: 'feature', duration: 'manual', maxRounds: 1, ac: catalog?.rollData?.prof ?? 2, notes: ['Holding a Finesse weapon; until the start of your next turn, against the triggering attack too'], effects: [] }),
  'action:dodge': () => ({
    label: 'Dodge',
    source: 'feature',
    duration: 'manual',
    maxRounds: 1,
    notes: ['Attacks against you have Disadvantage'],
    effects: [{ targets: ['save:dex'], mode: 'advantage', label: 'Dodge' }],
  }),
};

const SPELL_EFFECTS = {
  bless: { self: false, make: () => ({ label: 'Bless', effects: [{ targets: ['attack', 'save'], formula: '1d4', label: 'Bless' }] }) },
  'shield of faith': { self: false, make: () => ({ label: 'Shield of Faith', ac: 2, effects: [] }) },
  'mage armor': { self: false, make: () => ({ label: 'Mage Armor', acBase: 13, notes: ['Base AC 13 + Dexterity while you wear no armor; ends if you put armor on'], effects: [] }) },
  'divine favor': { self: true, make: () => ({ label: 'Divine Favor', notes: ['Every weapon attack that hits deals an extra 1d4 Radiant damage'], effects: [{ targets: ['damage'], formula: '1d4', when: 'heldWeapon', label: 'Divine Favor (radiant)' }] }) },
  "hunter's mark": {
    self: true,
    marks: 'Who do you mark?',
    make: (c, x) => ({
      label: "Hunter's Mark",
      mark: x.mark ?? null,
      moves: 'bonus',
      effects: [
        { targets: ['damage'], formula: (c?.features ?? []).includes('foe slayer') ? '1d10' : '1d6', when: 'attackRoll', onMark: true, optional: true, label: "Hunter's Mark (force)", note: 'Only against the marked target' },
        { targets: ['skill:prc', 'skill:sur'], mode: 'advantage', optional: true, label: "Hunter's Mark (to find the target)" },
      ],
    }),
  },
  "crusader's mantle": { self: true, aura: true, make: () => ({ label: "Crusader's Mantle", notes: ['You and your allies within 30 feet: each weapon or unarmed hit deals an extra 1d4 Radiant damage'], effects: [{ targets: ['damage'], formula: '1d4', when: 'weaponAttack', label: "Crusader's Mantle (radiant)" }] }) },
  'spirit shroud': {
    self: true,
    choice: { message: 'Which damage type?', options: () => typeOptions(['cold', 'necrotic', 'radiant']) },
    make: (c, x) => {
      const dice = `${1 + Math.floor(Math.max(0, (x.level ?? 3) - 3) / 2)}d8`;
      return { label: named('Spirit Shroud', x.choice), notes: [`Your attacks deal an extra ${dice} to a creature within 10 feet, and it can't regain Hit Points until the start of your next turn`], effects: [{ targets: ['damage'], formula: dice, when: 'attackRoll', optional: true, label: `Spirit Shroud (${x.choice ?? 'radiant'})`, note: 'Only against a target within 10 feet of you' }] };
    },
  },
  'conjure minor elementals': {
    self: true,
    choice: { message: 'Which damage type? The rule lets you change it on each attack.', options: () => typeOptions(['acid', 'cold', 'fire', 'lightning']) },
    make: (c, x) => {
      const dice = `${2 + Math.max(0, (x.level ?? 4) - 4) * (Number.parseInt(x.upcast, 10) || 1)}d8`;
      return { label: named('Conjure Minor Elementals', x.choice), notes: [`Your attacks deal an extra ${dice} to a creature within 15 feet; the ground there is Difficult Terrain for your enemies`], effects: [{ targets: ['damage'], formula: dice, when: 'attackRoll', optional: true, label: `Conjure Minor Elementals (${x.choice ?? 'fire'})`, note: 'Only against a target within 15 feet of you' }] };
    },
  },
  'flame arrows': { self: true, make: (c, x) => ({ label: 'Flame Arrows', notes: [`${12 + 2 * Math.max(0, (x.level ?? 3) - 3)} pieces of ammunition from the quiver deal an extra 1d6 Fire damage on a hit`], effects: [{ targets: ['damage'], formula: '1d6', when: 'weaponAttack', optional: true, label: 'Flame Arrows (fire)', note: 'Only with ammunition from the enchanted quiver' }] }) },
  'zephyr strike': {
    self: true,
    make: () => ({
      label: 'Zephyr Strike',
      notes: ["You don't provoke Opportunity Attacks", 'Once: Advantage on one weapon attack, 1d8 more Force damage on a hit, and +30 feet of Speed until the end of that turn'],
      effects: [{ targets: ['attack'], mode: 'advantage', when: 'weaponAttack', optional: true, label: 'Zephyr Strike', note: 'Once before the spell ends' }, { targets: ['damage'], formula: '1d8', when: 'weaponAttack', optional: true, label: 'Zephyr Strike (force)', note: 'Only on the attack that had its Advantage' }],
    }),
  },
  'ebon might': { self: true, aura: true, make: () => ({ label: 'Ebon Might', maxRounds: 2, notes: ['Until the end of your next turn: an extra 1d4 Force damage on each attack that hits, for you and the creatures you chose'], effects: [{ targets: ['damage'], formula: '1d4', when: 'attackRoll', label: 'Ebon Might (force)' }] }) },
  'alter self': {
    self: true,
    choice: { message: 'Which change?', options: () => [{ label: 'Aquatic Adaptation', value: 'aquatic' }, { label: 'Change Appearance', value: 'look' }, { label: 'Natural Weapons', value: 'weapons' }] },
    make: (c, x) => ({
      aquatic: { label: 'Alter Self (Aquatic Adaptation)', speeds: { swim: 'walk' }, notes: ['You breathe underwater'], effects: [] },
      look: { label: 'Alter Self (Change Appearance)', notes: ['Your statistics stay the same; a Magic action changes your look again'], effects: [] },
      weapons: { label: 'Alter Self (Natural Weapons)', notes: ['Your Unarmed Strike deals 1d6 Slashing, Piercing or Bludgeoning damage, and uses your spellcasting ability'], effects: [] },
    }[x.choice] ?? { label: 'Alter Self', effects: [] }),
  },
  hex: {
    self: true,
    marks: 'Who do you curse?',
    choice: { message: 'Disadvantage on checks with which ability?', options: () => ABILITY_OPTIONS },
    make: (c, x) => ({
      label: 'Hex',
      mark: x.mark ?? null,
      choice: x.choice ?? null,
      moves: 'bonus',
      notes: x.choice ? [`The target has Disadvantage on ${ABILITY_LABEL[x.choice]} checks`] : [],
      effects: [{ targets: ['damage'], formula: '1d6', when: 'attackRoll', onMark: true, optional: true, label: 'Hex (necrotic)', note: 'Only against the cursed target' }],
    }),
  },
  'bestow curse': {
    self: true,
    marks: 'Who do you curse?',
    choice: {
      message: 'Which curse?',
      options: () => [
        { label: 'Extra 1d8 Necrotic damage from you', value: 'harm' },
        { label: 'Disadvantage on attacks against you', value: 'attack' },
        { label: 'May lose its action each turn', value: 'dodge' },
        ...ABILITY_OPTIONS.map((o) => ({ label: `Disadvantage with ${o.label}`, value: o.value })),
      ],
    },
    make: (c, x) => ({
      label: 'Bestow Curse',
      mark: x.mark ?? null,
      notes: ['End it here if the target succeeds on the save', ...(curseNote(x.choice) ? [curseNote(x.choice)] : [])],
      effects: x.choice === 'harm' ? [{ targets: ['damage'], formula: '1d8', onMark: true, optional: true, label: 'Bestow Curse (necrotic)', note: 'Only against the cursed target, with an attack or a spell' }] : [],
    }),
  },
  'elemental bane': {
    self: true,
    marks: 'Who do you curse?',
    choice: { message: 'Which damage type?', options: () => typeOptions(['acid', 'cold', 'fire', 'lightning', 'thunder']) },
    make: (c, x) => ({
      label: named('Elemental Bane', x.choice),
      mark: x.mark ?? null,
      notes: ['End it here if the target succeeds on the save', `The target loses its Resistance to ${x.choice ?? 'that type'}`],
      effects: [{ targets: ['damage'], formula: '2d6', types: [x.choice ?? 'fire'], onMark: true, optional: true, label: `Elemental Bane (${x.choice ?? 'fire'})`, note: 'Only against the cursed target, the first time each turn it takes this type' }],
    }),
  },
  'fount of moonlight': { self: true, make: () => ({ label: 'Fount of Moonlight', resist: ['radiant'], notes: ['Reaction when a creature you see within 60 feet damages you: it makes a Constitution save or is Blinded until the end of your next turn'], effects: [{ targets: ['damage'], formula: '2d6', when: 'attackRoll', melee: true, label: 'Fount of Moonlight (radiant)' }] }) },
  // ATENÇÃO: os autobuffs, um por frase do texto do XPHB (ou do livro da magia).
  'blade ward': { self: true, make: () => ({ label: 'Blade Ward', notes: ['Attackers subtract 1d4 from attack rolls against you'], effects: [] }) },
  guidance: {
    self: false,
    choice: { message: 'Which skill?', options: () => SKILL_OPTIONS },
    make: (c, x) => ({ label: named('Guidance', labelOf(SKILL_OPTIONS, x.choice)), effects: [{ targets: [`skill:${x.choice ?? 'ath'}`], formula: '1d4', label: 'Guidance' }] }),
  },
  resistance: {
    self: false,
    choice: { message: 'Which damage type?', options: () => typeOptions(['acid', 'bludgeoning', 'cold', 'fire', 'lightning', 'necrotic', 'piercing', 'poison', 'radiant', 'slashing', 'thunder']) },
    make: (c, x) => ({ label: named('Resistance', x.choice), notes: [`When you take ${x.choice ?? 'acid'} damage, reduce the total by 1d4 (once per turn)`], effects: [] }),
  },
  darkvision: { self: false, make: () => ({ label: 'Darkvision', senses: { darkvision: 150 }, effects: [] }) },
  'true seeing': { self: false, make: () => ({ label: 'True Seeing', senses: { truesight: 120 }, effects: [] }) },
  'gift of alacrity': { self: false, make: () => ({ label: 'Gift of Alacrity', effects: [{ targets: ['initiative'], formula: '1d8', label: 'Gift of Alacrity' }] }) },
  'zone of amicability': { self: true, make: () => ({ label: 'Zone of Amicability', effects: [{ targets: ['skill:dec', 'skill:itm', 'skill:prf', 'skill:per'], d20Min: 10, optional: true, label: 'Zone of Amicability (influence a creature in the area)' }] }) },
  shield: { self: true, make: () => ({ label: 'Shield', ac: 5, notes: ['+5 AC until the start of your next turn, against the triggering attack too; no damage from Magic Missile'], effects: [] }) },
  longstrider: { self: false, make: () => ({ label: 'Longstrider', speed: 10, effects: [] }) },
  heroism: { self: false, make: (c, x) => ({ label: 'Heroism', turnTemp: Math.max(0, x.origin?.abilityMod ?? 0), notes: [`Immune to Frightened; ${Math.max(0, x.origin?.abilityMod ?? 0)} Temporary Hit Points at the start of each of your turns`], effects: [] }) },
  'expeditious retreat': { self: true, make: () => ({ label: 'Expeditious Retreat', notes: ['You can take the Dash action as a Bonus Action'], effects: [] }) },
  jump: { self: false, make: () => ({ label: 'Jump', notes: ['Once on each of your turns, jump up to 30 feet by spending 10 feet of movement'], effects: [] }) },
  'protection from evil and good': {
    self: false,
    make: () => ({ label: 'Protection from Evil and Good', notes: ["Aberrations, Celestials, Elementals, Fey, Fiends and Undead have Disadvantage on attacks against you and can't possess, Charm or Frighten you"], effects: [{ targets: ['save'], mode: 'advantage', optional: true, label: 'New save against possession, Charmed or Frightened by them' }] }),
  },
  sanctuary: { self: false, make: () => ({ label: 'Sanctuary', notes: ['A creature that targets you with an attack or a damaging spell makes a Wisdom save or picks another target; ends if you attack, cast or deal damage'], effects: [] }) },
  'absorb elements': {
    self: true,
    choice: { message: 'Which damage type triggered it?', options: () => typeOptions(['acid', 'cold', 'fire', 'lightning', 'thunder']) },
    make: (c, x) => ({ label: named('Absorb Elements', x.choice), resist: [x.choice ?? 'acid'], notes: ['Resistance until the start of your next turn'], effects: [{ targets: ['damage'], formula: `${Math.max(1, x.level ?? 1)}d6`, optional: true, label: `Absorb Elements (${x.choice ?? 'acid'}, first melee hit next turn)` }] }),
  },
  barkskin: { self: false, make: () => ({ label: 'Barkskin', acMin: 17, effects: [] }) },
  'enhance ability': {
    self: false,
    choice: { message: 'Which ability?', options: () => ['str', 'dex', 'int', 'wis', 'cha'].map((a) => ({ label: ABILITY_LABEL[a], value: a })) },
    make: (c, x) => ({ label: named('Enhance Ability', ABILITY_LABEL[x.choice]), effects: [{ targets: [`check:${x.choice ?? 'str'}`], mode: 'advantage', label: 'Enhance Ability' }] }),
  },
  'enlarge/reduce': {
    self: false,
    choice: { message: 'Enlarge or Reduce?', options: () => [{ label: 'Enlarge', value: 'enlarge' }, { label: 'Reduce', value: 'reduce' }] },
    make: (c, x) => (x.choice === 'reduce'
      ? { label: 'Reduce', notes: ['Size one category smaller; weapon damage -1d4 (minimum 1)'], effects: [{ targets: ['check:str', 'save:str'], mode: 'disadvantage', label: 'Reduce' }, { targets: ['damage'], formula: '-1d4', when: 'weaponAttack', label: 'Reduce (weapon, minimum 1)' }] }
      : { label: x.choice ? 'Enlarge' : 'Enlarge/Reduce', notes: ['Size one category larger'], effects: [{ targets: ['check:str', 'save:str'], mode: 'advantage', label: 'Enlarge' }, { targets: ['damage'], formula: '1d4', when: 'weaponAttack', label: 'Enlarge (enlarged weapon)' }] }),
  },
  'spider climb': { self: false, make: () => ({ label: 'Spider Climb', speeds: { climb: 'walk' }, notes: ['Move on walls and ceilings with your hands free'], effects: [] }) },
  'pass without trace': { self: true, aura: true, make: () => ({ label: 'Pass without Trace', notes: ['You leave no tracks'], effects: [{ targets: ['skill:ste'], formula: '10', label: 'Pass without Trace' }] }) },
  blur: { self: true, make: () => ({ label: 'Blur', notes: ['Attackers have Disadvantage (not with Blindsight or Truesight)'], effects: [] }) },
  'mirror image': { self: true, make: () => ({ label: 'Mirror Image', notes: ['When hit, roll a d6 per duplicate (3 at first): a 3 or higher hits a duplicate instead, and it is destroyed'], effects: [] }) },
  invisibility: { self: false, make: () => ({ label: 'Invisibility', notes: ['Invisible: attacks against you have Disadvantage; ends after you attack, deal damage or cast a spell'], effects: [{ targets: ['attack'], mode: 'advantage', label: 'Invisible' }] }) },
  'protection from poison': { self: false, make: () => ({ label: 'Protection from Poison', resist: ['poison'], effects: [{ targets: ['save'], mode: 'advantage', optional: true, label: 'To avoid or end Poisoned' }] }) },
  aid: { self: false, make: (c, x) => ({ label: 'Aid', hpMax: 5 * Math.max(1, (x.level ?? 2) - 1), notes: [`Hit Point maximum and current Hit Points +${5 * Math.max(1, (x.level ?? 2) - 1)}`], effects: [] }) },
  haste: {
    self: false,
    make: () => ({ label: 'Haste', ac: 2, speedTimes: 2, extraAction: ['Attack', 'Dash', 'Disengage', 'Hide', 'Utilize'], letdown: true, notes: ['One more action each turn: Attack (one attack), Dash, Disengage, Hide or Utilize', 'When it ends: Incapacitated and Speed 0 until the end of your next turn'], effects: [{ targets: ['save:dex'], mode: 'advantage', label: 'Haste' }] }),
  },
  fly: { self: false, make: () => ({ label: 'Fly', speeds: { fly: 60 }, notes: ['You can hover; you fall when the spell ends'], effects: [] }) },
  'gaseous form': {
    self: false,
    make: () => ({ label: 'Gaseous Form', resist: ['bludgeoning', 'piercing', 'slashing'], speeds: { fly: 10 }, notes: ['Your only movement is Fly 10 (hover); Immune to Prone; you pass through narrow openings'], effects: [{ targets: ['save:str', 'save:dex', 'save:con'], mode: 'advantage', label: 'Gaseous Form' }] }),
  },
  'protection from energy': {
    self: false,
    choice: { message: 'Which damage type?', options: () => typeOptions(['acid', 'cold', 'fire', 'lightning', 'thunder']) },
    make: (c, x) => ({ label: named('Protection from Energy', x.choice), resist: [x.choice ?? 'acid'], effects: [] }),
  },
  'beacon of hope': { self: false, make: () => ({ label: 'Beacon of Hope', healMax: true, effects: [{ targets: ['save:wis', 'deathSave'], mode: 'advantage', label: 'Beacon of Hope' }] }) },
  'warding bond': { self: false, make: () => ({ label: 'Warding Bond', ac: 1, resist: [...DAMAGE_TYPES], notes: ['Within 60 feet of the caster; each time you take damage, the caster takes the same'], effects: [{ targets: ['save'], formula: '1', label: 'Warding Bond' }] }) },
  'intellect fortress': { self: false, make: () => ({ label: 'Intellect Fortress', resist: ['psychic'], effects: [{ targets: ['save:int', 'save:wis', 'save:cha'], mode: 'advantage', label: 'Intellect Fortress' }] }) },
  stoneskin: { self: false, make: () => ({ label: 'Stoneskin', resist: ['bludgeoning', 'piercing', 'slashing'], effects: [] }) },
  'death ward': { self: false, make: () => ({ label: 'Death Ward', deathWard: true, notes: ['The first time you would drop to 0 Hit Points, you drop to 1 instead; it also negates one instant-death effect'], effects: [] }) },
  'freedom of movement': { self: false, make: () => ({ label: 'Freedom of Movement', speeds: { swim: 'walk' }, notes: ["Difficult Terrain doesn't slow you; magic can't reduce your Speed or Paralyze or Restrain you; 5 feet of movement escapes a Grapple or nonmagical restraints"], effects: [] }) },
  'greater invisibility': { self: false, make: () => ({ label: 'Greater Invisibility', notes: ['Invisible: attacks against you have Disadvantage'], effects: [{ targets: ['attack'], mode: 'advantage', label: 'Invisible' }] }) },
  'fire shield': {
    self: true,
    rolls: true,
    choice: { message: 'Warm or chill shield?', options: () => [{ label: 'Warm (resist Cold)', value: 'warm' }, { label: 'Chill (resist Fire)', value: 'chill' }] },
    make: (c, x) => ({ label: named('Fire Shield', x.choice), resist: [x.choice === 'chill' ? 'fire' : 'cold'], notes: [`A creature within 5 feet that hits you with a melee attack takes 2d8 ${x.choice === 'chill' ? 'Cold' : 'Fire'}`], effects: [] }),
  },
  'aura of life': { self: true, aura: true, make: () => ({ label: 'Aura of Life', resist: ['necrotic'], notes: ["Your Hit Point maximum can't be reduced; an ally at 0 Hit Points that starts its turn in the aura regains 1"], effects: [] }) },
  'aura of purity': { self: true, aura: true, make: () => ({ label: 'Aura of Purity', resist: ['poison'], effects: [{ targets: ['save'], mode: 'advantage', optional: true, label: 'Against Blinded, Charmed, Deafened, Frightened, Paralyzed, Poisoned or Stunned' }] }) },
  'shadow of moil': { self: true, rolls: true, make: () => ({ label: 'Shadow of Moil', resist: ['radiant'], notes: ['Heavily Obscured; a creature within 10 feet that hits you takes 2d8 Necrotic'], effects: [] }) },
  'circle of power': { self: true, aura: true, make: () => ({ label: 'Circle of Power', notes: ['A success on a save for half damage against a spell or magical effect: no damage'], effects: [{ targets: ['save'], mode: 'advantage', optional: true, label: 'Against spells and other magical effects' }] }) },
  'investiture of flame': { self: true, rolls: true, make: () => ({ label: 'Investiture of Flame', immune: ['fire'], resist: ['cold'], effects: [] }) },
  'investiture of ice': { self: true, rolls: true, make: () => ({ label: 'Investiture of Ice', immune: ['cold'], resist: ['fire'], effects: [] }) },
  'investiture of stone': { self: true, rolls: true, make: () => ({ label: 'Investiture of Stone', resist: ['bludgeoning', 'piercing', 'slashing'], notes: ['Resistance only against nonmagical attacks'], effects: [] }) },
  'investiture of wind': { self: true, rolls: true, make: () => ({ label: 'Investiture of Wind', speeds: { fly: 60 }, notes: ['Ranged weapon attacks against you have Disadvantage'], effects: [] }) },
  'primordial ward': { self: true, make: () => ({ label: 'Primordial Ward', resist: ['acid', 'cold', 'fire', 'lightning', 'thunder'], notes: ['Reaction when you take one of those types: Immunity to it until the end of your next turn, and the spell ends'], effects: [] }) },
  'kinetic jaunt': { self: true, make: () => ({ label: 'Kinetic Jaunt', speed: 10, notes: ["You don't provoke Opportunity Attacks and can move through other creatures' spaces"], effects: [] }) },
  'guardian of nature': {
    self: true,
    choice: { message: 'Which form?', options: () => [{ label: 'Primal Beast', value: 'beast' }, { label: 'Great Tree', value: 'tree' }] },
    make: (c, x) => (x.choice === 'tree'
      ? { label: 'Guardian of Nature (Great Tree)', notes: ['10 Temporary Hit Points when you cast it; Advantage on Dexterity- and Wisdom-based attack rolls; the ground within 15 feet is Difficult Terrain for your enemies'], effects: [{ targets: ['save:con'], mode: 'advantage', label: 'Great Tree' }, { targets: ['attack'], mode: 'advantage', optional: true, label: 'Great Tree (DEX or WIS attack)' }] }
      : { label: x.choice ? 'Guardian of Nature (Primal Beast)' : 'Guardian of Nature', speed: 10, notes: ['Darkvision 120 feet'], effects: [{ targets: ['attack'], mode: 'advantage', when: 'strAttack', label: 'Primal Beast' }, { targets: ['damage'], formula: '1d6', when: 'weaponAttack', melee: true, label: 'Primal Beast (force)' }] }),
  },
  "tenser's transformation": {
    self: true,
    make: (c) => ({ label: "Tenser's Transformation", notes: ["You can't cast spells; proficiency with all armor, shields and weapons; you attack twice with the Attack action", 'When it ends: a DC 15 Constitution save or 1 level of Exhaustion'], effects: [{ targets: ['attack'], mode: 'advantage', when: 'weaponAttack', label: "Tenser's Transformation" }, { targets: ['damage'], formula: '2d12', when: 'weaponAttack', label: "Tenser's Transformation (force)" }, { targets: ['save:str', 'save:con'], formula: String(c?.stats?.profBonus ?? 2), label: "Tenser's Transformation (proficiency)" }] }),
  },
  'mind blank': { self: false, make: () => ({ label: 'Mind Blank', immune: ['psychic'], notes: ["Immune to Charmed; nothing reads your thoughts, senses your emotions or detects your location"], effects: [] }) },
  'holy aura': { self: true, aura: true, make: () => ({ label: 'Holy Aura', notes: ['Attackers have Disadvantage; a Fiend or Undead that hits you in melee makes a Constitution save or is Blinded'], effects: [{ targets: ['save'], mode: 'advantage', label: 'Holy Aura' }] }) },
  'feather fall': { self: false, make: () => ({ label: 'Feather Fall', maxRounds: 10, notes: ['You fall 60 feet each round, and land on your feet with no damage'], effects: [] }) },
  tongues: { self: false, make: () => ({ label: 'Tongues', notes: ['You understand any spoken or signed language, and anyone who knows a language understands you'], effects: [] }) },
  nondetection: { self: false, make: () => ({ label: 'Nondetection', notes: ["Divination spells can't target you, and magical scrying sensors can't see you"], effects: [] }) },
  'water breathing': { self: false, make: () => ({ label: 'Water Breathing', notes: ['You breathe underwater, and still breathe air'], effects: [] }) },
  'water walk': { self: false, make: () => ({ label: 'Water Walk', notes: ['You move across any liquid surface as if it were solid ground'], effects: [] }) },
  'wind walk': { self: false, make: () => ({ label: 'Wind Walk', resist: ['bludgeoning', 'piercing', 'slashing'], speeds: { fly: 300 }, notes: ['A cloud that can hover: only the Dash action, or a Magic action to turn back, which takes 1 minute', 'Immune to the Prone condition'], effects: [] }) },
  'telepathic bond': { self: false, make: () => ({ label: 'Telepathic Bond', notes: ['You speak in thoughts with the others in the bond, at any distance on the same plane'], effects: [] }) },
  "heroes' feast": { self: false, make: () => ({ label: "Heroes' Feast", resist: ['poison'], notes: ['Immune to the Frightened and Poisoned conditions', 'Hit Point maximum +2d10 for 24 hours: the caster rolls once for everyone'], effects: [] }) },
  foresight: { self: false, make: () => ({ label: 'Foresight', notes: ['Other creatures have Disadvantage on attack rolls against you'], effects: [{ targets: ['attack', 'check', 'save', 'initiative'], mode: 'advantage', label: 'Foresight' }] }) },
};

const SKILL_OPTIONS = Object.entries(SKILL_NAME_TO_CODE).map(([name, code]) => ({ label: name.replace(/(^|\s)\S/g, (m) => m.toUpperCase()).replace(/ Of /g, ' of '), value: code }));
const named = (name, picked) => (picked ? `${name} (${picked})` : name);
const ABILITY_LABEL = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const ABILITY_OPTIONS = Object.entries(ABILITY_LABEL).map(([value, label]) => ({ label, value }));
/** O que a maldição faz ao alvo, em palavras; a do dano extra já tem a linha dela. */
const curseNote = (choice) => ({ harm: null, attack: 'The target has Disadvantage on attack rolls against you', dodge: 'At the start of each of its turns the target makes a Wisdom save or takes the Dodge action' }[choice] ?? null) ?? (ABILITY_LABEL[choice] ? `The target has Disadvantage on ${ABILITY_LABEL[choice]} checks and saves` : null);
const typeOptions = (types) => types.map((t) => ({ label: t[0].toUpperCase() + t.slice(1), value: t }));
const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value ?? '';

const PASSIVES = {
  'improved critical': { critThreshold: 19 },
  'superior critical': { critThreshold: 18 },
  'reliable talent': { d20Min: 10 },
  'indomitable might': { totalMin: 'str' },
};

/** Os nomes das features que as PASSIVES tratam (o levantamento as conta como `use`). */
export const PASSIVE_FEATURES = Object.keys(PASSIVES);

/** As condições ativas, com as incluídas, e o nível da exaustão. */
export function conditionList(state) {
  const ids = new Set();
  for (const [id, level] of Object.entries(state.conditions ?? {})) {
    if (!level) continue;
    ids.add(id);
    for (const inc of CONDITIONS[id]?.includes ?? []) ids.add(inc);
  }
  return { ids: [...ids], exhaustion: state.conditions?.exhaustion ?? 0 };
}

/** A chave de uma condição, status ou doença no estado: o nome em minúsculas. */
export function conditionId(name) {
  return String(name ?? '').trim().toLowerCase();
}

const COND_MODE = { adv: 'Advantage', dis: 'Disadvantage' };

/** As linhas do que uma condição faz, dos campos que o engine aplica. */
export function conditionLines(c, level, levels = true) {
  if (!c) return [];
  const lines = [];
  if (c.levels && levels) lines.push(`-${2 * level} to d20 tests, -${5 * level} ft speed`);
  if (c.attack) lines.push(`${COND_MODE[c.attack]} on attack rolls`);
  if (c.check) lines.push(`${COND_MODE[c.check]} on ability checks`);
  if (c.initiative) lines.push(`${COND_MODE[c.initiative]} on Initiative`);
  if (c.speedZero) lines.push('Speed 0');
  if (c.autoFail) lines.push(`Fails ${c.autoFail.map((a) => ABILITY_LABEL[a]).join(' and ')} saves`);
  if (c.resistAll) lines.push('Resistance to all damage');
  if (c.conditional) lines.push(`(${c.conditional})`);
  return [...lines, ...(c.notes ?? [])];
}

/** O nome de uma condição pela chave (a do registro, ou a chave com maiúsculas). */
export function conditionName(id) {
  return CONDITIONS[id]?.name ?? String(id).replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}

/** Um efeito de modificador vale para esta rolagem? */
function matches(targets, roll) {
  return (targets ?? []).some((t) => t === roll.kind
    || (roll.ability && t === `${roll.kind}:${roll.ability}`)
    || (roll.skill && t === `skill:${roll.skill}`)
    || (roll.kind === 'initiative' && t === 'check:dex'));
}

const D20_KINDS = new Set(['attack', 'check', 'save', 'initiative', 'deathSave', 'concentration']);

/**
 * Os efeitos das condições numa rolagem (a parte do rollEffects que a cena do mestre também usa).
 * @param {{ conditions?: Record<string, number> }} state
 * @param {{ kind: string, ability?: string }} roll
 * @param {{ exhaustion?: boolean }} [opts] sem a exaustão quando quem chama não guarda o nível dela.
 */
export function conditionEffects(state, roll, { exhaustion: withExhaustion = true } = {}) {
  const out = [];
  const { ids, exhaustion } = conditionList(state);
  const asCheck = roll.kind === 'check' || roll.kind === 'initiative';
  const asSave = roll.kind === 'save' || roll.kind === 'concentration' || roll.kind === 'deathSave';
  const saveAbility = roll.kind === 'concentration' ? 'con' : roll.ability;

  for (const id of ids) {
    const c = CONDITIONS[id];
    if (!c) continue;
    const base = { source: c.name, defaultOn: true, ...(c.conditional ? { note: c.conditional } : {}) };
    if (roll.kind === 'attack' && c.attack) out.push({ id: `cond:${id}:attack`, label: c.name, ...base, [c.attack]: 1 });
    if (asCheck && c.check) out.push({ id: `cond:${id}:check`, label: c.name, ...base, dis: 1 });
    if (roll.kind === 'initiative' && c.initiative) out.push({ id: `cond:${id}:init`, label: c.name, ...base, [c.initiative]: 1 });
    if (asSave && saveAbility && (c.autoFail ?? []).includes(saveAbility)) out.push({ id: `cond:${id}:fail`, label: `${c.name}: automatic failure`, ...base, autoFail: true });
    if (asSave && saveAbility && (c.saveDis ?? []).includes(saveAbility)) out.push({ id: `cond:${id}:save`, label: c.name, ...base, dis: 1 });
  }
  if (withExhaustion && exhaustion > 0 && D20_KINDS.has(roll.kind)) {
    out.push({ id: 'cond:exhaustion', label: `Exhaustion ${exhaustion}`, source: 'Exhaustion', part: { label: `Exhaustion ${exhaustion}`, formula: -2 * exhaustion }, defaultOn: true });
  }
  return out;
}

/**
 * Os efeitos dos modificadores ligados numa rolagem (Bless, Bane, o do mestre): a segunda parte do rollEffects, que a
 * cena do mestre também usa.
 * @param {{ modifiers?: object[] }} state
 * @param {{ kind: string, ability?: string, skill?: string, attackAbility?: string, weapon?: boolean, spell?: boolean, cantrip?: boolean, types?: string[] }} roll
 */
export function modifierEffects(state, roll) {
  const out = [];
  for (const m of state.modifiers ?? []) {
    (m.effects ?? []).forEach((e, i) => {
      if (!matches(e.targets, { ...roll, ability: roll.kind === 'concentration' ? 'con' : roll.ability, kind: roll.kind === 'concentration' || roll.kind === 'deathSave' ? 'save' : roll.kind })) return;
      if (e.when === 'strAttack' && roll.attackAbility !== 'str') return;
      if (e.when === 'weaponAttack' && !roll.weapon) return;
      if (e.when === 'heldWeapon' && (!roll.weapon || roll.unarmed)) return;
      if (e.when === 'attackRoll' && !roll.attackRoll) return;
      if (e.melee && !roll.melee) return;
      if (e.when === 'spell' && !roll.spell) return;
      if (e.when === 'slotSpell' && (!roll.spell || roll.cantrip)) return;
      if (e.types && !(roll.types ?? []).some((t) => e.types.includes(String(t).toLowerCase()))) return;
      const note = e.onMark && m.mark ? `${e.note} (${m.mark.name})` : e.note;
      const entry = { id: `mod:${m.id}:${i}`, label: e.label ?? m.label, source: m.label, ...(m.once ? { once: m.id } : {}), defaultOn: !e.optional, ...(note ? { note } : {}), ...(e.onMark && m.mark ? { mark: m.mark.key } : {}) };
      if (e.mode === 'advantage') entry.adv = 1;
      else if (e.mode === 'disadvantage') entry.dis = 1;
      else if (e.d20Min) entry.d20Min = e.d20Min;
      else if (e.formula != null && e.formula !== '') entry.part = { label: e.label ?? m.label, formula: e.formula };
      else return;
      out.push(entry);
    });
  }
  return out;
}

/** O bônus da Aura of Protection de um aliado numa salvaguarda, ligado, com a distância para conferir; duas auras não somam. */
function auraEffects(catalog, roll) {
  const saves = roll.kind === 'save' || roll.kind === 'concentration' || roll.kind === 'deathSave';
  if (!saves || (catalog.features ?? []).includes('aura of protection')) return [];
  const best = (catalog.allyAuras ?? []).filter((a) => a.save > 0).sort((a, b) => b.save - a.save)[0];
  return best ? [{ id: `aura:${best.key}`, label: `Aura of Protection (${best.name})`, source: best.name, part: { label: `Aura of Protection (${best.name})`, formula: String(best.save) }, note: `While you are within ${best.feet} feet of them`, defaultOn: true }] : [];
}

/**
 * O que se aplica a uma rolagem.
 * @param {{ kind: 'attack'|'check'|'save'|'initiative'|'deathSave'|'concentration'|'damage', ability?: string, skill?: string,
 *   proficient?: boolean, attackAbility?: string, weapon?: boolean }} roll
 * @returns {{ id: string, label: string, source: string, adv?: number, dis?: number, part?: object, autoFail?: boolean,
 *   d20Min?: number, critThreshold?: number, note?: string, defaultOn: boolean }[]}
 */
export function rollEffects(state, catalog, roll) {
  const out = [...conditionEffects(state, roll), ...modifierEffects(state, roll)];
  const { ids } = conditionList(state);

  out.push(...featureRiders(state, catalog, roll));
  out.push(...bridgedEffects(state, catalog, roll, ids));
  const hp = hpView(state, catalog.stats?.hpMax ?? 0);
  out.push(...proseEffects(catalog, roll, { conditionIds: [...ids], skipKeys: Object.keys(FEATURE_EFFECTS), bloodied: hp.max > 0 && hp.current <= hp.max / 2, raging: (state.modifiers ?? []).some((m) => m.label === 'Rage'), concentrating: !!state.concentration, skipNames: [...Object.keys(PASSIVES), ...PROSE_OWNED] }));

  out.push(...auraEffects(catalog, roll));

  const features = new Set(catalog.features ?? []);
  for (const [name, p] of Object.entries(PASSIVES)) {
    if (!features.has(name)) continue;
    if (p.critThreshold && roll.kind === 'attack' && roll.weapon) out.push({ id: `passive:${name}`, label: `${name[0].toUpperCase()}${name.slice(1)} (crit on ${p.critThreshold})`, source: name, critThreshold: p.critThreshold, defaultOn: true });
    if (p.totalMin && (roll.kind === 'check' || roll.kind === 'save') && roll.ability === p.totalMin) {
      const score = (catalog.checks?.abilities ?? []).find((a) => a.ability === p.totalMin)?.score ?? 0;
      out.push({ id: `passive:${name}`, label: `Indomitable Might (a total below ${score} counts as ${score})`, source: name, totalMin: score, defaultOn: true });
    }
    if (p.d20Min && roll.kind === 'check' && roll.proficient) out.push({ id: `passive:${name}`, label: `Reliable Talent (9 or lower counts as ${p.d20Min})`, source: name, d20Min: p.d20Min, defaultOn: true });
  }
  return roll.grip ? out.map((e) => (e.grip ? { ...e, defaultOn: e.grip === roll.grip } : e)) : out;
}

/**
 * Soma o que ficou ligado.
 * @returns {{ advantage: number, disadvantage: number, parts: object[], d20Min: number|null, critThreshold: number|null, autoFail: boolean, labels: string[], spends: object[] }}
 */
export function applyEffects(effects, enabledIds = null) {
  const on = (effects ?? []).filter((e) => (enabledIds ? enabledIds.includes(e.id) : e.defaultOn));
  return {
    advantage: on.reduce((s, e) => s + (e.adv ?? 0), 0),
    disadvantage: on.reduce((s, e) => s + (e.dis ?? 0), 0),
    parts: on.filter((e) => e.part).map((e) => e.part),
    d20Min: on.reduce((m, e) => (e.d20Min ? Math.max(m ?? 0, e.d20Min) : m), null),
    totalMin: on.reduce((m, e) => (e.totalMin ? Math.max(m ?? 0, e.totalMin) : m), null),
    critThreshold: on.reduce((m, e) => (e.critThreshold ? Math.min(m ?? 20, e.critThreshold) : m), null),
    autoFail: on.some((e) => e.autoFail),
    labels: on.map((e) => e.label),
    spends: on.filter((e) => e.spend).map((e) => e.spend),
    uses: on.filter((e) => e.once).map((e) => e.once),
    near: on.some((e) => e.near),
    twice: on.some((e) => e.twice),
    dice: on.find((e) => e.dice)?.dice ?? null,
    diceMin: on.reduce((m, e) => (e.diceMin ? Math.max(m ?? 0, e.diceMin) : m), null),
    forgo: on.reduce((s, e) => s + (e.forgo ?? 0), 0),
    forgoableMin: on.reduce((m, e) => (e.forgoableMin ? Math.max(m ?? 0, e.forgoableMin) : m), null),
    rerollOnes: on.some((e) => e.rerollOnes),
    elven: on.some((e) => e.elven),
    oncePerCast: on.filter((e) => e.oncePerCast).map((e) => e.id),
  };
}

/** O dado que a magia troca num alvo ferido, como efeito da rolagem (Toll the Dead). */
export function woundedEffects(attack) {
  const dice = attack?.damage?.wounded;
  return dice ? [{ id: 'wounded', label: 'The target is missing Hit Points', source: attack.name, dice, wounded: true, note: `${dice} instead of ${attack.damage.dice}`, defaultOn: false }] : [];
}

/** Os efeitos que dependem do alvo: o dado do ferido, pelo que a mesa sabe, e o extra contra o marcado (Hex), ligado só quando ele é um dos escolhidos. */
export function effectsByAim(effects, aim, keys) {
  if (!aim) return (effects ?? []).filter((e) => !e.on);
  const known = aim.targets.filter((t) => keys.includes(t.key) && t.hurt != null);
  const hurt = known.some((t) => t.hurt);
  return (effects ?? []).map((e) => {
    if (e.on) return { ...e, defaultOn: keys.some(Boolean) && keys.every((k) => !k || e.on.includes(k)) };
    if (e.wounded && known.length) return { ...e, defaultOn: hurt };
    return e.mark ? { ...e, defaultOn: keys.includes(e.mark) } : e;
  });
}

/** Numa magia de várias rolagens de dano, o extra de "one damage roll of that spell" já usado sai desligado, com a nota. */
export function castOnceEffects(effects, used = []) {
  return (effects ?? []).map((e) => (e.oncePerCast && used.includes(e.id) ? { ...e, defaultOn: false, note: 'Already added to an earlier damage roll of this casting' } : e));
}

/** As defesas com os modificadores e as condições (Rage, Petrified). */
export function effectiveDefenses(catalog, state) {
  const base = catalog.defenses ?? { resist: [], immune: [], vulnerable: [] };
  const resist = new Set(base.resist);
  const immune = new Set(base.immune ?? []);
  for (const m of state.modifiers ?? []) for (const r of m.resist ?? []) resist.add(r);
  for (const m of state.modifiers ?? []) for (const r of m.immune ?? []) immune.add(r);
  const { ids } = conditionList(state);
  const all = ids.some((id) => CONDITIONS[id]?.resistAll);
  if (all) for (const t of DAMAGE_TYPES) resist.add(t);
  return { ...base, resist: [...resist], immune: [...immune] };
}

/** A CA com os modificadores (Shield of Faith, o +1 do mestre). */
export function effectiveAc(catalog, state) {
  const base = catalog.stats?.ac;
  if (base == null) return null;
  const flat = (state.modifiers ?? []).reduce((s, m) => s + (Number(m.ac) || 0), 0);
  const acBase = Math.max(0, ...(state.modifiers ?? []).map((m) => Number(m.acBase) || 0));
  const floor = Math.max(0, ...(state.modifiers ?? []).map((m) => Number(m.acMin) || 0));
  let ac = base + flat;
  if (acBase && !catalog.stats?.hasArmor) {
    const own = (catalog.stats?.acBreakdown ?? []).find((b) => b.note === 'base')?.value ?? base;
    ac += Math.max(0, acBase + (catalog.rollData?.abilities?.dex?.mod ?? 0) - own);
  }
  return Math.max(ac, floor);
}

/** O deslocamento com as condições (zero, exaustão) e os modificadores. */
export function effectiveSpeed(catalog, state) {
  const base = catalog.stats?.speed;
  if (base == null) return null;
  const { ids, exhaustion } = conditionList(state);
  if (ids.some((id) => CONDITIONS[id]?.speedZero)) return 0;
  const bonus = (state.modifiers ?? []).reduce((s, m) => s + (Number(m.speed) || 0), 0);
  return Math.max(0, base + bonus - 5 * exhaustion) * speedTimes(state);
}

/** Quantas vezes o deslocamento se multiplica (Haste dobra). */
function speedTimes(state) {
  return (state.modifiers ?? []).reduce((k, m) => k * (m.speedTimes == null ? 1 : Number(m.speedTimes) || 0), 1);
}

/** Os sentidos da ficha com os dos efeitos ativos: o maior alcance de cada um. */
export function effectiveSenses(senses = {}, state = {}) {
  const out = { ...senses };
  for (const m of state.modifiers ?? []) {
    for (const [k, ft] of Object.entries(m.senses ?? {})) if (Number(ft) > (out[k] ?? 0)) out[k] = Number(ft);
  }
  return out;
}

/** Cada deslocamento com condições e exaustão; o bônus de modificador só a pé. */
export function effectiveSpeeds(catalog, state) {
  const speeds = catalog.stats?.speeds ?? {};
  const { ids, exhaustion } = conditionList(state);
  const zero = ids.some((id) => CONDITIONS[id]?.speedZero);
  const bonus = (state.modifiers ?? []).reduce((s, m) => s + (Number(m.speed) || 0), 0);
  const out = {};
  const extra = {};
  for (const m of state.modifiers ?? []) {
    for (const [mode, v] of Object.entries(m.speeds ?? {})) {
      const feet = v === 'walk' ? (speeds.walk?.feet ?? 0) + bonus : Number(v) || 0;
      if (feet > (extra[mode]?.feet ?? 0)) extra[mode] = { feet, note: m.label, ...(mode === 'fly' && (m.notes ?? []).some((n) => /\bhover\b/i.test(n)) ? { hover: true } : {}) };
    }
  }
  for (const [mode, s] of Object.entries({ ...extra, ...speeds })) {
    const own = s.feet + (mode === 'walk' ? bonus : 0);
    const raw = Math.max(own, extra[mode]?.feet ?? 0);
    const feet = zero ? 0 : Math.max(0, raw - 5 * exhaustion) * speedTimes(state);
    out[mode] = { ...s, feet, base: s.feet };
  }
  return out;
}

/** Um modificador com id e os campos de sempre. */
export function makeModifier(fields) {
  return { id: makeId(), source: 'manual', duration: 'manual', effects: [], ...fields };
}

/** O efeito curado de uma feature usada (Rage), ou null. */
export function featureModifier(action, catalog) {
  const make = FEATURE_EFFECTS[action?.key];
  return make ? makeModifier(make(catalog)) : null;
}

/** O efeito curado de uma magia lançada, com `self` (só em si mesmo), ou null. */
export function spellModifier(spell, catalog = null, ctx = {}) {
  const entry = SPELL_EFFECTS[String(spell?.name ?? '').toLowerCase()];
  if (!entry) return null;
  return {
    self: entry.self,
    modifier: makeModifier({ ...entry.make(catalog, { upcast: spell.mechanics?.upcast, ...ctx }), source: 'spell', ...(spell.concentration ? { concentration: spell.key } : {}) }),
  };
}

/** A escolha que o efeito curado da magia pede no lançamento (a perícia do Guidance, o tipo do Protection from Energy), ou null. */
export function spellEffectChoice(spell, catalog = null) {
  const c = SPELL_EFFECTS[String(spell?.name ?? '').toLowerCase()]?.choice;
  return c ? { message: c.message, options: c.options(catalog) } : null;
}

/** O que o efeito curado da magia faz em outros: null se só vale em quem a lança, e `aura` se vale para quem está perto. */
export function spellGiftOf(spell) {
  const entry = SPELL_EFFECTS[String(spell?.name ?? '').toLowerCase()];
  return entry && (entry.aura || !entry.self) ? { aura: !!entry.aura } : null;
}

/** O que a tela pergunta quando a magia marca um alvo (Hex, Hunter's Mark), ou null. */
export function spellMarks(spell) {
  return SPELL_EFFECTS[String(spell?.name ?? '').toLowerCase()]?.marks ?? null;
}

/** O efeito curado substitui a rolagem da magia (Bless, Hex) ou a magia continua com a rolagem dela (`rolls`: Fire Shield)? */
export function spellEffectReplacesRoll(spell) {
  const entry = SPELL_EFFECTS[String(spell?.name ?? '').toLowerCase()];
  return !!entry && !entry.rolls;
}

/** O efeito curado de uma magia lançada por outro, pelo nome, ou null. */
export function sourceModifier(name, ctx = {}) {
  const entry = SPELL_EFFECTS[String(name ?? '').toLowerCase()];
  return entry ? makeModifier({ ...entry.make(null, ctx), source: 'spell' }) : null;
}

const WARD_FEATURES = { 'aura of courage': ['frightened'], 'aura of devotion': ['charmed'] };
const WARD_EFFECTS = { 'Mind Blank': ['charmed'], "Heroes' Feast": ['frightened', 'poisoned'], Heroism: ['frightened'], 'Aura of Courage': ['frightened'] };

/** As condições a que a ficha é imune agora, e por quê; a aura de um aliado conta com a distância que ela tem. */
export function conditionWards(state, catalog) {
  const own = (catalog?.features ?? []).filter((f) => WARD_FEATURES[f]).map((f) => ({ ids: WARD_FEATURES[f], by: f.replace(/^.|(?<=of )./g, (c) => c.toUpperCase()) }));
  const near = (catalog?.allyAuras ?? []).flatMap((a) => (a.wards ?? []).map((id) => ({ ids: [id], by: `${a.name}'s aura, while you are within ${a.feet} feet` })));
  const on = (state?.modifiers ?? []).filter((m) => WARD_EFFECTS[m.label]).map((m) => ({ ids: WARD_EFFECTS[m.label], by: m.label }));
  return [...own, ...on, ...near];
}

/** O que a aura do personagem dá a quem está perto dele, ou null: não vale enquanto ele está sem agir. */
export function auraOf(state, catalog) {
  const features = catalog?.features ?? [];
  const wards = features.flatMap((f) => WARD_FEATURES[f] ?? []);
  if (!features.includes('aura of protection') || conditionList(state).ids.includes('incapacitated')) return null;
  return { save: Math.max(1, catalog.rollData?.abilities?.cha?.mod ?? 1), feet: features.includes('aura expansion') ? 30 : 10, ...(wards.length ? { wards } : {}) };
}

/** Termina a concentração e tira os modificadores que dependiam dela. */
export function endConcentrationOps(state) {
  if (!state.concentration) return [];
  return [
    { op: 'concentration', value: null },
    ...(state.modifiers ?? []).filter((m) => m.concentration).map((m) => ({ op: 'modifier', remove: m.id })),
    ...(state.summons ?? []).filter((g) => g.concentration).map((g) => ({ op: 'summon', remove: g.id })),
    ...(state.form?.concentration ? revertOps(state) : []),
  ];
}

/** A empunhadura padrão do ataque: duas mãos só quando a arma pede, ou a Lance sem escudo na mão. */
export function defaultGrip(attack, catalog = null) {
  const hands = attack?.hands ?? 'one';
  const shield = catalog?.shield && !catalog.shield.handsFree;
  if (hands === 'two') return 'two';
  if (hands === 'mounted') return shield ? 'one' : 'two';
  return 'one';
}

/** O contexto de rolagem de um ataque do catálogo (acerto ou dano), o mesmo da tela. */
export function attackRollContext(attack, kind = 'attack', catalog = null) {
  const hands = attack.hands ?? ((attack.properties ?? []).includes('2H') ? 'two' : attack.versatile ? 'versatile' : 'one');
  return {
    kind,
    weapon: attack.kind === 'weapon' || attack.kind === 'unarmed',
    attackRoll: attack.kind === 'weapon' || attack.kind === 'unarmed' || !!attack.attack || !!attack.toHit,
    melee: attack.range === 'melee',
    unarmed: attack.kind === 'unarmed',
    spell: attack.kind === 'spell' || attack.kind === 'cantrip',
    attackAbility: attack.ability,
    pact: !!attack.pact,
    cantrip: !!attack.cantrip,
    spellName: attack.kind === 'spell' || attack.kind === 'cantrip' ? attack.name : attack.cantripRoll ?? null,
    cantripRoll: attack.cantripRoll ?? null,
    school: attack.school ?? null,
    spellClass: attack.spellClass ?? null,
    types: attack.damage?.types ?? null,
    heavy: (attack.properties ?? []).includes('H'),
    ...(kind === 'damage' ? { hands, grip: defaultGrip(attack, catalog), twoHanded: hands === 'two', versatile: hands === 'versatile' || hands === 'mounted' } : {}),
  };
}

/** A soma dos efeitos LIGADOS por padrão que são número fixo (Archery, o extra da Rage), para a lista mostrar o que o diálogo rola. */
export function fixedRollBonus(state, catalog, roll) {
  let sum = 0;
  for (const e of rollEffects(state, catalog, roll)) {
    if (!e.defaultOn || !e.part) continue;
    try {
      const r = rollFormula(String(e.part.formula), { data: catalog.rollData ?? {} });
      if (!r.groups.length) sum += r.total;
    } catch {
      // ATENÇÃO: fórmula que não resolve não entra na soma; o diálogo a mostra como está.
    }
  }
  return sum;
}

/** O que um descanso tira: efeitos de feature e de magia sem concentração, e os manuais com a duração. */
export function restModifierOps(state, period) {
  return (state.modifiers ?? [])
    .filter((m) => (m.source !== 'manual' && !m.concentration && m.duration !== 'longRest')
      || m.duration === 'shortRest'
      || (period === 'lr' && (m.duration === 'longRest' || m.concentration)))
    .map((m) => ({ op: 'modifier', remove: m.id }));
}

/** O que ficar incapacitado termina: a concentração e o que não sobrevive a isso (a Rage). */
export function incapacitatedOps(state) {
  return [
    ...endConcentrationOps(state),
    ...(state.modifiers ?? []).filter((m) => m.endsOnIncapacitated).map((m) => ({ op: 'modifier', remove: m.id })),
  ];
}

/** O prazo que fica: a condição que já estava ligada sem prazo segue sem, e entre dois vale o maior. */
function longest(state, id, until) {
  return state.conditions?.[id] ? later(state.until?.[id], until) : until;
}

/** Liga, muda o nível ou tira uma condição, com o prazo opcional; incapacitar quebra concentração e Rage no mesmo evento. */
export function conditionEvent({ state, id, level, until = null, now = new Date() }) {
  const c = CONDITIONS[id];
  const time = level > 0 ? longest(state, id, until) : null;
  const ops = [{ op: 'condition', id, level, ...(time ? { until: time } : {}) }];
  const tired = state.conditions?.exhaustion ?? 0;
  const left = id === 'suffocation' ? airless(tired, state.conditions?.suffocation ?? 0, level) : tired;
  if (left !== tired) ops.push({ op: 'condition', id: 'exhaustion', level: left });
  const incapacitates = level > 0 && (id === 'incapacitated' || (c?.includes ?? []).includes('incapacitated'));
  if (incapacitates) ops.push(...incapacitatedOps(state));
  const name = conditionName(id);
  const label = level > 0 ? (c?.levels ? `${name} ${level}` : name) : `${name} ended`;
  return makeEvent('condition', { label, ops, payload: { id, level, ...(time ? { until: time } : {}), ...(left !== tired ? { lines: [`Exhaustion ${tired} to ${left}`] } : {}) } }, now);
}

/** Liga um modificador. */
export function modifierEvent({ modifier, now = new Date() }) {
  return makeEvent('modifier', { label: modifier.label, ops: [{ op: 'modifier', add: modifier }], payload: { added: true } }, now);
}

/** Tira um modificador. */
export function removeModifierEvent({ state, id, now = new Date() }) {
  const m = (state.modifiers ?? []).find((x) => x.id === id);
  return makeEvent('modifier', { label: `${m?.label ?? 'Effect'} ended`, ops: [{ op: 'modifier', remove: id }], payload: { added: false } }, now);
}

/** Um efeito ligado põe no máximo os dados de toda cura que o personagem recebe (Gift of the Ever-Living Ones). */
export function healDiceMaxed(state) {
  return (state?.modifiers ?? []).some((m) => m.healMax);
}
