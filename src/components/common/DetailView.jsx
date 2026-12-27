// =============================================================================
// DetailView: a ficha de informação de uma entidade
// =============================================================================
// O QUE FAZ
//   Imagem (fluff), nome e fonte, os traços mecânicos (raw.entries) e a lore
//   (fluff.entries), como no 5etools. A entity pode expor `fluff(raw, db)` para
//   imagens e lore, e `sections(raw, db)` para SEÇÕES RETRÁTEIS entre as chips e o
//   corpo: informação verdadeira e volumosa que só ocupa espaço quando pedida (as
//   listas de uma magia). Como o corpo é `entries`, as tags viram links.
//
// FUNÇÕES
//   Expando(props): uma seção retrátil, fechada por padrão.
//   DetailView(props): a ficha. A entity com `window` abre na janela de leitura (ReadingView), que recebe também `who`, `status`, `level`,
//     `onLevel`, `news` e `children`; com `hideImage` ou `hideMeta` (o carrossel) fica o corpo de sempre.
//   FullDetail(props): a ficha das entities sem `window` (classe, espécie, criatura).
//
// DECISÕES E ARMADILHAS
//   - O tom de cada chip de meta vem de metaChip (./metaChip.js), o mesmo do carrossel;
//     o chip é o Chip comum no tamanho normal, que quebra a linha.
//   - O dado que tem uma regra por trás (Size, Hit Die, a maestria) é um link para ela (metaRule.js).
//   - Galeria clicável: expande em tela cheia, carrossel quando há
//     várias artes (as linhagens). A imagem que se troca (o item) está no ReadingView.
//   - `hideImage` e `hideMeta` (com `hideHeader`) deixam só o corpo: o cartão do
//     carrossel (selector/SelectorCarousel) já desenha a arte, o nome e as chips.
//   - `skip` tira o parágrafo que o resumo do carrossel já mostrou (do corpo, senão da
//     lore), e com `hideHeader` a seção que repete o nome da entrada perde o nome
//     (o texto da classe vem numa seção "Fighter"; `trimEntries`).
// -----------------------------------------------------------------------------

import { useContext, useState } from 'react';
import EntryContent from './EntryContent';
import SourceTag from './SourceTag';
import ImageCarousel from './ImageCarousel';
import { imgUrl } from './media';
import styles from './DetailView.module.css';
import Icon from './Icon';
import Chip from './Chip';
import Collapse from './Collapse';
import { metaChip } from './metaChip';
import { metaRuleEntry } from './metaRule';
import { showRulePopup } from './RulePopup';
import { ReadContext } from './readContext';
import { trimEntries } from '../../selector/teaser';
import ReadingView from './ReadingView';

/** Seção retrátil (chevron e rótulo), fechada por padrão. */
function Expando({ label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? `${styles.expando} ${styles.expandoOpen}` : styles.expando}>
      <button type="button" className={styles.expandoHead} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.expandoChevron} aria-hidden="true"><Icon name="chevron" /></span>
        <span className={styles.expandoLabel}>{label}</span>
      </button>
      <Collapse open={open}>
        <div className={styles.expandoBody}>{children}</div>
      </Collapse>
    </div>
  );
}

/** A ficha de informação de uma entidade. */
export default function DetailView(props) {
  const { entity, raw, hideImage, hideMeta } = props;
  return raw && entity?.window && !hideImage && !hideMeta ? <ReadingView {...props} /> : <FullDetail {...props} />;
}

/** A ficha das entities sem janela de leitura. */
function FullDetail({
  entity,
  raw,
  db,
  capImage = false,
  hideHeader = false,
  hideImage = false,
  hideMeta = false,
  skip = null,
}) {
  const read = useContext(ReadContext);
  const fluff = raw ? (entity?.fluff?.(raw, db) ?? null) : null;
  const gallery = (fluff?.images ?? []).filter((i) => i.href).map((i) => ({ src: imgUrl(i.href), credit: i.credit, alt: raw?.name }));
  if (!raw) return null;

  const meta = entity?.meta?.(raw, db) ?? [];
  const trimOpts = { skip, dropName: hideHeader ? raw.name : null };
  const body = trimEntries(entity?.entries?.(raw, db) ?? raw.entries, trimOpts);
  const bodyEntries = body.entries;
  const loreEntries = fluff?.entries?.length
    ? trimEntries(fluff.entries, { ...trimOpts, skip: body.removed ? null : skip }).entries
    : null;
  const sections = (entity?.sections?.(raw, db) ?? []).filter((s) => s?.entries?.length);

  return (
    <div className={styles.detail}>
      {!hideImage && gallery.length > 0 && <ImageCarousel images={gallery} capped={capImage} alt={raw.name} />}

      {!hideHeader && <h3 className={styles.name}>{raw.name}</h3>}
      {!hideHeader && raw.source && (
        <p className={styles.src}>
          <SourceTag source={raw.source} />
        </p>
      )}

      {!hideMeta && meta.length > 0 && (
        <div className={styles.meta}>
          {meta.map((m, i) => {
            const rule = metaRuleEntry(db, m);
            return (
              <Chip key={`${m.label ?? m.value}-${i}`} onCard wrap link={!!rule} onClick={rule ? () => (read ? read({ rule }) : showRulePopup(rule)) : undefined} {...metaChip(m)}>
                {m.label ? <b>{m.label}</b> : null} {m.value}
              </Chip>
            );
          })}
        </div>
      )}

      {sections.map((s) => (
        <Expando key={s.id} label={s.label}>
          <EntryContent entries={s.entries} />
        </Expando>
      ))}

      {bodyEntries?.length > 0 && <EntryContent entries={bodyEntries} />}

      {loreEntries?.length > 0 && (
        <div className={styles.lore}>
          <span className={styles.loreLabel}>Lore</span>
          <EntryContent entries={loreEntries} />
        </div>
      )}
    </div>
  );
}
