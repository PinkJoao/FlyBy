// =============================================================================
// TraitCard: um traço ou uma feature num cartão, com o texto na frente
// =============================================================================
// O QUE FAZ
//   O ícone do que o texto faz, o nome e o texto, com as palavras de regra tocáveis ali mesmo. Quando o texto não cabe, o cartão
//   inteiro abre a janela dele; quando cabe, não há o que abrir e o cartão só se lê. A aba Species o usa nos traços e a Features do jogo, no
//   que está sempre valendo.
//
// FUNÇÕES
//   TraitCard(props): `name`, `entries`, `note` (de onde vem), `changed` (acende), `title` e `onOpen` (a janela do texto).
//
// DECISÕES E ARMADILHAS
//   - Não vira mais: o verso repetia a frente.
//   - Se o texto cabe é medido na tela, não contado em letras: o mesmo traço cabe no cartão largo e não cabe no estreito. Uma tabela ou uma
//     imagem não aparecem na frente, e por isso sempre abrem.
//   - O botão que abre fica por baixo do texto, e não em volta: um link dentro de um botão não se toca. O texto deixa o toque passar, menos nos links.
//   - A seta no canto é só do cartão que abre: é o que o separa do que só se lê.
//   - Um link na parte cortada sai da ordem do teclado: o foco iria para o que não se vê. Na janela ele está inteiro.
//   - O nome também é texto do livro (`data-entries`): a restrição do Battlerager vem com travessão.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef, useState } from 'react';
import { flatText, taggedText } from '../../selector/blurb';
import { featureIcon } from '../../selector/featureIcon';
import { InlineEntry } from './EntryContent';
import Icon from './Icon';
import styles from './TraitCard.module.css';

const HIDDEN = /"type":"(table|image|gallery)"/;

/** Um traço em cartão. */
export default function TraitCard({ name, entries, note = null, changed = false, title = name, onOpen }) {
  const [cut, setCut] = useState(false);
  const says = useRef(null);

  useLayoutEffect(() => {
    const el = says.current;
    const look = () => {
      const { bottom } = el.getBoundingClientRect();
      setCut(el.scrollHeight > el.clientHeight + 1);
      for (const link of el.querySelectorAll('[role="button"]')) link.tabIndex = link.getBoundingClientRect().top < bottom - 1 ? 0 : -1;
    };
    look();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const seen = new ResizeObserver(look);
    seen.observe(el);
    return () => seen.disconnect();
  }, [entries]);

  const opens = cut || HIDDEN.test(JSON.stringify(entries ?? []));
  return (
    <div className={[styles.card, opens && styles.opens, changed && styles.touched].filter(Boolean).join(' ')} title={title} data-trait={name}>
      {opens && <button type="button" className={styles.open} data-press="" aria-label={`Read ${name}`} title={title} onClick={onOpen} />}
      {opens && <span className={styles.more} aria-hidden="true"><Icon name="chevronRight" /></span>}
      <span className={styles.icon} aria-hidden="true"><Icon name={featureIcon(name, flatText(entries))} /></span>
      <span className={styles.name} data-entries>{name}</span>
      {note && <span className={styles.note}>{note}</span>}
      <span ref={says} className={styles.says} data-entries><InlineEntry text={taggedText(entries)} /></span>
    </div>
  );
}
