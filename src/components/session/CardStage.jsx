// =============================================================================
// CardStage: o que está acontecendo na mesa, no centro da tela, um cartão de cada vez
// =============================================================================
// O QUE FAZ
//   Mostra o primeiro da fila de avisos da sessão na janela do app: quem fez e em quem, com os retratos, o resultado numa palavra
//   grande, a conta e os botões. "Later", o X e o toque fora o guardam numa pílula no pé da tela, com o número. O que só informa mostra
//   o tempo que resta e sai sozinho. No mesmo canto, o que ainda espera a resposta de outro aparelho.
//
// FUNÇÕES
//   CardStage({ cards, watches, tells, hidden }): `hidden` tira a fila da tela sem a desmontar, para o que foi guardado com "Later" não voltar sozinho; `tells` é o que se conta a quem espera sem cartão nesta tela (a reação sendo escolhida); `watches` são os avisos abertos nos outros aparelhos (session/beats); `cards` é a fila: { id, build } ou o cartão pronto; só o da vez é montado. Um cartão: { id, title, faces
//     ([{ art, side, name }], quem fez primeiro), word, tone ('good' ou 'bad'), lines, hp ({ from, to, max }), later (com o botão "Later"), buttons
//     ([{ label, onClick, primary, busy }]), chips ([{ label, on, onClick }], com o nome da lista em `chipsLabel`), extra (um botão pequeno no corpo: { label, onClick }), pass (some sozinho:
//     faz isto depois de `ms`, ou de READ_MS), note (uma etiqueta sobre o título: de quando é), items ([{ text, onUndo }], linhas com um Undo cada), watch (quem deve saber do prazo: { id, to, by }, store tellWatch), about (o id do aviso de outro aparelho que se
//     mostra dentro dele) }. Na fila, `waits` ({ id, to, by }) é quem espera a decisão, enquanto o cartão existir.
//   Wait({ spec, ms }): conta a quem espera que o aviso está aberto. Watch({ w }): o aviso aberto no outro aparelho, com a mesma contagem.
//   Watches({ list }): os do canto. Countdown({ ms }): a barra e os segundos que restam. usePageSeen(): se a página está à vista (onSeen avisa).
//   Table({ card, place, onLater }): o cartão da vez. Faces({ faces }): os retratos, com a seta entre os dois lados.
//   CardFace({ card }): os retratos, a palavra e a conta, também no tutorial (SessionLesson).
//   Drop({ hp }): a barra de PV descendo do valor de antes para o de agora.
//   useCalm(free): se a tela está livre há CALM_MS.
//   useTyping(): se alguém está escrevendo num campo da página (onFocus avisa quando o foco muda).
//
// DECISÕES E ARMADILHAS
//   - Nunca cobre uma janela, um seletor, o visor nem os dados na tela: todos entram na pilha do voltar (backStack), e o cartão
//     espera ela esvaziar. Ele próprio entra marcado (`card`), para não esperar por si mesmo.
//   - Os dados entram na tela um instante depois da rolagem gravada: sem a espera de CALM_MS o cartão piscava antes deles.
//   - Quem está escrevendo não perde o campo: o cartão espera na pílula até ele sair dali.
//   - Guardado não é resolvido: fica na pílula, e um cartão novo aparece mesmo assim.
//   - O número de "Ogre 1" não cai sozinho na linha de baixo do título (NBSP).
//   - Só some sozinho o que apenas informa; o que pede uma rolagem ou uma decisão fica. A reação e o Undo continuam na ficha.
//   - O tempo só corre com a página à vista, e recomeça quando ela volta: um celular bloqueado não perde o aviso. "Keep open" o para.
//   - Com "reduzir movimento" a barra some e ficam os segundos.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { buzz } from '../../haptics';
import { READ_MS, RENEW_MS } from '../../session/beats';
import { tellWatch } from '../../store/sessionStore';
import { useBackLayer, useLayersOpen } from '../../hooks/useBack';
import Button from '../common/Button';
import Chip from '../common/Chip';
import HpBar from '../common/HpBar';
import Icon from '../common/Icon';
import { PreviewFrame } from '../common/PreviewLayer';
import Token from '../common/Token';
import StepButton from '../play/DieButton';
import styles from './CardStage.module.css';

const NBSP = String.fromCharCode(160);
const DROP_MS = 350;
const CALM_MS = 150;
const FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable="true"]';

