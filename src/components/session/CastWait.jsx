// =============================================================================
// CastWait: a magia de um monstro espera quem pode interrompê-la
// =============================================================================
// O QUE FAZ
//   A janela do mestre entre escolher a magia e ela sair, só quando um jogador ligado tem como pará-la (Counterspell). Mostra o tempo dele e, se ele
//   a usa, a salvaguarda a rolar.
//
// FUNÇÕES
//   CastWait({ calls }): `calls` são [{ to, id, name }], um chamado por jogador. Fecha com 'go' (a magia segue), ou com o cartão da ação que a
//     interrompe ({ item }, e `skip` se o mestre decide que ela não vale).
//
// DECISÕES E ARMADILHAS
//   - O prazo é o da tela do jogador (session/beats), que para enquanto ele escolhe. Sem notícia nenhuma dele (a tela apagada), a magia segue sozinha.
//   - A notícia do prazo e a da ação não chegam juntas: depois de "uses Counterspell" ainda se espera a ação.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { ABILITY_NAME } from '../../engine/playChecks';
import { REACT_MS } from '../../session/beats';
import useSessionStore from '../../store/sessionStore';
import Button from '../common/Button';
import { useDialogClose } from '../common/dialogContext';
import PanelFoot from '../common/PanelFoot';
import panel from '../play/PlayPanels.module.css';
import { Countdown } from './CardStage';

const SILENT_MS = REACT_MS + 3000;
const AFTER_MS = 800;
const NONE = [];

export default function CastWait({ calls }) {
  const close = useDialogClose();
  const acts = useSessionStore((s) => s.host?.acts) ?? NONE;
  const watches = useSessionStore((s) => s.host?.watches) ?? NONE;
  const [seen, setSeen] = useState(false);
  const item = acts.find((a) => calls.some((c) => c.id === a.act.counter));
  const news = watches.filter((w) => calls.some((c) => c.id === w.id));
  const open = news.some((w) => !w.end);
  const used = news.find((w) => w.end === 'reacted');
  if (open && !seen) setSeen(true);
  useEffect(() => {
    if (item || open) return undefined;
    const t = setTimeout(() => close('go'), used ? REACT_MS : seen ? AFTER_MS : SILENT_MS);
    return () => clearTimeout(t);
  }, [item, open, used, seen, close]);
  if (item) {
    const { act } = item;
    return (
      <div className={panel.form}>
        <p className={panel.note}>{`${calls.find((c) => c.id === act.counter).name} uses ${act.name}. ${act.save ? `On a failed DC ${act.save.dc} ${ABILITY_NAME[act.save.ability]} save, the spell fails.` : ''}`}</p>
        <PanelFoot>
          <Button onClick={() => close({ item, skip: true })}>It has no effect</Button>
          <Button variant="primary" onClick={() => close({ item })}>Roll the save</Button>
        </PanelFoot>
      </div>
    );
  }
  return (
    <div className={panel.form}>
      {calls.map((c) => {
        const w = news.find((x) => x.id === c.id);
        return (
          <p key={c.id} className={panel.note} role="status">
            {w?.end === 'reacted' ? `${c.name} uses ${w.what ?? 'a reaction'}` : w?.choosing ? `${c.name} is choosing a reaction` : `${c.name} can stop it with a reaction`}
            {w && !w.end && w.ms != null && <Countdown key={w.n} ms={w.ms} />}
          </p>
        );
      })}
      <PanelFoot>
        <Button variant="primary" onClick={() => close('go')}>Go on</Button>
      </PanelFoot>
    </div>
  );
}
