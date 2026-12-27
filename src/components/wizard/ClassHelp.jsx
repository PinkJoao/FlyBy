// =============================================================================
// ClassHelp: três perguntas que sugerem três classes, numa janela
// =============================================================================
// O QUE FAZ
//   Quem não sabe o que jogar responde a três perguntas e vê três classes. Tocar numa a leva para o centro do carrossel, onde ainda se
//   lê antes de escolher.
//
// FUNÇÕES
//   Ask({ onDone }): as perguntas, uma por vez.
//   ClassHelp({ db, onFits }): as perguntas e a resposta; `onFits(ids)` recebe as classes na ordem em que lideram o carrossel.
//
// DECISÕES E ARMADILHAS
//   - As perguntas moravam na abertura do guia, antes de a pessoa saber o que é uma classe. Agora esperam pelo botão de
//     interrogação do rodapé, ou por quem fica muito tempo na tela da classe.
//   - A resposta já reordena o carrossel, mesmo que a janela se feche sem tocar em nenhuma das três.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { QUESTIONS, suggestClasses } from '../../engine/guideTrial';
import classEntity, { classIcon } from '../../selector/entities/class';
import { hueOf } from '../home/classHue';
import Button from '../common/Button';
import { useDialogClose } from '../common/dialogContext';
import Icon from '../common/Icon';
import styles from './ClassHelp.module.css';

/** As três perguntas. */
function Ask({ onDone }) {
  const [picks, setPicks] = useState([]);
  const q = QUESTIONS[picks.length];
  const pick = (i) => {
    const next = [...picks, i];
    if (next.length === QUESTIONS.length) onDone(next);
    else setPicks(next);
  };
  return (
    <section key={picks.length} className={`${styles.ask} motion-next`} aria-label={`Question ${picks.length + 1} of ${QUESTIONS.length}`}>
      <h3>{q.ask}</h3>
      <div className={styles.cards}>
        {q.options.map((o, i) => (
          <button key={o.label} type="button" className={styles.card} style={{ '--hue': 275 + i * 40 }} onClick={() => pick(i)}>
            <span className={styles.icon}><Icon name={o.icon} /></span>
            <b>{o.label}</b>
          </button>
        ))}
      </div>
      <p>{picks.length + 1} of {QUESTIONS.length}. There is no wrong answer.</p>
      {picks.length > 0 && <Button variant="link" onClick={() => setPicks(picks.slice(0, -1))}>The question before</Button>}
    </section>
  );
}

/** As perguntas e as três classes. */
export default function ClassHelp({ db, onFits }) {
  const close = useDialogClose();
  const classes = useMemo(() => classEntity.list(db), [db]);
  const [fits, setFits] = useState(null);
  const idsOf = (list) => list.map((c) => classEntity.idOf(c));
  if (!fits) {
    return <Ask onDone={(picks) => {
      const list = suggestClasses(classes, picks);
      setFits(list);
      onFits(idsOf(list));
    }} />;
  }
  return (
    <section className={`${styles.ask} motion-next`} aria-label="Classes that fit your answers">
      <h3>These fit your answers</h3>
      <div className={styles.fits}>
        {fits.map((c) => (
          <button key={classEntity.idOf(c)} type="button" className={styles.fit} style={{ '--hue': hueOf(c.name.toLowerCase()) }} onClick={() => {
            onFits(idsOf([c, ...fits.filter((x) => x !== c)]));
            close();
          }}>
            <span className={styles.icon}><Icon name={classIcon(c.name)} /></span>
            <b>{c.name}</b>
          </button>
        ))}
      </div>
      <p>Tap one to read about it. Nothing is chosen yet.</p>
      <Button variant="link" onClick={() => setFits(null)}>Answer again</Button>
    </section>
  );
}
