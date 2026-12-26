// =============================================================================
// PersonalityStoryStep: o passo de personalidade e história
// =============================================================================
// O QUE FAZ
//   Os quatro traços (RoleplayTraits, com as cartas de sugestão) e a HISTÓRIA (StoryField, com as perguntas das escolhas), em `identity`:
//   as mesmas peças das abas Biography e Background (DDL-0491). Nada muda números.
//
// FUNÇÕES
//   PersonalityStoryStep(props): o passo.
// -----------------------------------------------------------------------------

import { RoleplayTraits } from '../../common/RoleplayField';
import StoryField from '../../common/StoryField';
import { questionsFor } from '../../builder/originStory';
import StepExplain from './StepExplain';
import styles from './steps.module.css';

export default function PersonalityStoryStep({ character, db, onChange }) {
  const identity = character.identity ?? {};
  const set = (patch) => onChange({ ...character, identity: { ...identity, ...patch } });

  return (
    <div className={styles.step}>
      <StepExplain>
        This is the heart of who your character is, beyond the numbers. None of it changes your
        mechanics, it&apos;s for you and your table. Write as much as you like, or tap <strong>Suggest</strong> and
        turn the cards to find an idea. You can keep writing on the sheet later.
      </StepExplain>

      <RoleplayTraits identity={identity} db={db} onChange={set} />

      <div className={styles.field}>
        <span className={styles.fieldLabel}>Story</span>
        <StoryField
          value={identity.backstory ?? ''}
          questions={questionsFor(character, db)}
          placeholder="Where did they come from, and how did they end up an adventurer?"
          onChange={(backstory) => set({ backstory })}
        />
      </div>
    </div>
  );
}
