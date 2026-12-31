// =============================================================================
// rollPeek: a conta que a ficha aberta faria, para os cartões da mesa
// =============================================================================
// O QUE FAZ
//   O cartão do acerto e o da salvaguarda pedida moram fora da ficha (session/PlayerCalls), e a conta mora nela (pages/Play). A ficha aberta
//   deixa aqui a função que responde por ela; sem ficha aberta, o botão diz só "Roll damage" e abre a janela na ficha.
//
// FUNÇÕES
//   setPeek(fn): a ficha põe a função, ou a tira com null.
//   peekHit(hit): { roll, again, riders } de um acerto: `roll`, { label, die, mode } do dano, ou null se há o que escolher; `again`, quantos ataques restam; `riders`, o que
//     mais ele permite (timely.hitRiders).
//   peekAsk(ask): { label, die, mode } de uma salvaguarda ou teste que o mestre pediu, ou null.
//
// DECISÕES E ARMADILHAS
//   - É uma função e não um estado: a conta muda com cada efeito, e só importa no instante em que o cartão se desenha.
// -----------------------------------------------------------------------------

let peek = null;

export const setPeek = (fn) => {
  peek = fn;
};

/** O que um acerto vai rolar. */
export const peekHit = (hit) => peek?.hit(hit) ?? { roll: null, again: 0, riders: [] };

/** O que um pedido do mestre vai rolar. */
export const peekAsk = (ask) => peek?.ask(ask) ?? null;
