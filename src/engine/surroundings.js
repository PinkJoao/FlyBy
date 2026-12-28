// =============================================================================
// surroundings: o que o lugar faz com quem está nele (luz, neblina, vento, chuva, gelo)
// =============================================================================
// O QUE FAZ
//   Traduz cada condição da cena no que o app faz por ela: a Disadvantage em Perception e nos tiros, quem não vê no escuro, os lembretes de quem
//   começa ou termina a vez no gelo, no fogo, sem ar ou voando no vento forte, e a passiva que cai com a pouca luz.
//
// FUNÇÕES
//   isPlace(name), placeLines(name): se o app conhece o lugar, e o que ele faz ali, em frases.
//   readPlaces(raw): a lista de nomes conferida na chegada (a mesa do jogador).
//   placeLabel(name): o nome curto da pílula do jogador ("Dark").
//   sightOf(senses): { dark, fog }: vê no escuro (Darkvision) e vê sem os olhos (Blindsight). Aceita o texto do bloco e os pés da ficha.
//   perceptionEdges(places, senses): os efeitos de um teste de Perception.
//   strikeEdges({ places, senses, targets, ranged }): os de um ataque: o vento, quem ataca sem ver e o alvo que não vê (`targets[].senses`).
//   rollEdges({ places, senses, roll, targets }): um dos dois, pela rolagem.
//   dimmed(vitals, places): os sinais de um jogador com a passiva de Perception já descontada (5 com Disadvantage), e o porquê em `dim`.
//   placeReminders({ places, slot, before, fallen, done }): os lembretes da vez.
//   flierOf(speed): voa e cai? (tem deslocamento de voo, sem hover).
//   bodyOf({ con, defenses, speeds, heavy, senses }), readBody(raw): o que o mestre precisa saber do corpo de um jogador para o ambiente, e a
//     conferência na chegada: { con, resist, swims, heavy, flies, hovers, senses }. O voo conta mesmo com o deslocamento zerado por uma condição.
//   FALLS: as condições que derrubam quem voa. losesFlight(before, after): os sinais de um jogador, antes e agora: ele perdeu o voo?
//   Por dentro: blindIn(places, senses): o lugar em que alguém não vê nada, ou null.
//
// DECISÕES E ARMADILHAS
//   - Nada trava: cada efeito entra na janela da rolagem ligado e com o motivo, e um toque o desliga.
//   - No escuro total a regra é Blinded: o teste que precisa da visão FALHA, e o de ouvido não muda. O app não sabe qual é, então a falha é uma opção.
//   - Darkvision vê o escuro como pouca luz (Disadvantage em Perception, sem ficar Blinded), e a pouca luz como luz. Não ajuda na neblina.
//   - Na ficha do jogador o alvo não traz os sentidos (são do mestre): "cannot see you" vem desligado, e a pessoa pergunta.
//   - O vento só pesa em arma: a magia à distância não muda.
//   - As condições de um jogador ligado estão na ficha dele, e o registro da cena não as vê: a queda dele sai da mudança dos sinais, na chegada
//     (session/host). Quem paira não cai por uma condição, mas cai quando o voo acaba (a concentração do Fly).
// -----------------------------------------------------------------------------

const PERCEPTION = 'Disadvantage on Perception checks';
const PLACES = {
  'Dim Light': { short: 'Dim light', lines: [`${PERCEPTION}, unless the creature has Darkvision`, 'Passive Perception counts as 5 lower'] },
  Darkness: { short: 'Dark', lines: ['Who has no Darkvision cannot see: Disadvantage on their attacks, and attacks against them have Advantage', `With Darkvision it counts as dim light: ${PERCEPTION}`] },
  'Lightly Obscured': { short: 'Obscured', lines: [PERCEPTION, 'Passive Perception counts as 5 lower'] },
  'Heavily Obscured': { short: 'Heavily obscured', lines: ['Nobody can see: Disadvantage on their attacks, and attacks against them have Advantage', 'Blindsight still works'] },
  'Heavy Precipitation': { lines: [PERCEPTION, 'Open flames go out: end Burning on whoever has it'] },
  'Strong Wind': { lines: ['Disadvantage on ranged attacks with weapons', 'A flying creature lands at the end of its turn, or it falls (the DM gets a reminder)', 'Open flames go out and fog disperses'] },
  'Slippery Ice': { lines: ['Starting a turn on it: DC 10 Dexterity save or Prone (the DM gets a reminder)', 'Difficult Terrain'] },
  'Extreme Cold': { lines: ['Each hour that passes: DC 10 Constitution save or 1 Exhaustion', 'Resistance or Immunity to Cold passes on its own'] },
  'Extreme Heat': { lines: ['Each hour that passes with no water: Constitution save or 1 Exhaustion', 'DC 5 on the first hour, 1 more on each hour after', 'Medium or Heavy armor has Disadvantage; Resistance or Immunity to Fire passes'] },
  'Frigid Water': { lines: ['Safe for as many minutes as the Constitution score', 'Then each minute that passes: DC 10 Constitution save or 1 Exhaustion'] },
  'Deep Water': { lines: ['Each hour of swimming that passes: DC 10 Constitution save or 1 Exhaustion', 'A Swim Speed passes on its own'] },
  'High Altitude': { lines: ['Each hour of travel counts as 2 for how long they can travel in a day'] },
  'Thin Ice': { lines: ['It holds 3d10 x 10 pounds on each 10-foot square', 'When it breaks, everyone on it falls into frigid water'] },
};

