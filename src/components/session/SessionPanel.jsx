// =============================================================================
// SessionPanel: a janela Session do menu do app
// =============================================================================
// O QUE FAZ
//   A sessão conectada vista de qualquer tela (DDL-0464). Quem está numa sessão vê como ela está e sai dela; o mestre mostra o QR,
//   abre a campanha ou encerra. Fora de uma, o jogador entra (ou volta a uma campanha guardada num personagem), e o mestre começa
//   a de uma campanha dele.
//
// FUNÇÕES
//   SessionPanel(): a janela.
//   Row({ name, line, on, children }): um cartão com o nome, o estado e os botões.
//
// DECISÕES E ARMADILHAS
//   - O mesmo lugar serve aos dois lados: antes o jogador entrava pelo menu e o mestre só pela aba Party.
//   - O lado do mestre só aparece com "Features in development" (DDL-0359), com a campanha da tela aberta em primeiro.
//   - Ir a outra tela fecha todas as janelas antes (closeAll).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { mailboxBase } from '../../session/mailbox';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys from '../../store/campaignKeys';
import useCharacterStore from '../../store/characterStore';
import useSessionStore from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import Button from '../common/Button';
import { closeAll } from '../common/dialog';
import CharacterCampaigns from './CharacterCampaigns';
import { statusLine } from './guestStatus';
import { showCampaignCode, showInvite } from './inviteDialog';
import { askEndSession, askLeave, beginSession } from './sessionActions';
import styles from './Session.module.css';

/** Um cartão da janela. */
function Row({ name, line = null, on = null, children }) {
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
  const experimental = useSettingsStore((s) => s.experimental);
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
    if (experimental && !useAdventureStore.getState().loaded) useAdventureStore.getState().load();
  }, [experimental]);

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
  const on = Object.values(host?.seats ?? {}).filter((s) => s.state === 'connected').length;
  const player = guest && characters.find((c) => c.id === guest.characterId);
  const mine = characters.filter((c) => cards[c.id]?.length);
  const runs = experimental && !host ? [...campaigns].sort((a, b) => (b.id === here) - (a.id === here)) : [];
  const nameOf = (c) => c?.name || 'Untitled campaign';

  return (
    <div className={styles.panel}>
      {host && (
        <Row name={nameOf(hosted)} on line={`Session on. ${on} of ${Math.max(hosted?.party.length ?? 0, on)} connected`}>
          <Button size="sm" variant="primary" onClick={showInvite}>QR code</Button>
          {here !== host.campaignId && <Button size="sm" onClick={() => go(`/campaign/${host.campaignId}`)}>Open campaign</Button>}
          <Button size="sm" onClick={askEndSession}>End session</Button>
        </Row>
      )}
      {guest && (
        <Row name={player?.meta.name || 'Your character'} on={guest.status === 'on'} line={statusLine(guest)}>
          {pathname !== `/play/${guest.characterId}` && <Button size="sm" variant="primary" onClick={() => go(`/play/${guest.characterId}`)}>Open the sheet</Button>}
          <Button size="sm" onClick={() => askLeave(guest)}>Leave</Button>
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
          {mailboxBase() && <Button size="sm" onClick={() => showCampaignCode(c.id)}>QR code</Button>}
          <Button size="sm" variant={c.id === here ? 'primary' : 'default'} busy={starting === c.id} onClick={() => begin(c.id)}>Start session</Button>
        </Row>
      ))}
    </div>
  );
}
