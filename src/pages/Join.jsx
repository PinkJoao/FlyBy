// =============================================================================
// Join: a entrada do jogador numa sessão
// =============================================================================
// O QUE FAZ
//   Rota `/join`, aberta pelo QR ou pelo link do mestre (a chave vem depois do `#`), ou pelo atalho Session do menu, que lê o
//   código com a câmera. O jogador escolhe o personagem, pede para entrar e espera; aceito, vai para o modo de jogo.
//
// FUNÇÕES
//   Join(): a página, por passos: ler o código, escolher o personagem, esperar.
//     onCode(text): um link de convite ou um dos dois códigos. go(): pede para entrar. cancel(): desiste.
//   PickCharacter({ list, value, onChange }): os personagens deste aparelho.
//   Waiting({ status, unheard, reach, answer, onAgain, onCancel }): o que acontece depois do pedido.
//
// DECISÕES E ARMADILHAS
//   - Sem "Features in development": quem chega aqui foi convidado, e o interruptor é de quem conduz.
//   - O link pode trazer a chave da campanha ou o convite de um dos dois códigos, mandado por mensagem: nesse a resposta volta
//     pela mesma conversa, e a tela dá o que mandar.
//   - Com os dois em redes diferentes, a permissão de dispositivos próximos não tem nada a ver com a falha: o aviso é o da rede.
//   - A chave sai do endereço e vai para o estado da navegação: não fica no histórico nem num favorito.
//   - Com um personagem só no aparelho, ler o código já é o pedido: a tela mostra "Cancel" e o que o mestre passa a ver.
//     Quem cancelou, ou precisa antes de uma permissão do navegador, vê a escolha.
//   - Ler o mesmo QR de novo é o que se faz quando algo dá errado: se este aparelho já foi aceito nesta sessão, volta direto.
//   - O link abre no navegador padrão do celular, que pode não ser o que tem os personagens: sem nenhum aqui, a tela explica,
//     e oferece um herói pronto, que volta para cá já com o pedido.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import PageLoading from '../components/common/PageLoading';
import Spinner from '../components/common/Spinner';
import { notify } from '../components/common/notify';
import { portraitIcon } from '../components/common/portraitIcon';
import { canSend, copyOut, sendOut } from '../components/session/copyOut';
import { reachAdvice } from '../components/session/guestStatus';
import { openLesson } from '../components/session/lessonDialog';
import NearbySteps from '../components/session/NearbySteps';
import { openNetworkCheck } from '../components/session/networkDialog';
import PasteCode from '../components/session/PasteCode';
import QrCode from '../components/session/QrCode';
import QrScanner from '../components/session/QrScanner';
import { useLeaveTo } from '../hooks/useBack';
import useWaiting from '../hooks/useWaiting';
import { sessionProblem } from '../problems';
import { classNames, totalLevel } from '../schema/character';
import { InviteError, codeIn } from '../session/invite';
import { askNearby, nearbyNeed } from '../session/nearby';
import { secretFrom } from '../session/room';
import useCampaignKeys from '../store/campaignKeys';
import useCharacterStore from '../store/characterStore';
import useSessionStore, { askAgain, isOver, joinByCode, joinSession, leaveSession, linkNearby, rejoin } from '../store/sessionStore';
import styles from '../components/session/Session.module.css';
import roster from '../components/adventures/RowCard.module.css';

