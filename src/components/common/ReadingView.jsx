// =============================================================================
// ReadingView: a janela de leitura em seis partes
// =============================================================================
// O QUE FAZ
//   O mesmo conteúdo do DetailView na ordem do uso, para toda entity que expõe `window(raw, { db, who, level })`: a imagem pequena e o que a coisa é,
//   os números que decidem (o toque mostra a conta), o círculo ou as cargas quando o efeito muda com eles, "How to use it" atrás de um botão, a regra
//   inteira em blocos com título, e os detalhes em rótulo e valor. Quem não tem número nenhum (um feat) começa na regra.
//
// FUNÇÕES
//   ReadingView(props): a janela. `status` é o fim da linha ("prepared for Wizard"), `news` vem sob os números (o que vestir mudou), `children` antes da
//     regra (quantidade, magias do item, o que há no contêiner), `level` e `onLevel` o círculo escolhido (sem eles, a janela guarda o seu).
//   Por dentro: Art(props): a imagem de 58 px, que abre grande e, no item mágico, inclina na mão (FoilCard); Tiles(props), Picker(props), HowTo(props), Rule(props): os blocos; Value(props): o valor de um fato, com as partes tocáveis; Details(props): os
//     detalhes (com `factsFirst`, os fatos antes da regra), com as listas e a lore que abrem no lugar; Fold(props): uma parte que abre; pieces(entries, name): a regra em blocos, os nomeados com título.
//
// DECISÕES E ARMADILHAS
//   - "How to use it" nasce fechado: quem já joga não paga por ele, e o botão tem nome, não só o "?".
//   - Um círculo acima dos que a ficha tem fica tracejado e continua escolhível (liberdade com aviso).
//   - Duas colunas só quando a própria janela é larga (container query): o detalhe do seletor e o celular seguem numa.
//   - O desenho é o mesmo da linha do painel (`thumbOf`).
//   - Os detalhes são uma lista só, uma linha por fato: em duas colunas, com os valores longos na linha inteira, sobravam meias linhas.
//   - A linha inteira de um detalhe abre a explicação dele; as partes do valor (Verbal, Somatic, Material) e o livro ficam por cima, com a sua.
//   - Um bloco sem dado não aparece; o conteúdo importado sem campos fica com a regra e os detalhes.
//   - Os chips de antes viraram a linha do nome, os números e os detalhes: nenhuma informação saiu, e o que tinha uma regra por trás segue tocável.
// -----------------------------------------------------------------------------

import { Fragment, useContext, useId, useState } from 'react';
import { showImageViewer } from '../../store/imageViewerStore';
import { thumbOf } from '../../selector/rowModel';
import { trimEntries } from '../../selector/teaser';
import { tintOf } from './damageTint';
import { imgUrl } from './media';
import { metaChip } from './metaChip';
import { metaRuleEntry } from './metaRule';
import { ReadContext } from './readContext';
import { showRulePopup } from './RulePopup';
import Collapse from './Collapse';
import CostMark from './CostMark';
import EntryContent from './EntryContent';
import FoilCard from './FoilCard';
import Icon from './Icon';
import SourceTag from './SourceTag';
import styles from './ReadingView.module.css';

const COST_LABEL = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction' };

/** A imagem pequena, que abre grande; em Build, também muda. */
function Art({ raw, icon, tint, gallery, foil, onPick, actions }) {
  const [broken, setBroken] = useState(null);
  const src = gallery[0]?.src ?? null;
  const shown = src && src !== broken;
  const face = shown ? <img src={src} alt="" onError={() => setBroken(src)} /> : <Icon name={onPick && !shown ? 'addImage' : icon} />;
  const cls = foil ? `${styles.art} ${styles.held}` : styles.art;
  const framed = (art) => (foil ? <FoilCard color={foil.color}>{art}</FoilCard> : art);
  const style = { '--tint': foil?.color ?? tint ?? 'var(--accent)' };
  if (!shown && !onPick) return framed(<span className={cls} style={style} aria-hidden="true">{face}</span>);
  return framed(
    <button type="button" className={cls} style={style} data-press onClick={() => (shown ? showImageViewer(gallery, 0, actions) : onPick())} title={shown ? 'View image' : 'Add image'} aria-label={shown ? `Picture of ${raw.name}` : 'Add image'}>
      {face}
    </button>,
  );
}

