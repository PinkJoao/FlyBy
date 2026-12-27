// =============================================================================
// StoryField: a história do personagem, com perguntas para começar
// =============================================================================
// O QUE FAZ
//   O texto livre de `identity.backstory`, que cresce com o que se escreve, e embaixo até quatro perguntas tiradas das escolhas da ficha.
//   Tocar numa põe a pergunta no fim do texto, com o cursor na linha da resposta. A aba Background e o guia usam o mesmo.
//
// FUNÇÕES
//   StoryField({ value, questions, placeholder, onChange }): o campo.
//
// DECISÕES E ARMADILHAS
//   - A pergunta usada sai da fila e a próxima entra: são sempre poucas, e nunca a mesma duas vezes.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { addQuestion, askedIn } from '../../engine/storyQuestions';
import Chip from './Chip';
import { AutoTextarea } from './TextLine';
import styles from './StoryField.module.css';

const SHOWN = 4;

/** O campo da história. */
export default function StoryField({ value, questions = [], placeholder, onChange }) {
  const ref = useRef(null);
  const left = questions.filter((q) => !askedIn(value, q)).slice(0, SHOWN);
  const ask = (question) => {
    onChange(addQuestion(value, question));
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };
  return (
    <div className={styles.story}>
      <AutoTextarea innerRef={ref} className={styles.field} rows={5} value={value ?? ''} placeholder={placeholder} aria-label="Story" onChange={(e) => onChange(e.target.value)} />
      {left.length > 0 && (
        <div className={styles.ask}>
          <span>Not sure where to start? Tap a question and answer it.</span>
          <div className={styles.chips}>
            {left.map((q) => <Chip key={q} add wrap onClick={() => ask(q)}>{q}</Chip>)}
          </div>
        </div>
      )}
    </div>
  );
}
