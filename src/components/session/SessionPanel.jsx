// =============================================================================
// SessionPanel: a janela Session do menu do app
// =============================================================================
// O QUE FAZ
//   A sessão conectada vista de qualquer tela. Quem está numa sessão vê como ela está e sai dela; o mestre mostra o QR,
//   abre a campanha ou encerra. Fora de uma, o jogador entra (ou volta a uma campanha guardada num personagem), e o mestre começa
//   a de uma campanha dele.
//
// FUNÇÕES
//   SessionPanel(): a janela.
//   Row({ name, line, on, more, children }): um cartão com o nome, o estado, por onde passam as ligações (`more`) e os botões.
//
// DECISÕES E ARMADILHAS
//   - O mesmo lugar serve aos dois lados: antes o jogador entrava pelo menu e o mestre só pela aba Party.
//   - O lado do mestre aparece para quem tem uma campanha, com a da tela aberta em primeiro.
//   - Ir a outra tela fecha todas as janelas antes (closeAll).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys from '../../store/campaignKeys';
import useCharacterStore from '../../store/characterStore';
import useSessionStore from '../../store/sessionStore';
import Button from '../common/Button';
import { closeAll } from '../common/dialog';
import CharacterCampaigns from './CharacterCampaigns';
import { statusLine } from './guestStatus';
import PathNote from './PathNote';
import { openLesson } from './lessonDialog';
import { askEndSession, askLeave, beginSession } from './sessionActions';
import { openTable } from './tableDialog';
import styles from './Session.module.css';

/** Um cartão da janela. */
function Row({ name, line = null, on = null, more = null, children }) {
  return (
    <section className={styles.session} aria-label={name}>
      <div className={styles.askText}>
        <strong className={styles.askName}>{name}</strong>
        {line && (
          <span className={on == null ? styles.meta : styles.status} role={on == null ? undefined : 'status'}>
            {on != null && <span className={`${styles.dot} ${on ? styles.on : styles.off}`} aria-hidden="true" />}
            {line}
          </span>
        )}
        {more}
      </div>
      <div className={styles.askActions}>{children}</div>
    </section>
  );
}

export default function SessionPanel() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const host = useSessionStore((s) => s.host);
  const guest = useSessionStore((s) => s.guest);
  const cards = useCampaignKeys((s) => s.cards);
  const characters = useCharacterStore((s) => s.characters);
  const campaigns = useAdventureStore((s) => s.campaigns);
  const here = useAdventureStore((s) => {
    const [, kind, id] = pathname.split('/');
    return kind === 'campaign' ? id : kind === 'adventure' ? s.adventures.find((a) => a.id === id)?.campaignId ?? null : null;
  });
  const [starting, setStarting] = useState(null);

  useEffect(() => {
    if (!useCharacterStore.getState().loaded) useCharacterStore.getState().load();
    if (!useAdventureStore.getState().loaded) useAdventureStore.getState().load();
  }, []);

  const go = (to) => {
    closeAll();
    navigate(to);
  };
  const begin = async (id) => {
    setStarting(id);
    await beginSession(id);
    setStarting(null);
  };

  const hosted = host && campaigns.find((c) => c.id === host.campaignId);
  const linked = Object.entries(host?.seats ?? {}).filter(([, s]) => s.state === 'connected');
  const on = linked.length;
  const player = guest && characters.find((c) => c.id === guest.characterId);
  const mine = characters.filter((c) => cards[c.id]?.length);
  const runs = !host ? [...campaigns].sort((a, b) => (b.id === here) - (a.id === here)) : [];
  const nameOf = (c) => c?.name || 'Untitled campaign';

  return (
    <div className={styles.panel}>
      {host && (
        <Row name={nameOf(hosted)} on line={`Session on. ${on} of ${Math.max(hosted?.party.length ?? 0, on)} connected`} more={linked.map(([id, s]) => <PathNote key={id} of={id} name={s.hello.name} />)}>
          <Button size="sm" variant="primary" onClick={() => openTable(host.campaignId)}>Show the QR code</Button>
          {here !== host.campaignId && <Button size="sm" onClick={() => go(`/campaign/${host.campaignId}`)}>Open campaign</Button>}
          <Button size="sm" onClick={askEndSession}>End session</Button>
        </Row>
      )}
      {guest && (
        <Row name={player?.meta.name || 'Your character'} on={guest.status === 'on'} line={statusLine(guest)} more={guest.status === 'on' ? <PathNote /> : null}>
          {pathname !== `/play/${guest.characterId}` && <Button size="sm" variant="primary" onClick={() => go(`/play/${guest.characterId}`)}>Open the sheet</Button>}
          <Button size="sm" onClick={() => askLeave(guest)}>Leave the table</Button>
        </Row>
      )}
      {!host && !guest && (
        <Row name="Join a session" line="Read the DM's QR code, or paste the link">
          <Button size="sm" variant="primary" onClick={() => go('/join')}>Read a code</Button>
        </Row>
      )}
      {mine.length > 0 && <h3 className={styles.groupTitle}>Your campaigns</h3>}
      {mine.map((c) => <CharacterCampaigns key={c.id} character={c} named />)}
      {runs.length > 0 && <h3 className={styles.groupTitle}>Run a session</h3>}
      {runs.map((c) => (
        <Row key={c.id} name={nameOf(c)}>
          <Button size="sm" onClick={() => openTable(c.id)}>QR code</Button>
          <Button size="sm" variant={c.id === here ? 'primary' : 'default'} busy={starting === c.id} onClick={() => begin(c.id)}>Start session</Button>
        </Row>
      ))}
      <div className={styles.links}><Button variant="link" onClick={() => openLesson(host || (here && !guest) ? 'dm' : 'player')}>How a session works</Button></div>
    </div>
  );
}