/** Os personagens deste aparelho. */
function PickCharacter({ list, value, onChange }) {
  return (
    <ul className={styles.picks}>
      {list.map((c) => (
        <li key={c.id} className={c.id === value ? `${roster.card} ${styles.picked}` : roster.card}>
          <button type="button" className={roster.cardMain} data-press aria-pressed={c.id === value} onClick={() => onChange(c.id)}>
            {c.meta.portrait
              ? <img className={roster.avatarImg} src={c.meta.portrait} alt="" aria-hidden="true" />
              : <span className={roster.avatar} aria-hidden="true"><Icon name={portraitIcon(c)} /></span>}
            <span className={roster.info}>
              <span className={roster.name}>{c.meta.name || 'Unnamed'}</span>
              <span className={roster.sub}>Level {totalLevel(c)}{classNames(c) ? ` · ${classNames(c)}` : ''}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const TITLES = {
  starting: 'Asking to join',
  waiting: 'Waiting for the DM',
  linking: 'Connecting',
  lost: 'Connecting again',
  failed: 'The devices did not find each other',
  offline: 'The request did not go out',
  closed: 'The DM has not started yet',
  expired: 'The DM changed this QR code',
  refused: 'The DM refused the request',
  ended: 'This session has ended',
};

/** Depois do pedido. */
function Waiting({ status, unheard, reach, answer, campaign, who, onAgain, onRead, onCancel, onSheet }) {
  const busy = ['starting', 'waiting', 'linking', 'lost'].includes(status);
  const silent = unheard && reach?.place !== 'apart' && !reach?.blame;
  return (
    <section className={styles.card}>
      <div role="status"><h2 className={`${styles.cardTitle} ${styles.status}`}>{busy && <Spinner />}{answer ? 'Give this to the DM' : TITLES[status]}</h2></div>
      {answer && (
        <>
          <QrCode text={answer} label="Answer code" />
          <p>The DM reads it on your screen, or you send it back to them. The two devices connect by themselves: keep FlyBy open here.</p>
          <div className={styles.actions}>
            {canSend() && <Button variant="primary" onClick={() => sendOut(answer, 'Answer')}>Send the answer</Button>}
            <Button variant={canSend() ? 'default' : 'primary'} onClick={() => copyOut(answer, 'Answer')}>Copy the answer</Button>
          </div>
        </>
      )}
      {!answer && status === 'waiting' && <p>Your request is on the DM&apos;s screen. Keep this page open until they accept.</p>}
      {!answer && ['starting', 'waiting'].includes(status) && <p className={styles.meta}>The DM sees {who}&apos;s name, level, class, hit points, AC and conditions. Your sheet stays on this device.</p>}
      {status === 'failed' && silent && (
        <>
          <p>The DM accepted, but nothing arrived from their device. On Android 17 and newer, the browser needs a permission to reach another device, even on your own Wi-Fi:</p>
          <NearbySteps />
          <p>Guest and work Wi-Fi can also keep devices apart. A phone&apos;s own hotspot is a good test.</p>
        </>
      )}
      {status === 'failed' && !silent && <p>The DM accepted, but the two devices cannot reach each other. {reachAdvice(reach)}</p>}
      {status === 'offline' && <p>Check your internet connection and try again. With no internet, read a code on the DM&apos;s screen instead: they tap the QR button and &quot;No internet? Use two codes&quot;.</p>}
      {status === 'closed' && <p>{campaign} is saved on {who}. Keep this page open to join as soon as the DM starts, or come back later: the sheet will have a Join button.</p>}
      {status === 'expired' && <p>Ask the DM for the new one.</p>}
      {status === 'refused' && <p>If it was a mistake, ask again.</p>}
      {status === 'ended' && <p>Ask the DM for a new invite.</p>}
      <div className={styles.actions}>
        {['failed', 'offline', 'refused'].includes(status) && <Button variant="primary" onClick={onAgain}>{status === 'offline' ? 'Try again' : 'Ask again'}</Button>}
        {status === 'failed' && <Button onClick={openNetworkCheck}>Check my network</Button>}
        {status === 'offline' && <Button onClick={onRead}>Read a code</Button>}
        {status === 'closed' && <Button variant="primary" onClick={onSheet}>Open the sheet</Button>}
        <Button onClick={onCancel}>{['ended', 'expired'].includes(status) ? 'Close' : 'Cancel'}</Button>
      </div>
    </section>
  );
}

export default function Join() {
  const location = useLocation();
  const navigate = useNavigate();
  const leave = useLeaveTo();
  const loaded = useCharacterStore((s) => s.loaded);
  const load = useCharacterStore((s) => s.load);
  const characters = useCharacterStore((s) => s.characters);
  const guest = useSessionStore((s) => s.guest);
  const invited = codeIn(location.hash);
  const fromLink = secretFrom(location.hash);
  const [read, setRead] = useState(null);
  const code = read ?? location.state?.secret ?? fromLink ?? invited;
  const list = useMemo(() => characters.filter((c) => !c.meta?.creating), [characters]);
  const [picked, setPicked] = useState(location.state?.characterId ?? null);
  const cards = useCampaignKeys((s) => s.cards);
  const passOf = (c) => cards[c.id]?.find((x) => x.secret === code)?.pass;
  const chosen = list.find((c) => c.id === picked) ?? list.find((c) => c.id === guest?.characterId) ?? list.find(passOf) ?? (list.length === 1 ? list[0] : null);
  const [asked, setAsked] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [answer, setAnswer] = useState('');
  const [trouble, setTrouble] = useState('');
  const [need, setNeed] = useState(undefined);

  const wait = useWaiting(!loaded);
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    if (!fromLink) return;
    rejoin(fromLink).then((id) => {
      if (id) navigate(`/play/${id}`, { replace: true });
      else navigate('/join', { replace: true, state: { secret: fromLink } });
    });
  }, [fromLink, navigate]);

  useEffect(() => {
    if (invited) navigate('/join', { replace: true, state: { secret: invited } });
  }, [invited, navigate]);

  useEffect(() => {
    let live = true;
    nearbyNeed().then((n) => live && setNeed(n), () => live && setNeed(null));
    return () => {
      live = false;
    };
  }, []);

  const on = asked && guest?.status === 'on' ? guest : null;
  useEffect(() => {
    if (!on?.adventure) return;
    notify(`You joined ${on.adventure}`);
    navigate(`/play/${on.characterId}`, { replace: true });
  }, [on, navigate]);

  const onCode = (text) => {
    const secret = secretFrom(text);
    const by = codeIn(text);
    if (secret || by) {
      setTrouble('');
      setRead(secret ?? by);
    } else setTrouble('This is not a FlyBy invite. Read the code on the DM\'s screen.');
  };

  const go = async () => {
    setTrouble('');
    setAsked(true);
    try {
      if (secretFrom(code)) await joinSession(chosen, code);
      else setAnswer(await joinByCode(chosen, code));
      if (need === 'ask') askNearby(linkNearby());
    } catch (e) {
      leaveSession();
      setAsked(false);
      setRead(null);
      setTrouble(e instanceof InviteError ? e.message : sessionProblem(e).message);
    }
  };

  const alone = !!code && !fromLink && !asked && !stopped && (!guest || isOver(guest.status) || guest.fresh) && loaded && list.length === 1 && need !== undefined && need !== 'steps';
  const askAlone = useEffectEvent(go);
  useEffect(() => {
    if (!alone) return undefined;
    const t = setTimeout(() => askAlone(), 0);
    return () => clearTimeout(t);
  }, [alone]);

  const cancel = () => {
    leaveSession();
    setStopped(true);
    setAsked(false);
    setAnswer('');
  };

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton onClick={() => leave('/')} label="characters" />
        <h1 className={styles.title}>Join the session</h1>
        <AppMenu />
      </header>

      {!code && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Read the DM&apos;s code</h2>
          <QrScanner onRead={onCode} />
          <PasteCode onCode={onCode} placeholder="Or paste the link" />
          <p className={styles.lesson}><Button variant="link" onClick={() => openLesson('player')}>How a session works</Button></p>
        </section>
      )}

      {code && !asked && !alone && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Who are you playing?</h2>
          {wait.on ? <PageLoading wait={wait} label="Loading the characters…" /> : (
            <>
              {list.length > 0 && <PickCharacter list={list} value={chosen?.id} onChange={setPicked} />}
              {!list.length && (
                <>
                  <p>There are no characters on this device yet. Take a ready hero and play right away.</p>
                  <p className={styles.meta}>Already have one? This link may have opened in another browser. Open FlyBy where you keep your characters, and then Session in the menu.</p>
                </>
              )}
              {need === 'ask' && <p>This phone may ask to find and connect to nearby devices. Allow it, or you cannot connect.</p>}
              {need === 'steps' && (
                <>
                  <p>On this phone, the browser needs a permission first. If you have not allowed it yet:</p>
                  <NearbySteps />
                </>
              )}
              {list.length > 0 && <p className={styles.meta}>The DM sees your character&apos;s name, level, class, hit points, AC and conditions. Your sheet stays on this device.</p>}
              <div className={styles.actions}>
                {list.length > 0
                  ? <Button variant="primary" disabled={!chosen} onClick={go}>{chosen && passOf(chosen) ? 'Join' : 'Ask to join'}</Button>
                  : (
                    <>
                      <Button onClick={() => navigate('/')}>Go to characters</Button>
                      <Button variant="primary" onClick={() => navigate('/heroes', { state: { secret: code } })}>Ready to play</Button>
                    </>
                  )}
              </div>
            </>
          )}
        </section>
      )}

      {trouble && <p className={styles.problem} role="alert">{trouble}</p>}

      {asked && guest && guest.status !== 'on' && <Waiting status={guest.status} unheard={guest.unheard} reach={guest.reach} answer={['starting', 'waiting'].includes(guest.status) ? answer : ''} campaign={guest.adventure || 'The campaign'} who={chosen?.meta.name || 'this character'} onAgain={askAgain} onRead={() => { cancel(); setRead(''); }} onCancel={cancel} onSheet={() => navigate(`/play/${guest.characterId}`, { replace: true })} />}
    </div>
  );
}
