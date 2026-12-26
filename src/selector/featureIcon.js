// =============================================================================
// featureIcon: o desenho de uma feature ou de um traço, pelo que ele faz
// =============================================================================
// O QUE FAZ
//   Puro. Lê o nome e o texto e devolve o ícone do que aquilo faz: a asa do voo, a chama do fogo, o escudo da resistência, a lua do descanso. É
//   o que as escolas são para as magias (DDL-0492). A aba Features do jogo, a progressão da classe, os traços e os talentos usam o mesmo.
//
// FUNÇÕES
//   featureIcon(name, text): o nome do ícone (iconsData).
//
// DECISÕES E ARMADILHAS
//   - Primeiro o NOME, pelas palavras de regra que as edições repetem (Spellcasting, Extra Attack, Weapon Mastery); depois o texto, onde ganha
//     o assunto que aparece PRIMEIRO: a primeira frase diz o que a feature é, e as outras, os detalhes.
//   - Nenhuma lista de features por nome: conteúdo antigo, de terceiros e o que ainda vai sair passa pela mesma leitura.
//   - A ordem da lista só desempata duas pistas no mesmo ponto do texto: a mais específica vem antes ("fire damage" antes de "damage").
//   - O texto que não casa com nada ganha o genérico. Medido no espelho inteiro: ver o DDL-0492.
// -----------------------------------------------------------------------------

const BY_NAME = [
  [/^ability score improvement/i, 'stepBoosts'],
  [/^epic boon|^boon of/i, 'featCrown'],
  [/spellcasting|^pact magic|mystic arcanum|\bspells?$|cantrip/i, 'stepSpells'],
  [/extra attack|flurry|multiattack/i, 'featAttack'],
  [/weapon mastery|fighting style|martial versatility/i, 'itemWeapon'],
  [/^rage\b|\brage$|frenzy/i, 'featRage'],
  [/\bki\b|monk's focus|unarmed|martial arts|\bfist/i, 'featFist'],
  [/\baura\b/i, 'featAura'],
  [/^expertise|proficienc/i, 'proficiency'],
  [/companion|familiar|steed|\bbeast master/i, 'featCompanion'],
  [/bardic inspiration|\bsong\b/i, 'itemInstrument'],
  [/channel divinity|divine intervention|\bholy\b|sacred/i, 'featHoly'],
  [/sneak attack|assassinate/i, 'featDagger'],
  [/^evasion|dodge|parry|deflect/i, 'armorClass'],
  [/critical/i, 'featCrit'],
  [/\bsubclass$/i, 'originClass'],
];

const BY_TEXT = [
  [/\bfire damage|resistance to fire|\bflames?\b/i, 'featFire'],
  [/\bcold damage|resistance to cold|\bfrost\b/i, 'featCold'],
  [/\blightning damage|\bthunder damage|\bstorm\b/i, 'featStorm'],
  [/\bradiant damage|\bsunlight\b/i, 'featSun'],
  [/\bnecrotic damage|\bundead\b|raise dead|speak with dead/i, 'creatureUndead'],
  [/\bpoison(?:ed)?\b|\bacid damage/i, 'featPoison'],
  [/\bpsychic damage|telepath/i, 'featMind'],
  [/\bshape-?shift|\btransform|assume the form|polymorph|wild shape|\bhybrid form/i, 'featForm'],
  [/\bsummon|\bcompanion\b|\bfamiliar\b|\bsteed\b|stat block/i, 'featCompanion'],
  [/\bfly speed|\bflying speed|\bwings\b|\bhover\b/i, 'featWings'],
  [/\bteleport/i, 'featTeleport'],
  [/\binvisible\b|\bhide action|\bstealth\b|\bheavily obscured/i, 'featHidden'],
  [/\bfrightened\b|\bintimidat/i, 'condFrightened'],
  [/\bcharmed\b|\bpersua/i, 'condCharmed'],
  [/darkvision|blindsight|tremorsense|truesight|\bperception\b/i, 'featEye'],
  [/reduced? to 0 hit points|drop(?:ped)? to 0 hit points|death saving throw/i, 'featDeath'],
  [/temporary hit points|regain(?:s)? (?:a number of )?hit points|hit point maximum|\bheal(?:s|ing)?\b|restore/i, 'heal'],
  [/finish(?:ing|es)? a (?:short|long)|short rest\b(?! or)|\bhit (?:point )?dice\b/i, 'featRest'],
  [/\bspeed\b|\bdash\b|\bdisengage\b|\bdifficult terrain|\bclimb|\bswim|\bjump/i, 'dash'],
  [/\bresistance\b|\bimmun|armor class|\bac\b|\bhalf (?:as much|the) damage|\breduce the damage/i, 'armorClass'],
  [/\bcritical hit/i, 'featCrit'],
  [/\bunarmed strike/i, 'featFist'],
  [/\branged (?:weapon|attack)|\bbows?\b|\barrow|\bammunition/i, 'featBow'],
  [/\bcantrips?\b|\bspells?\b|spell slot/i, 'stepSpells'],
  [/\bproficien|\bexpertise\b|double your proficiency/i, 'proficiency'],
  [/\battack rolls?\b|\bextra damage|\bweapon\b|\bmelee\b|\battacks?\b/i, 'featAttack'],
  [/\badvantage on|\bsaving throws?\b|\bd20\b|\breroll|\bability check/i, 'dice'],
  [/\btools?\b|\bcraft|\binfusions?\b|\bmagic items?\b/i, 'itemTool'],
  [/\blanguages?\b|\bspeak\b/i, 'featTalk'],
  [/\binitiative\b/i, 'featAttack'],
  [/\bdamage\b/i, 'featAttack'],
  [/\bfeat\b/i, 'originFeat'],
  [/\btiny\b|\bsmall\b|\blarge\b/i, 'move'],
  [/\bability score/i, 'stepBoosts'],
];

/** O ícone de uma feature. */
export function featureIcon(name, text = '') {
  const named = BY_NAME.find(([re]) => re.test(name));
  if (named) return named[1];
  let best = null;
  for (const [re, icon] of BY_TEXT) {
    const at = re.test(name) ? -1 : text.search(re);
    if (at === -1 && !re.test(name)) continue;
    if (!best || at < best.at) best = { at, icon };
  }
  return best?.icon ?? 'sparkles';
}
