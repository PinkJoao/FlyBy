// =============================================================================
// SessionLesson: "How a session works", para ler e tocar antes da mesa
// =============================================================================
// O QUE FAZ
//   O tutorial da sessão conectada, em seis páginas para o jogador e seis para o mestre. Cada página é uma frase e um
//   pedaço de verdade da tela (o pedido, o cartão, a ordem, a linha do jogador), que responde ao toque, sem outro aparelho.
//
// FUNÇÕES
//   SessionLesson({ side }): as páginas; `side` é 'player' ou 'dm', o lado em que abre.
//   lessonOf(side): por dentro, as páginas de um lado: { title, text, Scene }.
//   JoinScene, HitScene, SentScene, TurnScene, DropScene: o que o jogador vê. AcceptScene, SeatScene, ApplyScene, SendScene, AwayScene: o do mestre. FarScene({ dm }): cada um na sua casa, nos dois lados.
//   seat(current, more): um jogador ligado, com os PV pedidos, no formato do sessionStore.
//   Try({ children, onClick }): o botão que se toca na cena. Box({ center, children }): o cartão da cena, centrado quando é um aviso da mesa.
//
// DECISÕES E ARMADILHAS
//   - Os cartões são os da sessão (CardFace, SeatLine, OrderList, statusLine), com gente inventada: o que muda neles muda aqui.
//   - Nada é gravado nem mandado, e nenhuma cena precisa ser tocada para seguir: Next está sempre livre.
//   - É uma janela, e não um balão sobre a tela: antes da primeira sessão não há tela nenhuma dela para apontar. Os balões da
//     primeira sessão são os tours `session-*`.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import HpBar from '../common/HpBar';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import Token from '../common/Token';
import { useDialogClose } from '../common/dialogContext';
import { CardFace } from './CardStage';
import OrderList from '../combat/OrderList';
import SeatLine from './SeatLine';
import { statusLine } from './guestStatus';
import { openNetworkCheck } from './networkDialog';
import styles from './SessionLesson.module.css';
import session from './Session.module.css';

const YOU = { name: 'Thia', side: 'ally', art: { icon: 'classRogue' } };
const FRIEND = { name: 'Borin', side: 'ally', art: { icon: 'classCleric' } };
const FOE = { name: 'Goblin', side: 'foe', art: { icon: 'creatureMonstrosity' } };

const seat = (current, more = {}) => ({ state: 'connected', vitals: { hp: current, max: 24, temp: 0, ac: 15 }, ...more });

/** O botão que se toca. */
const Try = ({ children, onClick }) => <Button variant="primary" onClick={onClick}>{children}</Button>;

/** O cartão da cena. */
const Box = ({ center = false, children }) => <div className={center ? `${styles.box} ${styles.center}` : styles.box}>{children}</div>;

function JoinScene() {
  const [on, setOn] = useState(false);
  return (
    <>
      <ul className={session.faces}>
        {[FRIEND, YOU].map((f) => (
          <li key={f.name} className={on || f !== YOU ? session.face : `${session.face} ${session.dim}`}>
            <Token art={f.art} size={52} side={on || f !== YOU ? 'ally' : null} />
            <span className={session.faceName}>{f === YOU ? 'You' : f.name}</span>
            <span className={session.meta}>{on || f !== YOU ? 'In' : 'Missing'}</span>
          </li>
        ))}
      </ul>
      {on ? <p className={styles.said}>You are at the table.</p> : <Try onClick={() => setOn(true)}>Join</Try>}
    </>
  );
}

function HitScene() {
  const [done, setDone] = useState(false);
  return (
    <>
      <Box center>
        {done
          ? <CardFace card={{ faces: [YOU, FOE], word: '7 damage', lines: ['On the DM\'s screen, ready to apply.'] }} />
          : <CardFace card={{ faces: [YOU, FOE], word: 'Hit', tone: 'good', lines: ['17 to hit'] }} />}
      </Box>
      {!done && <Try onClick={() => setDone(true)}>Roll damage</Try>}
    </>
  );
}

