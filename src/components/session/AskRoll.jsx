// =============================================================================
// AskRoll: o botão que pede a rolagem à ficha de um jogador
// =============================================================================
// O QUE FAZ
//   Fica embaixo do total de um jogador, nas janelas de teste do mestre: pede, mostra que espera, e deixa pedir de novo.
//
// FUNÇÕES
//   AskRoll(props): `name`, `state` (hooks/useAskedChecks: null, 'asked' ou o total) e `onAsk()`.
//
// DECISÕES E ARMADILHAS
//   - O botão nunca some enquanto a janela está aberta: sumir com o foco nele deixava o Esc sem fechar a janela.
// -----------------------------------------------------------------------------

import Button from '../common/Button';

export default function AskRoll({ name, state, onAsk }) {
  return (
    <Button size="sm" busy={state === 'asked'} busyLabel={`Waiting for ${name}`} onClick={onAsk}>
      {Number.isFinite(state) ? `Ask ${name} again` : `Ask ${name} to roll`}
    </Button>
  );
}