const ON = { defaultOn: true };
const OFF = { defaultOn: false };

/** As condições que derrubam quem está voando. */
export const FALLS = ['prone', 'incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious', 'grappled', 'restrained'];

export const isPlace = (name) => Object.hasOwn(PLACES, name);
export const placeLines = (name) => PLACES[name]?.lines ?? [];
export const placeLabel = (name) => PLACES[name]?.short ?? name;

/** A lista de lugares conferida. */
export const readPlaces = (raw) => [...new Set((Array.isArray(raw) ? raw : []).filter((n) => typeof n === 'string' && isPlace(n)))];

/** O que alguém enxerga sem luz. */
export function sightOf(senses) {
  const has = (kind) => (Array.isArray(senses) ? senses.some((s) => new RegExp(kind, 'i').test(String(s))) : Number(senses?.[kind]) > 0);
  const fog = has('blindsight');
  return { fog, dark: fog || has('darkvision') || has('truesight') };
}

/** Quem não vê nada neste lugar. */
function blindIn(places, senses) {
  const { dark, fog } = sightOf(senses);
  if (places.includes('Heavily Obscured') && !fog) return 'Heavily Obscured';
  return places.includes('Darkness') && !dark ? 'Darkness' : null;
}

/** Os efeitos do lugar num teste de Perception. */
export function perceptionEdges(places, senses) {
  const { dark, fog } = sightOf(senses);
  const out = [];
  const worse = (name, note) => out.push({ id: `place:${name}`, label: name, source: name, dis: 1, ...(note ? { note } : {}), ...ON });
  if (places.includes('Heavy Precipitation')) worse('Heavy Precipitation');
  const blind = blindIn(places, senses);
  if (blind) out.push({ id: 'place:blind', label: `${blind}: it needs sight`, source: blind, autoFail: true, note: 'A check that needs sight fails here; one by ear does not change', ...OFF });
  else if (places.includes('Darkness') && !fog) worse('Darkness', 'Darkvision sees it as dim light');
  if (places.includes('Dim Light') && !dark) worse('Dim Light', 'To see; by ear, turn it off');
  if (places.includes('Lightly Obscured') && !fog) worse('Lightly Obscured', 'To see; by ear, turn it off');
  if (places.includes('Strong Wind')) out.push({ id: 'place:sand', label: 'Sandstorm', source: 'Strong Wind', dis: 1, note: 'Strong wind in a desert', ...OFF });
  return out;
}

/** Os efeitos do lugar num ataque. */
export function strikeEdges({ places, senses = null, targets = [], ranged = false }) {
  const out = [];
  if (ranged && places.includes('Strong Wind')) out.push({ id: 'place:wind', label: 'Strong Wind', source: 'Strong Wind', dis: 1, note: 'A ranged attack with a weapon', ...ON });
  const blind = blindIn(places, senses);
  if (blind) out.push({ id: 'place:unseen', label: 'Cannot see the target', source: blind, dis: 1, note: blind, ...ON });
  const thick = places.find((p) => p === 'Heavily Obscured' || p === 'Darkness');
  if (!thick || !targets?.length) return out;
  const on = targets.filter((t) => t.senses && blindIn(places, t.senses)).map((t) => t.key);
  const base = { id: 'place:lost', label: 'Target: cannot see you', source: thick, adv: 1, ...OFF };
  if (on.length) out.push({ ...base, note: thick, on });
  else if (targets.some((t) => !t.senses)) out.push({ ...base, note: 'If it cannot see you here' });
  return out;
}

