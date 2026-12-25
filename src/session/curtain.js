// =============================================================================
// curtain: enquanto o dado de quem rolou está na tela, nada sai deste aparelho
// =============================================================================
// O QUE FAZ
//   A rolagem é gravada antes de o dado parar, e quem recebe não vê dado nenhum: sem isto, o alvo sabia o resultado antes de quem
//   rolou. Com a cortina levantada, tudo o que a sessão mandaria (o golpe, o dano, os PV, a ordem, a rolagem da mesa) espera na fila, e
//   sai na ordem quando o dado some.
//
// FUNÇÕES
//   raiseCurtain(): o dado entrou na tela. dropCurtain(): saiu; manda o que esperava.
//   diceUp(): há um dado na tela?
//   afterDice(fn): faz agora, ou quando o dado sair. diceEnd(): o mesmo, como promessa.
//
// DECISÕES E ARMADILHAS
//   - Uma regra só, no ponto de saída (store/sessionStore): uma mecânica nova já nasce no tempo certo (DDL-0456).
//   - Quem levanta é o useRollStage, ANTES de o evento ser gravado: gravar já manda a rolagem para a mesa.
//   - A página que fecha ou a tela que sai no meio soltam a fila na hora; MAX_MS solta se nada disso acontecer.
// -----------------------------------------------------------------------------

const MAX_MS = 12_000;

let up = false;
let waiting = [];
let limit = null;

/** O dado saiu da tela: o que esperava vai, na ordem. */
export function dropCurtain() {
  clearTimeout(limit);
  up = false;
  const out = waiting;
  waiting = [];
  out.forEach((fn) => fn());
}

/** O dado entrou na tela. */
export function raiseCurtain() {
  up = true;
  clearTimeout(limit);
  limit = setTimeout(dropCurtain, MAX_MS);
}

/** Há um dado na tela? */
export const diceUp = () => up;

/** Faz agora, ou quando o dado sair. */
export function afterDice(fn) {
  if (up) waiting.push(fn);
  else fn();
}

/** Resolve quando não há dado na tela. */
export const diceEnd = () => new Promise((resolve) => { afterDice(resolve); });

globalThis.addEventListener?.('pagehide', dropCurtain);