function SentScene() {
  const [step, setStep] = useState(0);
  const card = [
    { faces: [FOE, YOU], word: 'Your sheet', lines: ['24 of 24 HP'] },
    { faces: [FOE, YOU], word: '6 slashing damage', tone: 'bad', hp: { from: 24, to: 18, max: 24 } },
    { faces: [YOU], word: 'Taken back', lines: ['The DM knows you did.'], hp: { from: 18, to: 24, max: 24 } },
  ][step];
  return (
    <>
      <Box center>
        <CardFace card={card} />
        {card.hp && <><HpBar v={{ current: card.hp.to, max: card.hp.max }} className={styles.bar} /><span className={session.meta}>{card.hp.from} to {card.hp.to} of {card.hp.max} HP</span></>}
      </Box>
      {step < 2 && <Try onClick={() => setStep(step + 1)}>{step ? 'Undo' : 'The goblin hits you'}</Try>}
    </>
  );
}

function TurnScene() {
  const [turn, setTurn] = useState(1);
  const order = [{ ...FRIEND, init: 19, word: 'Unhurt' }, { ...YOU, init: 14, you: true, word: 'Hurt' }, { ...FOE, init: 9, word: 'Bloodied' }];
  return (
    <>
      <Box>
        <p className={styles.said}>{turn === 1 ? 'Your turn' : "Goblin's turn"}</p>
        <OrderList label="Example order" rows={order.map((x, i) => ({ key: x.name, name: x.you ? 'You' : x.name, init: x.init, art: x.art, side: x.side, state: x.word, now: i === turn, v: null, word: null }))} />
      </Box>
      {turn === 1 && <Try onClick={() => setTurn(2)}>End turn</Try>}
    </>
  );
}

function DropScene() {
  const [back, setBack] = useState(false);
  return (
    <>
      <Box>
        <p className={`${session.status} ${styles.line}`} role="status">
          <span className={`${session.dot} ${back ? session.on : session.off}`} aria-hidden="true" />
          {statusLine(back ? { status: 'on', adventure: 'Ogre Bridge' } : { status: 'lost', queued: 1 })}
        </p>
        {back && <p>The action that waited just reached the DM.</p>}
      </Box>
      {!back && <Try onClick={() => setBack(true)}>The connection is back</Try>}
    </>
  );
}

function AcceptScene() {
  const [step, setStep] = useState(0);
  if (!step) return <Try onClick={() => setStep(1)}>Start session</Try>;
  if (step === 2) return <Box><strong>Thia</strong><SeatLine seat={seat(24)} /></Box>;
  return (
    <>
      <Box>
        <strong>Thia wants to join</strong>
        <span className={session.meta}>Level 3 Rogue. Matches Thia in your party.</span>
      </Box>
      <Try onClick={() => setStep(2)}>Accept</Try>
    </>
  );
}

function SeatScene() {
  const [hp, setHp] = useState(24);
  return (
    <>
      <Box><strong>Thia</strong><SeatLine seat={seat(hp)} /></Box>
      <Try onClick={() => setHp(hp > 6 ? hp - 6 : 24)}>{hp > 6 ? 'Thia takes 6 damage' : 'Thia drinks a potion'}</Try>
    </>
  );
}

function ApplyScene() {
  const [done, setDone] = useState(false);
  return (
    <>
      <Box center>
        <CardFace card={{ faces: [YOU, FOE], word: '7 fire damage', lines: ['Thia: Fire Bolt, on Goblin'] }} />
        <HpBar v={{ current: done ? 3 : 10, max: 10 }} className={styles.bar} />
        <span className={session.meta}>Goblin, {done ? 3 : 10} of 10 HP</span>
      </Box>
      {!done && <Try onClick={() => setDone(true)}>Apply</Try>}
    </>
  );
}

function SendScene() {
  const [sent, setSent] = useState(null);
  return (
    <>
      <Box><strong>Thia</strong><SeatLine seat={seat(sent === 'damage' ? 16 : 24)} />{sent && <p>{sent === 'damage' ? 'Their sheet took 8 fire damage.' : 'Dexterity save: 18, saved.'}</p>}</Box>
      <div className={styles.pair}>
        <Try onClick={() => setSent('damage')}>Damage</Try>
        <Try onClick={() => setSent('save')}>Ask for a save</Try>
      </div>
    </>
  );
}

function AwayScene() {
  const [back, setBack] = useState(false);
  const [seen] = useState(() => Date.now() - 180000);
  return (
    <>
      <Box><strong>Thia</strong><SeatLine seat={back ? seat(16) : seat(24, { state: 'lost', seen, queued: 1 })} />{back && <p>The damage that waited is on the sheet.</p>}</Box>
      {!back && <Try onClick={() => setBack(true)}>Thia comes back</Try>}
    </>
  );
}