const onFocus = (tell) => {
  document.addEventListener('focusin', tell);
  document.addEventListener('focusout', tell);
  return () => {
    document.removeEventListener('focusin', tell);
    document.removeEventListener('focusout', tell);
  };
};

const onSeen = (tell) => {
  document.addEventListener('visibilitychange', tell);
  return () => document.removeEventListener('visibilitychange', tell);
};

/** Se a página está à vista. */
const usePageSeen = () => useSyncExternalStore(onSeen, () => document.visibilityState !== 'hidden');

/** Conta a quem espera que um aviso está aberto; sem prazo, repete. */
function Wait({ spec, ms = null }) {
  const { id, to = null, by = null, choosing = false } = spec;
  useEffect(() => {
    const tell = () => tellWatch({ id, to, by, ms, choosing });
    tell();
    const t = ms == null ? setInterval(tell, RENEW_MS) : null;
    return () => {
      clearInterval(t);
      tellWatch({ id, to, by, end: 'passed' });
    };
  }, [id, to, by, ms, choosing]);
  return null;
}

/** O tempo que resta. */
export function Countdown({ ms }) {
  const [left, setLeft] = useState(Math.ceil(ms / 1000));
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className={styles.time} aria-hidden="true">
      <span className={styles.track}><span className={styles.sand} style={{ animationDuration: `${ms}ms` }} /></span>
      <span className={styles.left}>{left}</span>
    </span>
  );
}

/** Um aviso aberto no aparelho de outra pessoa. */
function Watch({ w }) {
  const text = w.end === 'reacted' ? `${w.who} uses ${w.what ?? 'a reaction'}` : w.end === 'undone' ? `${w.who} took it back` : w.choosing ? `${w.who} is choosing a reaction` : w.ms == null ? `Waiting for ${w.who}` : `${w.who} can react`;
  return (
    <span className={styles.watch} role="status">
      {text}
      {!w.end && w.ms != null && <Countdown key={w.n} ms={w.ms} />}
    </span>
  );
}

/** Se alguém está escrevendo num campo. */
const useTyping = () => useSyncExternalStore(onFocus, () => !!document.activeElement?.matches?.(FIELD));

/** Se a tela está livre há um instante. */
function useCalm(free) {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    if (!free) return undefined;
    const t = setTimeout(() => setCalm(true), CALM_MS);
    return () => {
      clearTimeout(t);
      setCalm(false);
    };
  }, [free]);
  return free && calm;
}

/** A barra de PV descendo. */
function Drop({ hp }) {
  const [current, setCurrent] = useState(hp.from);
  useEffect(() => {
    const t = setTimeout(() => setCurrent(hp.to), DROP_MS);
    return () => clearTimeout(t);
  }, [hp.to]);
  return (
    <div className={styles.hp}>
      <HpBar v={{ current, max: hp.max }} />
      <span className={styles.hpText}>{`${hp.from} to ${hp.to} of ${hp.max} HP`}</span>
    </div>
  );
}

/** Quem fez e em quem. */
function Faces({ faces, strike = null }) {
  const [by, ...on] = faces;
  const shown = on.slice(0, 3);
  return (
    <div className={styles.faces} data-strike={(on.length > 0 && strike) || undefined}>
      <Token art={by.art} side={by.side} size={72} className={styles.by} />
      {on.length > 0 && <Icon name="chevronRight" className={styles.arrow} />}
      {shown.map((f, i) => <span key={f.name + i} className={styles.on}><Token art={f.art} side={f.side} size={on.length > 1 ? 52 : 72} /></span>)}
      {on.length > shown.length && <span className={styles.more}>{`+${on.length - shown.length}`}</span>}
    </div>
  );
}

/** O que o cartão diz: quem, o resultado, a conta e os PV. */
export function CardFace({ card }) {
  return (
    <>
      {card.faces?.length > 0 && <Faces faces={card.faces} strike={card.strike} />}
      {card.word && <strong className={`${styles.word} ${card.tone ? styles[card.tone] : ''} ${card.strike ? styles.landed : ''}`}>{card.word}</strong>}
      {(card.lines ?? []).filter(Boolean).map((l) => <span key={l} className={styles.line}>{l}</span>)}
    </>
  );
}

