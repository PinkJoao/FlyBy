// =============================================================================
// SelectorDetail: o detalhe de uma opção no painel, e o que cabe dentro dele
// =============================================================================
// O QUE FAZ
//   O texto inteiro da opção (DetailView na moldura PreviewShell), com três partes que só aparecem quando quem usa as declara (DDL-0495): o que
//   muda na ficha, a comparação de duas opções lado a lado e, no glossário, o termo tocado lido ali mesmo, com a volta. A escolha de dentro
//   (a linhagem, o truque do talento) usa a mesma moldura.
//
// FUNÇÕES
//   SelectorDetail({ entity, db, raw, sheet, onClose, footer, tools, change, against, extra }): `change(raw)` devolve as linhas do que muda, `against` é a outra
//     opção da comparação, `extra(raw)` o que vem depois do que muda (as variantes de um item juntado).
//     `entity.target(raw)` diz o que ler quando o item é só um índice (o glossário): { entity, raw } ou { rule }; `onRead` avisa cada leitura.
//   SelectorStep({ step, sheet }): a escolha de dentro: `step` é { title, hint, content, missing, onLeave }.
//   ChangeBlock({ lines }): "On your sheet": cada linha é { label, from, to } ou { label, value }.
//   CompareTable({ entity, db, a, b }): os fatos do livro das duas, com o que difere em destaque.
//
// DECISÕES E ARMADILHAS
//   - A comparação usa só o que o livro diz: nada de nota nem de "melhor".
//   - A trilha de leitura é deste componente e nasce de novo a cada opção (o painel lhe dá uma `key`).
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../components/common/Button';
import DetailView from '../components/common/DetailView';
import EntryContent from '../components/common/EntryContent';
import PreviewShell from '../components/common/PreviewShell';
import { ReadContext } from '../components/common/readContext';
import { useBackDepth } from '../hooks/useBack';
import { factsOf } from './rowModel';
import styles from './SelectorDetail.module.css';

/** O que muda na ficha. */
export function ChangeBlock({ lines }) {
  if (!lines?.length) return null;
  return (
    <div className={styles.change} data-change="">
      <h3>On your sheet</h3>
      <dl>
        {lines.map((l) => (
          <div key={l.label}>
            <dt>{l.label}</dt>
            <dd>{l.value ?? (l.from == null || l.from === '' ? <b>{l.to}</b> : <>{l.from} to <b>{l.to}</b></>)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Duas opções lado a lado. */
export function CompareTable({ entity, db, a, b }) {
  const [fa, fb] = [factsOf(entity, a, db), factsOf(entity, b, db)];
  const labels = [...new Set([...fa.keys(), ...fb.keys()])];
  labels.sort((x, y) => (x === 'In short') - (y === 'In short'));
  const nameOf = (raw) => entity.card(raw, db).title;
  return (
    <table className={styles.compare}>
      <thead>
        <tr><td /><th scope="col">{nameOf(a)}</th><th scope="col">{nameOf(b)}</th></tr>
      </thead>
      <tbody>
        {labels.map((label) => {
          const [x, y] = [fa.get(label) ?? 'None', fb.get(label) ?? 'None'];
          return (
            <tr key={label} className={x === y ? undefined : styles.differs}>
              <th scope="row">{label}</th><td>{x}</td><td>{y}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** O detalhe. */
export default function SelectorDetail({ entity, db, raw, sheet = false, onClose, footer, tools, change, against = null, extra, onRead }) {
  const [trail, setTrail] = useState([]);
  useBackDepth(trail.length, () => setTrail((t) => t.slice(0, -1)));
  const nameOf = (r) => entity.card(r, db).title;
  if (against) {
    return (
      <PreviewShell sheet={sheet} title={`${nameOf(against)} or ${nameOf(raw)}`} onClose={onClose} footer={footer} tools={tools}>
        <p className={styles.hint}>What differs is highlighted.</p>
        <CompareTable entity={entity} db={db} a={against} b={raw} />
      </PreviewShell>
    );
  }
  const read = entity.reading
    ? (target) => {
        setTrail((t) => [...t, target]);
        onRead?.(target);
      }
    : null;
  const root = entity.target?.(raw) ?? { entity, raw };
  const now = trail.at(-1) ?? root;
  const past = trail.length ? (trail.at(-2) ?? root) : null;
  const here = now.rule ?? now.raw;
  return (
    <ReadContext.Provider value={read}>
      <PreviewShell
        key={trail.length}
        sheet={sheet}
        kicker={past ? `From ${(past.rule ?? past.raw).name}` : entity.kicker?.(raw)}
        source={here.source}
        title={here.name}
        onBack={past ? () => setTrail((t) => t.slice(0, -1)) : undefined}
        onClose={onClose}
        footer={footer}
        tools={past ? null : tools}
        className={past ? 'motion-next' : undefined}
      >
        {!past && <ChangeBlock lines={change?.(raw)} />}
        {!past && extra?.(raw)}
        {now.rule ? <EntryContent entries={now.rule.entries} /> : <DetailView entity={now.entity} raw={now.raw} db={db} capImage hideHeader />}
      </PreviewShell>
    </ReadContext.Provider>
  );
}

/** A escolha de dentro. */
export function SelectorStep({ step, sheet = false }) {
  return (
    <PreviewShell
      sheet={sheet}
      title={step.title}
      onClose={sheet ? step.onLeave : undefined}
      footer={<Button variant="primary" onClick={step.onLeave} data-step-done="">{step.missing ? 'Later' : 'Done'}</Button>}
    >
      {step.hint && <p className={styles.hint}>{step.hint}</p>}
      <div data-step="">{step.content}</div>
    </PreviewShell>
  );
}