function FarScene({ dm = false }) {
  const [on, setOn] = useState(false);
  return (
    <>
      <Box>
        <strong>{dm ? 'Thia, in another city' : 'Ogre Bridge'}</strong>
        <p className={`${session.status} ${styles.line}`} role="status">
          <span className={`${session.dot} ${on ? session.on : session.off}`} aria-hidden="true" />
          {on ? 'Connected' : dm ? 'Waiting for the player' : 'Not connected'}
        </p>
        {on && <span className={session.meta}>Internet, 48 ms</span>}
      </Box>
      <Button onClick={openNetworkCheck}>Check my network</Button>
      {!on && <Try onClick={() => setOn(true)}>{dm ? 'Thia opens the link' : 'Open the link'}</Try>}
    </>
  );
}

const PLAYER = [
  { title: 'Join the table', text: 'Scan the DM\'s QR code with the phone camera and choose your character. The DM accepts you once. After that, your sheet has a Join button.', Scene: JoinScene },
  { title: 'Play from your sheet', text: 'The DM sees your hit points, AC, conditions and rolls. When you attack, choose the target: whether it hit comes back to you.', Scene: HitScene },
  { title: 'The DM reaches your sheet', text: 'Damage, healing and conditions land by themselves, and Undo takes them back. Saves and checks wait for your roll.', Scene: SentScene },
  { title: 'Your turn', text: 'In a fight, the order stays at the top of your sheet, and the app tells you when it is your turn.', Scene: TurnScene },
  { title: 'Playing from different places', text: 'Open the link the DM sends you. The two devices connect directly and can see each other\'s internet address, so play with people you trust.', Scene: FarScene },
  { title: 'If the connection drops', text: 'Keep playing. What you do waits, and reaches the DM by itself when the connection is back.', Scene: DropScene },
];

const DM = [
  { title: 'Open the table', text: 'Start the session and show the QR code. It stays the same, so you can send or print it before. You accept each player once.', Scene: AcceptScene },
  { title: 'Their numbers come to you', text: 'Hit points, AC and conditions show up in the Party and in the initiative, and change as the player plays.', Scene: SeatScene },
  { title: 'What they do arrives ready', text: 'Attacks, spells and healing open a card with the targets and the result. Nothing changes until you tap.', Scene: ApplyScene },
  { title: 'Send it to their sheets', text: 'Tap a player in the scene for damage, healing, conditions, effects and saves. Rolling initiative asks them to roll too.', Scene: SendScene },
  { title: 'Playing from different places', text: 'Send the link instead of showing the QR code. It works best with you on home Wi-Fi. The players can see your internet address, so invite people you trust.', Scene: () => <FarScene dm /> },
  { title: 'When someone drops', text: 'They keep playing, and what you send waits for them. Keep FlyBy open on this device: everyone is connected to it.', Scene: AwayScene },
];

const lessonOf = (side) => (side === 'dm' ? DM : PLAYER);

export default function SessionLesson({ side: first = 'player' }) {
  const close = useDialogClose();
  const [side, setSide] = useState(first);
  const [at, setAt] = useState(0);
  const pages = lessonOf(side);
  const { title, text, Scene } = pages[at];
  const last = at === pages.length - 1;
  const turn = (to) => {
    setSide(to);
    setAt(0);
  };
  return (
    <div className={session.panel}>
      <SegmentedControl value={side} options={[['player', 'Player'], ['dm', 'DM']]} onChange={turn} ariaLabel="Whose side" block equal />
      <section key={`${side}|${at}`} className={`${styles.page} motion-rise`} aria-label={title}>
        <h3 className={styles.title}>{title}</h3>
        <p>{text}</p>
        <div className={styles.scene}><Scene /></div>
      </section>
      <div className={styles.dots} role="img" aria-label={`Page ${at + 1} of ${pages.length}`}>
        {pages.map((p, i) => <span key={p.title} className={i === at ? `${styles.dot} ${styles.now}` : styles.dot} />)}
      </div>
      <PanelFoot>
        <Button disabled={!at} onClick={() => setAt(at - 1)}>Back</Button>
        <Button variant="primary" onClick={() => (last ? close() : setAt(at + 1))}>{last ? 'Got it' : 'Next'}</Button>
      </PanelFoot>
    </div>
  );
}
