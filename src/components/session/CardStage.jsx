// =============================================================================
// CardStage: o que está acontecendo na mesa, no centro da tela, um cartão de cada vez
// =============================================================================
// O QUE FAZ
//   Mostra o primeiro da fila de avisos da sessão na janela do app: quem fez e em quem, com os retratos, o resultado numa palavra
//   grande, a conta e os botões. "Later", o X e o toque fora o guardam numa pílula no pé da tela, com o número.
//
// FUNÇÕES
//   CardStage({ cards }): `cards` é a fila: { id, build } ou o cartão pronto; só o da vez é montado. Um cartão: { id, title, faces
//     ([{ art, side, name }], quem fez primeiro), word, tone ('good' ou 'bad'), lines, hp ({ from, to, max }), later (com o botão "Later"), buttons
//     ([{ label, onClick, primary, busy }]), chips ([{ label, on, onClick }]), extra (um botão pequeno no corpo: { label, onClick }), pass (some sozinho: faz isto em PASS_MS) }.
//   Table({ card, place, onLater }): o cartão da vez. Faces({ faces }): os retratos, com a seta entre os dois lados.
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
//   - Um cartão que some sozinho não tem o que decidir: é o que errou.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useBackLayer, useLayersOpen } from '../../hooks/useBack';
import Button from '../common/Button';
import Chip from '../common/Chip';
import HpBar from '../common/HpBar';
import Icon from '../common/Icon';
import { PreviewFrame } from '../common/PreviewLayer';
import Token from '../common/Token';
import styles from './CardStage.module.css';

const NBSP = String.fromCharCode(160);
const PASS_MS = 3000;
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
function Faces({ faces }) {
  const [by, ...on] = faces;
  const shown = on.slice(0, 3);
  return (
    <div className={styles.faces}>
      <Token art={by.art} side={by.side} size={72} />
      {on.length > 0 && <Icon name="chevronRight" className={styles.arrow} />}
      {shown.map((f, i) => <Token key={f.name + i} art={f.art} side={f.side} size={on.length > 1 ? 52 : 72} />)}
      {on.length > shown.length && <span className={styles.more}>{`+${on.length - shown.length}`}</span>}
    </div>
  );
}

/** O cartão da vez. */
function Table({ card, place, onLater }) {
  const done = useEffectEvent(() => card.pass?.());
  const passes = !!card.pass;
  useEffect(() => {
    navigator.vibrate?.(60);
    if (!passes) return undefined;
    const t = setTimeout(done, PASS_MS);
    return () => clearTimeout(t);
  }, [passes]);
  const away = card.pass ?? onLater;
  useBackLayer(true, away, { card: true });
  const buttons = [...(card.later ? [{ label: 'Later', onClick: onLater }] : []), ...(card.buttons ?? [])];
  const footer = buttons.length > 0 && buttons.map((b) => (
    <Button key={b.label} variant={b.primary ? 'primary' : 'default'} onClick={b.onClick} disabled={b.busy}>{b.label}</Button>
  ));
  return (
    <PreviewFrame z={1000} fit maxWidth={400} role="alertdialog" title={card.title.replace(/ (?=\d)/g, NBSP)} titleId="table-card" kicker={place} onDismiss={away} footer={footer}>
      <div className={styles.body}>
        {card.faces?.length > 0 && <Faces faces={card.faces} />}
        {card.word && <strong className={`${styles.word} ${card.tone ? styles[card.tone] : ''}`}>{card.word}</strong>}
        {(card.lines ?? []).filter(Boolean).map((l) => <span key={l} className={styles.line}>{l}</span>)}
        {card.hp && <Drop hp={card.hp} />}
        {card.chips?.length > 0 && (
          <div className={styles.chips} role="group" aria-label="Conditions">
            {card.chips.map((c) => <Chip key={c.label} active={c.on} onClick={c.onClick}>{c.label}</Chip>)}
          </div>
        )}
        {card.extra && <Button variant="link" onClick={card.extra.onClick}>{card.extra.label}</Button>}
      </div>
    </PreviewFrame>
  );
}

export default function CardStage({ cards }) {
  const [later, setLater] = useState([]);
  const free = [useLayersOpen() > 0, useTyping()].every((x) => !x);
  const waiting = cards.filter((c) => !later.includes(c.id));
  const [next] = waiting;
  const calm = useCalm(free && !!next);
  const show = next && calm;
  if (!cards.length || (next && free && !calm)) return null;
  if (show) {
    const card = next.build ? { ...next.build(), id: next.id } : next;
    return createPortal(
      <Table key={card.id} card={card} place={waiting.length > 1 ? `1 of ${waiting.length}` : undefined} onLater={() => setLater((l) => [...l, card.id])} />,
      document.body,
    );
  }
  return createPortal(
    <button type="button" className={`${styles.pill} motion-rise`} onClick={() => setLater([])}>
      <span className={styles.count}>{cards.length}</span>
      {cards.length === 1 ? (cards[0].title ?? 'Waiting for you') : 'Waiting for you'}
    </button>,
    document.body,
  );
}
