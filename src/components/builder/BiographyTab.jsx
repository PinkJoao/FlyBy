// =============================================================================
// BiographyTab: quem o personagem é, fora das regras
// =============================================================================
// O QUE FAZ
//   Quatro cartões de traços (com as cartas de sugestão), a aparência ao lado do retrato, com os detalhes em etiquetas, e as notas do jogador.
//   Nada aqui muda um número. A HISTÓRIA mora na aba Background, e a aba Story, em jogo, junta tudo para ler.
//
// FUNÇÕES
//   BiographyTab(props): a aba (`onChange` recebe um patch de `identity`).
//
// DECISÕES E ARMADILHAS
//   - Traços, aparência e detalhes existem 1:1 no `system.details` do Foundry; as notas não saem do aparelho (engine/notes, DDL-0491).
// -----------------------------------------------------------------------------

import Looks from '../common/LooksPanel';
import NotesBlock from '../common/NotesBlock';
import { RoleplayTraits } from '../common/RoleplayField';
import { AutoTextarea } from '../common/TextLine';
import Thumb from '../common/Thumb';
import { portraitIcon } from '../common/portraitIcon';
import { TUT } from '../../tutorial/anchors';
import styles from './BiographyTab.module.css';

/**
 * A aba de biografia.
 * @param {object} props
 * @param {import('../../schema/character').Character} props.character
 * @param {object} [props.db]
 * @param {(patch: object) => void} props.onChange
 */
export default function BiographyTab({ character, db, onChange }) {
  const identity = character.identity ?? {};
  return (
    <div className={styles.tab}>
      <section className={styles.section} data-tour={TUT.TAB_BIO_TRAITS}>
        <h3 className={styles.sectionTitle}>Traits</h3>
        <RoleplayTraits identity={identity} db={db} onChange={onChange} />
      </section>

      <section className={styles.section} data-tour={TUT.TAB_BIO_DETAILS}>
        <h3 className={styles.sectionTitle}>Appearance</h3>
        <div className={styles.looks}>
          <Thumb src={character.meta?.portrait ?? null} icon={portraitIcon(character)} width={104} className={styles.portrait} />
          <AutoTextarea
            className={styles.textarea}
            rows={4}
            value={identity.appearance ?? ''}
            placeholder="What do people notice first?"
            aria-label="Appearance"
            onChange={(e) => onChange({ appearance: e.target.value })}
          />
        </div>
        <Looks identity={identity} onChange={onChange} />
      </section>

      <section className={styles.section} data-tour={TUT.TAB_BIO_NOTES}>
        <div className={styles.sectionHead}>
          <h3 className={styles.sectionTitle}>Notes</h3>
          <span className={styles.sectionHint}>Only you see them. They are in the Story tab while you play.</span>
        </div>
        <NotesBlock characterId={character.id} identity={identity} onChange={onChange} />
      </section>
    </div>
  );
}
