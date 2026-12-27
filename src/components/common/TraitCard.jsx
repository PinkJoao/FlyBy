// =============================================================================
// TraitCard: um traço ou uma feature num cartão que vira
// =============================================================================
// O QUE FAZ
//   O ícone do que o texto faz, o nome e as primeiras linhas; tocado, o texto curto aparece no verso e o longo abre a janela. A aba
//   Species o usa nos traços e a Features do jogo, no que está sempre valendo.
//
// FUNÇÕES
//   TraitCard(props): `name`, `entries`, `note` (de onde vem), `changed` (acende), `title` e `onOpen` (a janela do texto).
//
// DECISÕES E ARMADILHAS
//   - Curto é o que cabe no verso de um cartão de 150 px sem esticá-lo (SHORT) e não tem tabela: as duas faces têm a mesma altura.
//   - O nome também é texto do livro (`data-entries`): a restrição do Battlerager vem com travessão.
// -----------------------------------------------------------------------------

import { flatText } from '../../selector/blurb';
import { featureIcon } from '../../selector/featureIcon';
import EntryContent from './EntryContent';
import FlipCard from './FlipCard';
import Icon from './Icon';
import styles from './TraitCard.module.css';

const SHORT = 120;

/** Um traço em cartão. */
export default function TraitCard({ name, entries, note = null, changed = false, title = name, onOpen }) {
  const text = flatText(entries);
  const short = !!text && text.length <= SHORT && !JSON.stringify(entries).includes('"type":"table"');
  return (
    <FlipCard
      label={name}
      touched={changed}
      title={title}
      front={(
        <span className={styles.trait}>
          <span className={styles.icon} aria-hidden="true"><Icon name={featureIcon(name, text)} /></span>
          <span className={styles.name} data-entries>{name}</span>
          {note && <span className={styles.note}>{note}</span>}
          <span className={styles.says} data-entries>{text}</span>
        </span>
      )}
      back={short ? <div className={styles.back}><EntryContent entries={entries} /></div> : null}
      onTap={short ? null : onOpen}
    />
  );
}
