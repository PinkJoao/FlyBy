// =============================================================================
// useOpenOnes: que campanhas têm a sessão aberta agora
// =============================================================================
// O QUE FAZ
//   Pergunta ao serviço de entrada por cada campanha guardada nos personagens deste aparelho. Serve ao "Join" do topo da ficha
//   (CampaignStrip) e ao do cartão na lista de personagens (Home).
//
// FUNÇÕES
//   useOpenOnes(cards, off): as chaves das campanhas abertas; `off` não pergunta nada.
//     look(): uma rodada de perguntas.
//
// DECISÕES E ARMADILHAS
//   - Olha ao abrir a tela, a cada 30 s e quando a página volta à frente; escondida, não olha. Só para quem tem campanha.
//   - Sem internet, nada aparece: o resto funciona igual.
//   - `cards` precisa ser a mesma lista entre as renderizações (store ou useMemo): outra lista recomeça a busca.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { isOpen } from '../session/guest';
import { mailboxBase } from '../session/mailbox';

const LOOK_MS = 30000;
const NONE = [];

/** As campanhas com a sessão aberta agora. */
export default function useOpenOnes(cards, off) {
  const [open, setOpen] = useState(NONE);
  useEffect(() => {
    const base = mailboxBase();
    if (off || !base || !cards.length) return undefined;
    let live = true;
    const look = async () => {
      if (document.hidden) return;
      const found = await Promise.all(cards.map((c) => isOpen({ base, secret: c.secret, pass: c.pass }).catch(() => false)));
      if (live) setOpen(cards.filter((_, i) => found[i]).map((c) => c.secret));
    };
    look();
    const timer = setInterval(look, LOOK_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [cards, off]);
  return off ? NONE : open;
}