/** Os números que decidem; o toque abre a conta. */
function Tiles({ tiles }) {
  const [open, setOpen] = useState(null);
  const id = useId();
  const now = tiles.find((t) => t.key === open);
  return (
    <div className={styles.tiles} style={{ '--n': tiles.length === 4 ? 2 : tiles.length }} data-reading-tiles="">
      {tiles.map((t) => (
        <button
          key={t.key}
          type="button"
          className={[styles.tile, t.tone ? styles[t.tone] : null].filter(Boolean).join(' ')}
          style={t.tint ? { '--tint': t.tint === 'heal' ? 'var(--success)' : tintOf(t.tint) ?? undefined } : undefined}
          aria-expanded={open === t.key}
          aria-controls={id}
          onClick={() => setOpen(open === t.key ? null : t.key)}
        >
          <b className={t.value.length > 9 ? styles.long : t.value.length > 6 ? styles.mid : undefined}>{t.value}</b>
          <span>{t.label}</span>
        </button>
      ))}
      <div id={id} className={styles.sum} aria-live="polite">
        <Collapse open={!!now}><p>{now?.how}</p></Collapse>
      </div>
    </div>
  );
}

/** O círculo do espaço, ou as cargas a gastar. */
function Picker({ label, note, levels, level, onLevel }) {
  const far = levels.some((l) => l.far);
  return (
    <div className={styles.part}>
      <h4 className={styles.head}>{label}{note ? `: ${note}` : ''}</h4>
      <div className={styles.levels} role="group" aria-label={label}>
        {levels.map((l) => (
          <button key={l.value} type="button" className={l.far ? styles.far : undefined} aria-pressed={l.value === level} title={l.far ? 'Above the slots you have now' : undefined} onClick={() => onLevel(l.value)}>{l.value}</button>
        ))}
      </div>
      {far && levels.find((l) => l.value === level)?.far && <p className={styles.note}>You have no slot of this level yet.</p>}
    </div>
  );
}

/** Quanto custa e quanto dura, com o passo a passo atrás do botão. */
function HowTo({ steps, cost, when }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const text = when?.length ? when.join(', ') : COST_LABEL[cost] ?? '';
  return (
    <div className={styles.how}>
      <div className={styles.when}>
        {text && <span>{cost && <CostMark cost={cost} label={COST_LABEL[cost]} />}{text}</span>}
        <button type="button" className={styles.ask} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Icon name="help" /> How to use it</button>
      </div>
      <div id={id}>
        <Collapse open={open}>
          <ol className={styles.steps}>
            {steps.map((s, i) => <li key={s.text}><i aria-hidden="true">{i + 1}</i><span>{s.cost && <CostMark cost={s.cost} label={COST_LABEL[s.cost]} />}{s.text}</span></li>)}
          </ol>
        </Collapse>
      </div>
    </div>
  );
}

/** A regra em pedaços: o texto corrido junto, cada bloco com nome por si. */
function pieces(entries) {
  const out = [];
  for (const e of entries ?? []) {
    const named = e && typeof e === 'object' && ['entries', 'section', undefined].includes(e.type) && e.name && Array.isArray(e.entries);
    if (named) out.push({ name: String(e.name).replace(/[:.]$/, ''), entries: e.entries });
    else if (out.length && !out.at(-1).name) out.at(-1).entries.push(e);
    else out.push({ name: null, entries: [e] });
  }
  return out;
}

/** O texto inteiro. */
function Rule({ entries, tagOf }) {
  const list = pieces(entries);
  if (!list.length) return null;
  return (
    <div className={styles.part}>
      <h4 className={styles.head}>The rule</h4>
      {list.map((p, i) => {
        if (!p.name) return <EntryContent key={i} entries={p.entries} />;
        const tag = tagOf?.(p.name);
        return (
          <section key={i} className={styles.term}>
            <h5>{p.name}{tag && <span>{tag}</span>}</h5>
            <EntryContent entries={p.entries} />
          </section>
        );
      })}
    </div>
  );
}

/** Uma parte que abre no lugar. */
function Fold({ label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.fold}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{label}<Icon name="chevron" /></button>
      <Collapse open={open}><div className={styles.foldBody}>{children}</div></Collapse>
    </div>
  );
}

/** O valor de um fato; o que tem partes (os componentes de uma magia) abre cada uma. */
function Value({ m, rule, onRule }) {
  if (m.parts?.length) return m.parts.map((p, i) => <Fragment key={p.text}>{i > 0 ? ', ' : ''}<button type="button" onClick={() => onRule(p.about)}>{p.text}</button></Fragment>);
  return rule && !m.label ? 'Yes' : m.value;
}