/** Os efeitos do lugar numa rolagem. */
export function rollEdges({ places, senses, roll, targets = [] }) {
  if (!places?.length) return [];
  if (roll.kind === 'attack') return strikeEdges({ places, senses, targets, ranged: !!roll.ranged });
  return roll.kind === 'check' && roll.skill === 'prc' ? perceptionEdges(places, senses) : [];
}

/** Os sinais de um jogador com a passiva de Perception que o lugar permite. */
export function dimmed(vitals, places) {
  const why = vitals?.passives?.prc == null ? null : perceptionEdges(places, vitals.body?.senses ?? null).find((e) => e.dis && e.defaultOn);
  return why ? { ...vitals, dim: why.label, passives: { ...vitals.passives, prc: vitals.passives.prc - 5 } } : vitals;
}

const SENSES = ['darkvision', 'blindsight', 'truesight'];

/** O corpo de um jogador, no que o ambiente pesa. */
export function bodyOf({ con, defenses = {}, speeds = {}, heavy = false, senses = {} }) {
  const resist = [...(defenses.resist ?? []), ...(defenses.immune ?? [])].filter((t) => t === 'cold' || t === 'fire');
  const sees = Object.fromEntries(SENSES.filter((k) => Number(senses[k]) > 0).map((k) => [k, Number(senses[k])]));
  const flies = Math.max(Number(speeds.fly?.feet) || 0, Number(speeds.fly?.base) || 0) > 0;
  const hovers = flies && (!!speeds.fly.hover || /\bhover\b/i.test(speeds.fly.note ?? ''));
  return { con, resist: [...new Set(resist)], swims: Number(speeds.swim?.feet) > 0, heavy: !!heavy, flies, hovers, senses: sees };
}

/** O mesmo, conferido, ou null. */
export function readBody(raw) {
  if (!raw || !Number.isFinite(raw.con)) return null;
  const feet = (v) => Math.min(2000, Math.max(0, Math.trunc(Number(v) || 0)));
  return {
    con: Math.min(30, Math.max(1, Math.trunc(raw.con))),
    resist: (Array.isArray(raw.resist) ? raw.resist : []).filter((t) => t === 'cold' || t === 'fire').slice(0, 2),
    swims: raw.swims === true,
    heavy: raw.heavy === true,
    flies: raw.flies === true,
    hovers: raw.hovers === true,
    senses: Object.fromEntries(SENSES.map((k) => [k, feet(raw.senses?.[k])]).filter(([, n]) => n)),
  };
}

/** Voa, e cai quando perde o voo? */
export const flierOf = (speed) => !!speed?.fly && !speed.canHover && !(typeof speed.fly === 'object' && /hover/i.test(speed.fly.condition ?? ''));

/** O jogador perdeu o voo entre estes sinais e os de agora? */
export function losesFlight(before, after) {
  if (!before?.body?.flies || !after?.body) return false;
  if (!after.body.flies) return true;
  const down = (v) => (v.conditions ?? []).map((c) => String(c).toLowerCase()).filter((c) => FALLS.includes(c));
  return !before.body.hovers && down(after).some((c) => !down(before).includes(c));
}

/** Os lembretes do lugar e dos estados que ele deixa: `slot` começa a vez, `before` a terminou, `fallen` perdeu o chão agora. */
export function placeReminders({ places, slot, before, fallen = [], done }) {
  const out = [];
  const add = (who, kind, text) => {
    const key = `${kind}:${who.member}`;
    if (!done(key)) out.push({ kind, key, label: `${who.name} · ${text}`, member: who.member, name: who.name });
  };
  const has = (who, name) => who?.conditions.includes(name);
  if (has(before, 'Suffocation')) add(before, 'choke', 'no air, +1 Exhaustion');
  if (before?.flies && places.includes('Strong Wind')) add(before, 'wind', 'in the air? It lands or falls');
  if (has(slot, 'Burning')) add(slot, 'burn', 'burning, 1d4 fire');
  if (slot && places.includes('Slippery Ice')) add(slot, 'ice', 'on the ice? Dexterity save');
  for (const who of fallen) add(who, 'fall', 'was it in the air? It falls');
  return out;
}
