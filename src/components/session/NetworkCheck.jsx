// =============================================================================
// NetworkCheck: esta rede aceita jogar de longe?
// =============================================================================
// O QUE FAZ
//   "Check my network": pergunta o endereço deste aparelho na internet e diz se quem está em outro lugar costuma conseguir se
//   ligar a ele, e o que tentar quando não.
//
// FUNÇÕES
//   NetworkCheck(): o conteúdo da janela, que mede ao abrir.
//
// DECISÕES E ARMADILHAS
//   - É uma previsão, e a frase diz isso: a ligação depende das duas redes. Só a rede difícil é certa, e mesmo ela joga com quem tem uma boa.
//   - Na mesma casa nada disto importa, e toda resposta ruim lembra isso.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { checkNetwork } from '../../session/net';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import Spinner from '../common/Spinner';
import { useDialogClose } from '../common/dialogContext';
import styles from './Session.module.css';

const SAME_ROOM = 'Playing with everyone on the same Wi-Fi works as always.';

const VERDICTS = {
  open: { good: true, title: 'Ready to play from far away', lines: ['Other people should be able to connect to this device over the internet. The other network counts too, so ask them to run this check.'] },
  hard: { title: 'This network may refuse players from far away', lines: ['It gives this device a new address for every connection, so the others cannot find it. Mobile data and work networks often do this.', 'Try home Wi-Fi, or another network, and check again.', SAME_ROOM] },
  blocked: { title: 'This network blocks the connection', lines: ['Nothing on the internet answered. Work, school and hotel networks, and some VPNs, do this.', 'Turn the VPN off or try another network, and check again.', SAME_ROOM] },
  offline: { title: 'No internet right now', lines: ['Connect to the internet and check again.', SAME_ROOM] },
};

export default function NetworkCheck() {
  const close = useDialogClose();
  const [turn, setTurn] = useState(0);
  const [found, setFound] = useState(null);

  useEffect(() => {
    let live = true;
    checkNetwork().then((r) => live && setFound(r), () => live && setFound({ verdict: 'blocked' }));
    return () => {
      live = false;
    };
  }, [turn]);

  const now = found && VERDICTS[found.verdict];
  return (
    <div className={styles.panel}>
      <p className={styles.status} role="status">
        {now ? <span className={`${styles.dot} ${now.good ? styles.on : styles.off}`} aria-hidden="true" /> : <Spinner />}
        {now ? now.title : 'Checking this network'}
      </p>
      {now?.lines.map((line) => <p key={line}>{line}</p>)}
      {found?.verdict === 'hard' && found.ip6 && <p>It also has a newer kind of address (IPv6), which can still connect when the other network has one too.</p>}
      <PanelFoot>
        <Button disabled={!found} onClick={() => { setFound(null); setTurn(turn + 1); }}>Check again</Button>
        <Button variant="primary" onClick={() => close()}>Done</Button>
      </PanelFoot>
    </div>
  );
}
