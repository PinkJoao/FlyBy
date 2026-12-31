// =============================================================================
// until: até quando uma condição ou um efeito dura, contado pela ordem da vez
// =============================================================================
// O QUE FAZ
//   As regras medem quase tudo por uma vez: "until the end of its next turn", "until the start of the ghoul's next turn". Aqui
//   esse prazo vira um dado simples, { key, name, when, round, minute? }: de quem é a vez, o começo ou o fim dela, e a rodada.
//   Serve à ficha do jogador e à cena do mestre, que leem o mesmo relógio: { keys, turn, round }, os lugares da ordem, o de agora
//   e a rodada.
//
// FUNÇÕES
//   untilOf(who, when, clock): o prazo pela PRÓXIMA vez de alguém. minuteOf(who, clock): 1 minuto, 10 rodadas.
//   isOver(until, clock): o prazo passou?
//   untilText(until, you): por extenso; `you`, a chave de quem lê. leaveText(until, you): o mesmo, começando com minúscula.
//   untilChoices({ target, source, clock }): as opções da janela "How long?". untilFor(until, target, other, clock): a escolhida para um alvo, na vez de outro.
//   readTime(text, self): o prazo que um texto de regra diz: { whose: 'target'|'source', when }, { minute: true }, ou null.
//   timeOf(time, { target, source, clock }): esse prazo na ordem de agora, ou null fora de um combate.
//   timedEffect(effect, who): o efeito de um turno com o prazo resolvido para um alvo.
//   readUntil(raw): um prazo que chegou de fora, conferido, ou null.
//   endsOnDamage(text): o texto diz que o efeito acaba quando o alvo sofre dano?
//   later(a, b): o prazo que acaba depois; sem prazo dura mais do que qualquer um.
//   nextRound(key, clock): a rodada da próxima vez de um lugar. esc(text): um nome seguro numa expressão regular.
//   soloClock(combat): o relógio do combate da ficha sozinha, com uma vez por rodada.
//
// DECISÕES E ARMADILHAS
//   - "Next turn" na própria vez é a da rodada seguinte; quem ainda não agiu nesta rodada tem a próxima vez nela.
//   - Quem saiu da ordem não prende ninguém: sem o lugar dele, o prazo acaba quando a rodada passa.
//   - O fim de uma vez só se vê quando a seguinte começa: por isso "end" espera o relógio passar do lugar.
//   - Num bloco de monstro, "its" depois de "the target has" é o alvo; o nome do próprio monstro é a fonte. Numa magia ou feature a fonte
//     é "your".
// -----------------------------------------------------------------------------

const WHEN = ['start', 'end'];

export const SOLO = 'you';

/** O relógio de uma ficha fora da mesa. */
export const soloClock = (combat) => (combat ? { keys: [SOLO], turn: SOLO, round: combat.round } : null);

/** A rodada da próxima vez de um lugar. */
function nextRound(key, { keys, turn, round }) {
  return keys.indexOf(key) > keys.indexOf(turn) ? round : round + 1;
}

/** O prazo pela próxima vez de alguém. */
export function untilOf(who, when, clock) {
  return { key: who.key, name: who.name, when, round: nextRound(who.key, clock) };
}

/** Um minuto: dez rodadas, contadas de quem o começou. */
export function minuteOf(who, clock) {
  return { key: who.key, name: who.name, when: 'start', round: clock.round + 10, minute: true };
}

/** O prazo passou? */
export function isOver(until, clock) {
  if (!until || !clock) return false;
  if (clock.round !== until.round) return clock.round > until.round;
  const place = clock.keys.indexOf(until.key);
  const now = clock.keys.indexOf(clock.turn);
  if (place === -1 || now === -1) return false;
  return until.when === 'start' ? now >= place : now > place;
}

/** O prazo por extenso, com minúscula. */
export function leaveText(until, you = null) {
  if (!until) return '';
  if (until.minute) return `for 1 minute (until round ${until.round})`;
  return `until the ${until.when} of ${until.key === you ? 'your' : `${until.name}'s`} next turn`;
}

/** O prazo por extenso. */
export const untilText = (until, you = null) => leaveText(until, you).replace(/^./, (c) => c.toUpperCase());

/** As opções da janela. */
export function untilChoices({ target, source = null, clock }) {
  const people = [target, ...(source && source.key !== target.key ? [source] : [])];
  return [...people.flatMap((who) => ['end', 'start'].map((when) => untilOf(who, when, clock))), minuteOf(source ?? target, clock)];
}

/** O mesmo prazo para outro alvo: o que era da vez de um passa a ser da vez dele. */
export function untilFor(until, target, other, clock) {
  return until && !until.minute && until.key === target.key && until.when ? untilOf(other, until.when, clock) : until;
}

const esc = (s) => String(s).replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');

/** O prazo que um texto de regra diz. */
export function readTime(text, self = []) {
  const plain = String(text ?? '').replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1');
  const turn = plain.match(/until the (start|end) of ([^.,;]{1,40}?)(?:'s|’s)? next turn/i);
  if (turn) {
    const whose = turn[2].toLowerCase();
    const mine = whose === 'your' || self.some((n) => new RegExp(`\\b${esc(String(n).toLowerCase())}$`).test(whose));
    return { whose: mine ? 'source' : 'target', when: turn[1].toLowerCase() };
  }
  return /for 1 minute\b/i.test(plain) ? { minute: true } : null;
}

/** O prazo de um texto na ordem de agora. */
export function timeOf(time, { target, source, clock }) {
  if (!time || !clock) return null;
  if (time.minute) return minuteOf(source ?? target, clock);
  const who = time.whose === 'source' ? source : target;
  return who ? untilOf(who, time.when, clock) : null;
}

/** Um efeito com o `time` dele resolvido para um alvo: `until` na condição, ou no modificador. */
export function timedEffect(effect, who) {
  const until = effect.until ?? timeOf(effect.time, who);
  if (!until) return effect;
  return effect.modifier ? { ...effect, modifier: { ...effect.modifier, until } } : { ...effect, until };
}

/** Um prazo que chegou de fora. */
export function readUntil(raw) {
  const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const key = text(raw?.key, 200);
  const round = Number.isInteger(raw?.round) && raw.round > 0 && raw.round < 100000 ? raw.round : null;
  if (!key || !round || !WHEN.includes(raw.when)) return null;
  return { key, name: text(raw.name, 60) || 'their', when: raw.when, round, ...(raw.minute ? { minute: true } : {}) };
}

/** O efeito acaba quando o alvo sofre dano? */
export const endsOnDamage = (text) => /(?:until|ends?)\b[^.]{0,120}\btakes? (?:any )?damage/i.test(String(text ?? '').replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1'));

/** O prazo que acaba depois. */
export function later(a, b) {
  if (!a || !b) return null;
  return b.round > a.round ? b : a;
}
