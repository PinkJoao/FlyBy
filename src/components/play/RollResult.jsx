// =============================================================================
// RollResult: o resultado de uma rolagem, no centro da tela, com o próximo passo
// =============================================================================
// O QUE FAZ
//   Depois do dado, um cartão com o total, os dados e o que fazer agora: "Roll damage" depois de um ataque, "Apply to" no dano de um
//   monstro, "Adjust" (a mesma rolagem com vantagem, um bônus), "Change" (outro resultado, à mão, engine/rollEdit) e "Undo". Sem próximo passo, some sozinho.
//
// FUNÇÕES
//   RollResult({ event, steps, onAdjust, onChange, onUndo, onClose }): `steps` são os próximos passos ({ label, onClick }), o primeiro em destaque.
//     Num Multiattack sem alvo o evento traz `rows` ({ event, done, onDamage }), um golpe por linha (AttackRows).
//   useCards(): quantos cartões estão na tela, com este.
//
// DECISÕES E ARMADILHAS
//   - No centro, como os cartões da mesa, mas sem véu e sem segurar nada: tocar fora o fecha e o toque ainda
//     vale onde caiu, e rolar a página não o fecha. Fechar não perde o passo: ele continua no histórico.
//   - Uma janela ou um cartão da mesa que abre por cima o fecha: nunca há dois resultados na tela. Por isso ele entra na pilha do voltar
//     como cartão, e conta os outros.
//   - O 20 natural acende o número em dourado, e o 1 o faz tremer; o celular vibra no 20 (haptics).
//   - Nasce escondido enquanto o dado ou a janela da rolagem ainda sai da tela.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { backStack } from '../../backStack';
import { namesOf } from '../../engine/targetNames';
import { diceOf } from '../../engine/rollAsk';
import { changeText, shownTotal } from '../../engine/rollEdit';
import { useBackLayer, useLayersOpen } from '../../hooks/useBack';
import { READ_MS } from '../../session/beats';
import Button from '../common/Button';
import CloseButton from '../common/CloseButton';
import Tag from '../common/Tag';
import StepButton from './DieButton';
import { Countdown } from '../session/CardStage';
import styles from './RollResult.module.css';

const useCards = () => useSyncExternalStore(backStack?.watch ?? (() => () => {}), () => (backStack ? backStack.liveCount() - backStack.coverCount() : 0));

/** Os golpes de um Multiattack, cada um com o dano dele. */
function AttackRows({ rows, run }) {
  return (
    <ul className={styles.rows}>
      {rows.map(({ event, done, onDamage }) => (
        <li key={event.id}>
          <strong>{event.rolls.total}</strong>
          <span>{event.payload.name}{event.rolls.isCritical ? ' (critical)' : event.rolls.isFumble ? ' (natural 1)' : ''}</span>
          {onDamage && <Button size="sm" variant={done ? 'default' : 'primary'} onClick={run(onDamage)} aria-label={`Roll damage: ${event.label}`}>{done ? 'Again' : 'Damage'}</Button>}
        </li>
      ))}
    </ul>
  );
}

export default function RollResult({ event, steps = [], onAdjust = null, onChange = null, onUndo = null, onClose }) {
  const boxRef = useRef(null);
  const covered = useLayersOpen() > 0;
  const cards = useCards();
  const [free, setFree] = useState(!covered);
  if (!covered && !free) setFree(true);
  const close = useEffectEvent(onClose);
  const waits = steps.some((s) => !s.soft) || !!event.rows;
  const over = free && (covered || cards > 1);
  useBackLayer(free, onClose, { card: true });
  useEffect(() => {
    if (over) close();
  }, [over]);
  useEffect(() => {
    if (!free || waits) return undefined;
    const t = setTimeout(close, READ_MS);
    return () => clearTimeout(t);
  }, [free, waits]);
  useEffect(() => {
    if (!free) return undefined;
    const away = (e) => {
      if (!boxRef.current?.contains(e.target)) close();
    };
    const key = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('click', away, true);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', away, true);
      document.removeEventListener('keydown', key);
    };
  }, [free]);
  if (!free || over) return null;

  const { rolls = {}, payload, kind } = event;
  const critical = rolls.isCritical || payload?.critical;
  const d20 = kind !== 'damageRoll' && (rolls.isCritical ? 'top' : rolls.isFumble ? 'low' : null);
  const run = (fn) => () => {
    onClose();
    fn();
  };
  const [first, ...rest] = steps;
  return createPortal(
    <div className={styles.stage}>
      <section ref={boxRef} className={`${styles.card} ${critical ? styles.critical : ''} motion-pop`} role="status" aria-label="Roll result">
        <CloseButton onClick={onClose} className={styles.close} />
        <span className={styles.title}>{event.label}</span>
        {event.rows ? <AttackRows rows={event.rows} run={run} /> : (
          <>
            <strong className={`${styles.total} ${d20 ? styles[d20] : kind === 'damageRoll' ? styles.slam : ''}`}>{shownTotal(event)}</strong>
            <span className={styles.dice}>{diceOf(event)}</span>
            {payload?.edited && <span className={styles.note}>{changeText(event)}</span>}
          </>
        )}
        <span className={styles.tags}>
          {rolls.mode && rolls.mode !== 'normal' && <Tag>{rolls.mode === 'advantage' ? 'Advantage' : 'Disadvantage'}</Tag>}
          {critical && <Tag tone="success">{['attack', 'damageRoll', 'use'].includes(kind) ? 'Critical' : 'Natural 20'}</Tag>}
          {rolls.isFumble && <Tag tone="danger">Natural 1</Tag>}
          {payload?.edited && <Tag tone="warning">Changed</Tag>}
          {kind === 'damageRoll' && payload?.types?.length > 0 && <Tag>{payload.types.join(' / ')}</Tag>}
        </span>
        {payload?.at?.length > 0 && <span className={styles.note}>{`At ${namesOf(payload.at.map((t) => t.name))}`}</span>}
        {payload?.act && <span className={styles.note}>Sent to the DM</span>}
        {!waits && <Countdown ms={READ_MS} />}
        {first && <StepButton step={{ ...first, primary: !first.soft, onClick: run(first.onClick) }} block />}
        {(rest.length > 0 || onAdjust || onChange || onUndo) && (
          <span className={styles.more}>
            {rest.map((s) => <StepButton key={s.label} step={{ ...s, onClick: run(s.onClick) }} size="sm" />)}
            {onAdjust && <Button size="sm" onClick={run(onAdjust)} title="Advantage, a bonus or an effect, with the same dice">Adjust</Button>}
            {onChange && <Button size="sm" onClick={run(onChange)} title="Type another result; it stays marked as changed">Change</Button>}
            {onUndo && <Button size="sm" onClick={run(onUndo)}>Undo</Button>}
          </span>
        )}
      </section>
    </div>,
    document.body,
  );
}