/** O cartão da vez. */
function Table({ card, place, onLater, watch }) {
  const done = useEffectEvent(() => card.pass?.());
  const [held, setHeld] = useState(false);
  const seen = usePageSeen();
  const ms = card.pass && !held && seen ? card.ms ?? READ_MS : null;
  useEffect(() => {
    buzz(60);
  }, []);
  useEffect(() => {
    if (ms == null) return undefined;
    const t = setTimeout(done, ms);
    return () => clearTimeout(t);
  }, [ms]);
  const away = card.pass ?? onLater;
  useBackLayer(true, away, { card: true });
  const buttons = [...(card.later ? [{ label: 'Later', onClick: onLater }] : []), ...(card.buttons ?? [])];
  const extras = [card.extra ?? []].flat();
  const footer = buttons.length > 0 && buttons.map((b) => (
    <StepButton key={b.label} step={b} />
  ));
  return (
    <PreviewFrame z={1000} fit maxWidth={400} role="alertdialog" title={card.title.replace(/ (?=\d)/g, NBSP)} titleId="table-card" kicker={[card.note, place].filter(Boolean).join(' · ') || undefined} onDismiss={away} footer={footer}>
      <div className={styles.body}>
        <CardFace card={card} />
        {card.items?.length > 0 && (
          <ul className={styles.items}>
            {card.items.map((x) => <li key={x.key}><span>{x.text}</span><Button size="sm" onClick={x.onUndo}>Undo</Button></li>)}
          </ul>
        )}
        {card.hp && <Drop key={card.hp.to} hp={card.hp} />}
        {card.chips?.length > 0 && (
          <div className={styles.chips} role="group" aria-label={card.chipsLabel ?? 'Conditions'}>
            {card.chips.map((c) => <Chip key={c.label} active={c.on} onClick={c.onClick}>{c.label}</Chip>)}
          </div>
        )}
        {watch && <Watch w={watch} />}
        {ms != null && <Countdown ms={ms} />}
        {(extras.length > 0 || ms != null) && (
          <div className={styles.small}>
            {extras.map((x) => <Button key={x.label} variant="link" onClick={x.onClick}>{x.label}</Button>)}
            {ms != null && <Button variant="link" onClick={() => setHeld(true)}>Keep open</Button>}
          </div>
        )}
        {card.watch && <Wait spec={card.watch} ms={ms} />}
      </div>
    </PreviewFrame>
  );
}

/** Os avisos dos outros, numa frase por quem falta e uma por quem tem prazo. */
function Watches({ list }) {
  const open = list.filter((w) => !w.end && w.ms == null && !w.choosing);
  const names = [...new Set(open.map((w) => w.who))].join(', ');
  return (
    <>
      {names && <Watch w={{ who: names, ms: null }} />}
      {list.filter((w) => !open.includes(w)).map((w) => <Watch key={w.id} w={w} />)}
    </>
  );
}

const NONE = [];

export default function CardStage({ cards, watches = NONE, tells = NONE, hidden = false }) {
  const [later, setLater] = useState([]);
  const free = [useLayersOpen() > 0, useTyping()].every((x) => !x);
  const waiting = cards.filter((c) => !later.includes(c.id));
  const [next] = waiting;
  const calm = useCalm(free && !!next);
  const card = next && calm ? { ...next, ...next.build?.(), id: next.id } : null;
  const settling = !!next && free && !calm;
  const about = card && watches.find((w) => w.id === card.about);
  const others = watches.filter((w) => w !== about);
  const pill = cards.length > 0 && !card && !settling;
  const waits = cards.filter((c) => c.waits);
  if (hidden || (!cards.length && !watches.length && !tells.length)) return null;
  return createPortal(
    <>
      {waits.map((c) => <Wait key={c.waits.id} spec={c.waits} />)}
      {tells.map((t) => <Wait key={t.id} spec={t} />)}
      {card && <Table key={card.id} card={card} watch={about} place={waiting.length > 1 ? `1 of ${waiting.length}` : undefined} onLater={() => setLater((l) => [...l, card.id])} />}
      {(others.length > 0 || pill) && (
        <div data-floats="" className={styles.corner}>
          <Watches list={others} />
          {pill && (
            <button type="button" className={`${styles.pill} motion-rise`} onClick={() => setLater([])}>
              <span className={styles.count}>{cards.length}</span>
              {cards.length === 1 ? (cards[0].title ?? 'Waiting for you') : 'Waiting for you'}
            </button>
          )}
        </div>
      )}
    </>,
    document.body,
  );
}