/** Os detalhes: rótulo e valor, as listas e a lore. */
function Details({ facts, source = null, sections = [], lore = null, onRule, title = 'Details' }) {
  return (
    <div className={styles.part}>
      {title && (facts.length > 0 || source) && <h4 className={styles.head}>{title}</h4>}
      {(facts.length > 0 || source) && (
        <dl className={styles.facts}>
          {facts.map(({ m, rule }, i) => {
            const tone = metaChip(m).tone;
            return (
              <div key={`${m.label ?? m.value}-${i}`}>
                <dt>{rule ? <button type="button" onClick={() => onRule(rule)}>{m.label ?? m.value}</button> : m.label ?? 'Also'}</dt>
                <dd className={tone ? styles[tone] : undefined}><Value m={m} rule={rule} onRule={onRule} /></dd>
              </div>
            );
          })}
          {source && <div><dt>Source</dt><dd><SourceTag source={source} full /></dd></div>}
        </dl>
      )}
      {sections.map((s) => <Fold key={s.id} label={s.label}><EntryContent entries={s.entries} /></Fold>)}
      {lore?.length > 0 && <Fold label="Lore"><EntryContent entries={lore} /></Fold>}
    </div>
  );
}

export default function ReadingView({ entity, raw, db, who = null, status = null, level, onLevel, news = null, children = null, customImg, onImgClick, onImgRemove, hideHeader = false, foil = null }) {
  const read = useContext(ReadContext);
  const [own, setOwn] = useState(null);
  const at = level ?? own;
  const w = entity.window(raw, { db, who: who ?? entity.who?.(raw) ?? null, level: at });
  const fluff = entity.fluff?.(raw, db) ?? null;
  const gallery = customImg
    ? [{ src: customImg, alt: raw.name }]
    : (fluff?.images ?? []).filter((i) => i.href).map((i) => ({ src: imgUrl(i.href), credit: i.credit, alt: raw.name }));
  const actions = onImgClick
    ? [{ label: 'Change', onClick: onImgClick }, ...(customImg && onImgRemove ? [{ label: 'Remove', tone: 'danger', onClick: onImgRemove }] : [])]
    : undefined;
  const onRule = (rule) => (read ? read({ rule }) : showRulePopup(rule));
  const hidden = new Set(w.shown ?? []);
  const facts = (entity.meta?.(raw, db) ?? []).filter((m) => !hidden.has(m.label ?? m.value)).map((m) => ({ m, rule: metaRuleEntry(db, m) }));
  const entries = trimEntries(entity.entries?.(raw, db) ?? raw.entries, { dropName: raw.name }).entries;
  const lore = fluff?.entries?.length ? trimEntries(fluff.entries, { dropName: raw.name }).entries : null;
  const sections = (entity.sections?.(raw, db) ?? []).filter((s) => s?.entries?.length);
  const tint = w.tint ?? entity.tint?.(raw) ?? null;
  const icon = thumbOf(raw, entity, db).icon ?? 'info';
  const pick = (n) => {
    setOwn(n);
    onLevel?.(n, w);
  };
  const using = w.tiles?.length > 0 || w.steps?.length > 0 || !!news || !!children;

  return (
    <div className={styles.reading} data-reading="">
      {(w.line?.length > 0 || status || gallery.length > 0 || onImgClick) && (
        <div className={styles.id}>
          <Art raw={raw} icon={icon} tint={tint} gallery={gallery} foil={foil} onPick={onImgClick} actions={actions} />
          <div>
            {!hideHeader && <h3 className={styles.name}>{raw.name}</h3>}
            <p className={styles.line}>{(w.line ?? []).map((x, i) => <span key={x.text} style={x.color ? { color: x.color } : undefined}>{i > 0 ? x.join ?? ', ' : ''}{x.about ? <button type="button" onClick={() => onRule(x.about)}>{x.text}</button> : x.text}</span>)}</p>
            {status && <p className={styles.status}>{status}</p>}
          </div>
        </div>
      )}
      <div className={using ? styles.cols : undefined}>
        {using && (
          <div className={styles.col}>
            {w.tiles?.length > 0 && <Tiles tiles={w.tiles} />}
            {news}
            {w.levels && <Picker label={w.levelLabel ?? 'Slot level'} note={w.castName} levels={w.levels} level={w.level} onLevel={pick} />}
            {w.steps?.length > 0 && <HowTo steps={w.steps} cost={w.cost} when={w.when} />}
            {children}
          </div>
        )}
        <div className={styles.col}>
          {w.factsFirst && facts.length > 0 && <Details facts={facts} onRule={onRule} title={null} />}
          <Rule entries={entries} tagOf={w.tagOf} />
          <Details facts={w.factsFirst ? [] : facts} source={raw.source} sections={sections} lore={lore} onRule={onRule} />
        </div>
      </div>
    </div>
  );
}
