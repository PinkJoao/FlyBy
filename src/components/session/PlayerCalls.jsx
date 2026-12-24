// =============================================================================
// PlayerCalls: o que o mestre pede ao jogador, por cima de qualquer página
// =============================================================================
// O QUE FAZ
//   O cartão "Roll initiative" quando o mestre chama o combate, e um por pedido dele à ficha: o dano, a cura e as condições, já
//   feitos, com Undo e o save de concentração; a salvaguarda e o teste, com o botão de rolar; e a imagem que ele mostra. Os botões abrem a ficha em jogo, e ela faz.
//
// FUNÇÕES
//   PlayerCalls(): os cartões, ou nada.
//   Card({ label, title, text, children }): um cartão com os botões dentro.
//   AskCard({ item, open, here }): o de um pedido; `open` leva à ficha, `here` diz se ela já está aberta em jogo.
//
// DECISÕES E ARMADILHAS
//   - A rolagem é da ficha (os bônus, os efeitos, o dado na tela): aqui só se deixa o recado, que o Play lê.
//   - Some enquanto uma janela está aberta: a da própria rolagem ficaria por baixo dele.
//   - O cartão do que já foi feito fica até o OK ou até o pedido seguinte ser feito: o celular pode estar na mesa.
// -----------------------------------------------------------------------------

import { useLocation, useNavigate } from 'react-router-dom';
import { askText } from '../../engine/sessionAsk';
import useDialogStore from '../../store/dialogStore';
import { showImageViewer } from '../../store/imageViewerStore';
import useSessionStore, { sawPicture, setAsk, setTodo } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import Button from '../common/Button';
import Card from './SessionCard';

/** O cartão de um pedido do mestre. */
function AskCard({ item, open, here }) {
  const { id, ask, done } = item;
  const askFirst = useSettingsStore((s) => s.askFirst);
  const title = `${ask.from || 'The DM'}: ${askText(ask)}`;
  const act = (patch) => () => {
    setAsk(id, patch);
    open();
  };
  if (done) {
    return (
      <Card title={title} text={done.text}>
        {done.dc && <Button variant="primary" onClick={() => { setTodo({ concentration: done.dc }); setAsk(id); open(); }}>{`Concentration, DC ${done.dc}`}</Button>}
        <Button onClick={act({ back: 'you' })}>Undo</Button>
        <Button variant={done.dc ? 'default' : 'primary'} onClick={() => setAsk(id)}>OK</Button>
      </Card>
    );
  }
  if (ask.what === 'save') {
    const text = ask.amount ? `${ask.amount} ${ask.type ? `${ask.type} ` : ''}damage on a failure, ${ask.onSave === 'none' ? 'none' : 'half'} on a success. Your sheet takes it for you.` : 'The result goes straight to the DM.';
    return <Card title={title} text={text}><Button variant="primary" onClick={act({ go: true })}>Roll the save</Button></Card>;
  }
  if (ask.what === 'check') {
    return (
      <Card title={title} text="The result goes straight to the DM.">
        <Button variant="primary" onClick={act({ go: true })}>Roll</Button>
        <Button onClick={() => setAsk(id)}>Not now</Button>
      </Card>
    );
  }
  if (here && !askFirst) return null;
  return (
    <Card title={title} text={askFirst ? 'Waiting for your OK.' : 'Open your sheet in Play to take it.'}>
      <Button variant="primary" onClick={act(askFirst ? { go: true } : {})}>{askFirst ? 'Apply' : 'Open the sheet'}</Button>
      {askFirst && <Button onClick={() => setAsk(id)}>Refuse</Button>}
    </Card>
  );
}

export default function PlayerCalls() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const id = useSessionStore((s) => s.guest?.characterId);
  const asks = useSessionStore((s) => s.guest?.asks);
  const calling = useSessionStore((s) => !!s.guest?.table?.call && !s.guest.answered);
  const picture = useSessionStore((s) => (s.guest?.picture?.seen === false ? s.guest.picture : null));
  const busy = useDialogStore((s) => s.dialogs.length > 0);
  if (!id || busy) return null;
  const sheet = `/play/${id}`;
  const open = () => pathname !== sheet && navigate(sheet);
  return (
    <>
      {calling && (
        <Card label="The DM calls for initiative" title="Roll for initiative" text="The DM is starting a combat. The total goes straight to the order.">
          <Button variant="primary" onClick={() => { setTodo('initiative'); open(); }}>Roll initiative</Button>
        </Card>
      )}
      {picture && (
        <Card title="The DM shows you a picture" text="You can open it again from the session bar.">
          <Button variant="primary" onClick={() => { sawPicture(); showImageViewer([{ src: picture.src, alt: 'From the DM' }]); }}>View</Button>
          <Button onClick={sawPicture}>Not now</Button>
        </Card>
      )}
      {(asks ?? []).filter((a) => a.ask && !a.back).map((a) => <AskCard key={a.id} item={a} open={open} here={pathname === sheet} />)}
    </>
  );
}
