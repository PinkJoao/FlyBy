// =============================================================================
// playMove: os jeitos de se mover num turno, e o que cada um custa
// =============================================================================
// O QUE FAZ
//   Diz como alguém pode se mover agora (andar, engatinhar, escalar, nadar, voar, cavar, os dois saltos, levantar e deitar), com o
//   deslocamento usado, o custo de cada pé e o alcance de um salto. Vale para o jogador e para a criatura do mestre.
//
// FUNÇÕES
//   jumpReach({ scores, mods, features }): { long, high }: os dois saltos com corrida, em pés.
//   moveWays({ speeds, reach, prone, standFeet, jumpSpell }): a lista de { id, label, rule, past, speed, per, terrain, note, max?, flat?, pose? }.
//     `per`: os pés de movimento por pé andado. `max`: o salto com corrida. `flat`: o custo fixo. `pose`: levantar ou deitar, sem distância.
//   wayCost(way, feet, { difficult }): os pés de movimento que `feet` pés custam.
//   wayMax(way, running): o salto com corrida, ou parado (metade); null no que não é salto.
//   moveText(way, feet, cost): "Climbed 15 ft (30 ft of movement)".
//
// DECISÕES E ARMADILHAS
//   - Engatinhar, e escalar ou nadar sem o deslocamento próprio, custam 1 pé a mais por pé; Difficult Terrain, mais 1. Num salto cada pé
//     custa um, e o terreno só importa na queda.
//   - Quem tem o deslocamento próprio (Climb Speed) usa ele, e o que sobra conta a partir dele.
//   - O alcance do salto é um aviso, nunca um limite: o mestre pode deixar ir além com um teste.
//   - O Second-Story Work salta com Dexterity; a magia Jump é um jeito à parte: até 30 pés por 10 de movimento.
// -----------------------------------------------------------------------------

/** Os dois saltos com corrida, em pés. */
export function jumpReach({ scores = {}, mods = {}, features = [] }) {
  const ab = features.includes('second-story work') && (scores.dex ?? 0) > (scores.str ?? 0) ? 'dex' : 'str';
  return { long: Math.max(0, scores[ab] ?? 0), high: Math.max(0, 3 + (mods[ab] ?? 0)) };
}

/** Os jeitos de se mover agora. */
export function moveWays({ speeds = {}, reach = null, prone = false, standFeet = null, jumpSpell = false }) {
  const walk = speeds.walk?.feet ?? 0;
  const slow = (id, label, past, rule) => {
    const own = speeds[id]?.feet;
    return { id, label, past, rule, speed: own ?? walk, per: own ? 1 : 2, terrain: true, note: own ? null : `Each foot costs 2 without a ${label} Speed` };
  };
  const own = (id, label, past, rule) => (speeds[id]?.feet ? [{ id, label, past, rule, speed: speeds[id].feet, per: 1, terrain: true, note: null }] : []);
  return [
    ...(prone && standFeet != null ? [{ id: 'stand', label: 'Stand up', pose: 'stand', flat: standFeet, speed: walk, note: `Standing up costs ${standFeet} ft of movement` }] : []),
    { id: 'walk', label: 'Walk', past: 'Moved', rule: 'Speed', speed: walk, per: 1, terrain: true, note: null },
    { id: 'crawl', label: 'Crawl', past: 'Crawled', rule: 'Crawling', speed: walk, per: 2, terrain: true, note: 'Each foot costs 2' },
    slow('climb', 'Climb', 'Climbed', 'Climbing'),
    slow('swim', 'Swim', 'Swam', 'Swimming'),
    ...own('fly', 'Fly', 'Flew', 'Flying'),
    ...own('burrow', 'Burrow', 'Burrowed', 'Burrow Speed'),
    ...(reach ? [
      { id: 'longJump', label: 'Long Jump', past: 'Jumped', rule: 'Long Jump', speed: walk, per: 1, max: reach.long, note: 'Landing in Difficult Terrain asks a DC 10 Dexterity (Acrobatics) check, or you fall Prone' },
      { id: 'highJump', label: 'High Jump', past: 'Jumped up', rule: 'High Jump', speed: walk, per: 1, max: reach.high, note: 'With your arms up you reach 1½ times your height above the jump' },
    ] : []),
    ...(jumpSpell ? [{ id: 'jumpSpell', label: 'Jump spell', past: 'Jumped', rule: 'Jumping', speed: walk, per: 0, flat: 10, max: 30, always: true, note: 'Once on each of your turns: up to 30 ft for 10 ft of movement' }] : []),
    ...(prone ? [] : [{ id: 'drop', label: 'Drop Prone', pose: 'drop', flat: 0, speed: walk, note: 'It costs no movement. Standing up again does' }]),
  ];
}

/** Os pés de movimento que uma distância custa. */
export function wayCost(way, feet, { difficult = false } = {}) {
  if (way.flat != null) return way.pose || feet > 0 ? way.flat : 0;
  return feet * (way.per + (difficult && way.terrain ? 1 : 0));
}

/** Até onde vai o salto, ou null. */
export function wayMax(way, running) {
  if (way.max == null) return null;
  return running || way.always ? way.max : Math.floor(way.max / 2);
}

/** O movimento feito, em palavras. */
export function moveText(way, feet, cost) {
  return `${way?.past ?? 'Moved'} ${feet} ft${cost !== feet ? ` (${cost} ft of movement)` : ''}`;
}
