// =============================================================================
// bodyActs: o que se faz com o fogo e a falta de ar, na linha da condição
// =============================================================================
// FUNÇÕES
//   bodyActs({ onPutOut, onBurn, onChoke }): os botões de cada condição, por id, como a ConditionsList os lê: { [id]: [{ label, title, onClick }] }.
//
// DECISÕES E ARMADILHAS
//   - A ficha do jogador e a da criatura dizem as mesmas palavras. Voltar a respirar é o X da linha, que devolve a Exhaustion.
// -----------------------------------------------------------------------------

export const bodyActs = ({ onPutOut, onBurn, onChoke }) => ({
  burning: [
    { label: 'Put it out', title: 'Takes the action, and leaves you Prone', onClick: onPutOut },
    { label: '1d4 fire', title: 'The damage at the start of the turn', onClick: onBurn },
  ],
  suffocation: [{ label: 'No air: +1', title: '1 more Exhaustion, at the end of a turn with no air', onClick: onChoke }],
});
