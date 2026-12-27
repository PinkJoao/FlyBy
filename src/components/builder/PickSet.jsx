// =============================================================================
// PickSet: as escolhidas de uma lista, cada uma com contexto, e o que falta
// =============================================================================
// O QUE FAZ
//   As fichinhas das escolhas de qualquer tipo (perícia, ferramenta, idioma, arma, magia, invocação, plano): o emblema, o
//   nome e uma linha que diz o que é aquilo. Tocar abre o detalhe inteiro, com "Change" (troca só aquela) e "Remove"; o X
//   tira direto. O que falta escolher é um encaixe tracejado por tipo ("Add skill, 2 left"), que abre o seletor.
//
// FUNÇÕES
//   PickToken(props): uma fichinha; sem `onRemove`, sem o X (o que a ficha já concede); com `onLock`, o cadeado que diz por quê.
//   PickAdd(props): o encaixe de adicionar.
//   PickInner(props): as escolhas de dentro, que se dobram num resumo quando completas.
//   PickRow(props): a fila, o detalhe e o seletor. Dentro dele, leaveStep(): sai da escolha de dentro, avisando uma vez se ela ficou em aberto.
//   PickSet(props): a fila, ou, no guia, os cartões do PickCards.
//
// DECISÕES E ARMADILHAS
//   - `items`: { key, label, kind, raw, entity, adder, inner }: `inner` são as escolhas que a escolhida abre (o cantrip da Agonizing
//     Blast), dentro do cartão dela, na linha inteira: nunca depois do encaixe vazio.
//     Com `summary` (o texto) e `done`, elas abrem dobradas quando já completas, e nunca se dobram sozinhas debaixo do dedo: ao
//     completar, aparece Done. `locked` é a frase que explica por que a escolhida não se troca (o talento do background).
//     `adders`: { key, label, entity, exclude(raw, swap), heading, locked(raw),
//     initialFilterState }. `change(raw, { adder, swap })` devolve as linhas do que muda na ficha. `onPick(raw, { adder, swap })` devolve se entrou (pode ser uma promessa, por causa do aviso de
//     pré-requisito); `swap` é a chave da que se troca, ou null.
//   - `adder?.key` no `pick` mesmo sem painel aberto: o compilador do React lê as dependências do fechamento na renderização.
//   - A escolhida que abre outra escolha a mostra no próprio painel, no lugar do detalhe: o painel só fecha depois dela. `step.entered`
//     nasce nulo e se decide na renderização, porque só com a ficha já mudada se sabe se há `inner` e se ele já veio completo.
//   - Trocar abre o mesmo seletor, sem o modo múltiplo: escolheu, fecha. Fechar sem escolher deixa tudo como estava.
//   - O seletor múltiplo só fecha quando a contagem se completa (a regra de antes, no ChoiceList).
//   - Invocação, metamagia e afins ocupam a linha: o texto deles é o que importa, e em meia coluna não cabia.
//   - `data-missing="open"` no encaixe: o botão principal do guia leva até ele (wizard/guideMissing.js).
//   - O encaixe é um botão com o ícone como filho direto e o texto "Add ...": os testes de interface o reconhecem assim.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import SelectorPanel from '../../selector/SelectorPanel';
import Button from '../common/Button';
import { alert, confirm } from '../common/dialog';
import { showDetailPopup } from '../common/detailPopup';
import Icon from '../common/Icon';
import { pickFace } from './pickFace';
import { derivedOf } from './derivedOf';
import { useLean } from '../wizard/leanPicks';
import PickCards from './PickCards';
import styles from './PickSet.module.css';

const WIDE = new Set(['optionalfeature', 'feat']);

/** Uma escolha feita: o emblema, o nome e a linha de contexto. */
export function PickToken({ label, face, onOpen, onRemove, onLock = null, title }) {
  const body = (
    <>
      <span className={styles.mark} aria-hidden="true"><Icon name={face.icon} /></span>
      <span className={styles.text}>
        <span className={styles.name}>{label}</span>
        {face.sub && <span className={styles.sub} data-entries>{face.sub}</span>}
      </span>
    </>
  );
  return (
    <span className={onRemove || onLock ? `${styles.token} ${styles.removable}` : styles.token} title={title} data-pick={label}>
      {onOpen ? (
        <button type="button" className={styles.open} onClick={onOpen} data-press>{body}</button>
      ) : (
        <span className={styles.open}>{body}</span>
      )}
      {onRemove && (
        <button type="button" className={styles.remove} onClick={onRemove} aria-label={`Remove ${label}`}>
          <Icon name="close" />
        </button>
      )}
      {onLock && (
        <button type="button" className={`${styles.remove} ${styles.lock}`} onClick={onLock} aria-label={`Why ${label} is fixed`}>
          <Icon name="lock" />
        </button>
      )}
    </span>
  );
}

/** O encaixe vazio: o que ainda falta escolher. */
export function PickAdd({ label, left, onClick }) {
  return (
    <button type="button" className={styles.add} onClick={onClick} data-missing="open">
      <Icon name="plus" />
      <span className={styles.text}>
        <span className={styles.name}>{label}</span>
        {left > 0 && <span className={styles.sub}>{left} left</span>}
      </span>
    </button>
  );
}

/** As escolhas de dentro de uma escolhida: completas, viram um resumo com Edit. */
function PickInner({ done, summary, children }) {
  const [open, setOpen] = useState(!done);
  if (summary == null) return <div className={styles.inner}>{children}</div>;
  if (done && !open) {
    return (
      <div className={`${styles.inner} ${styles.folded}`}>
        <span data-entries>{summary}</span>
        <Button size="sm" onClick={() => setOpen(true)}>Edit</Button>
      </div>
    );
  }
  return (
    <div className={styles.inner}>
      {children}
      {done && <div className={styles.innerFoot}><Button size="sm" onClick={() => setOpen(false)}>Done</Button></div>}
    </div>
  );
}

/** A fila das escolhidas, com o detalhe, a troca e o seletor. */
function PickRow({ choiceId, db, character, count, items, adders, onPick, onRemove, change = null }) {
  const [open, setOpen] = useState(null);
  const [step, setStep] = useState(null);
  const derived = derivedOf(character, db);
  const adder = open ? adders.find((a) => a.key === open.adder) ?? adders[0] : null;
  const swapped = open?.swap != null ? items.find((i) => i.key === open.swap) : null;
  const inside = step ? items[step.at] : null;
  if (step && step.entered == null) {
    const entered = !!inside?.inner && !inside.done;
    setStep(entered ? { ...step, entered } : null);
    if (!entered && step.closes) setOpen(null);
  }
  const close = () => {
    setStep(null);
    setOpen(null);
  };
  const leaveStep = async () => {
    if (!inside?.done && !(await confirm({ title: 'Leave it for later?', message: `${inside?.label} still has a choice to make. It waits for you on the sheet.`, confirmLabel: 'Leave it' }))) return;
    if (step.closes) close();
    else setStep(null);
  };

  const look = async (item) => {
    if (!item.raw) return;
    const action = await showDetailPopup({
      entity: item.entity,
      raw: item.raw,
      db,
      actions: item.locked ? [] : [{ label: 'Remove', value: 'remove' }, { label: 'Change', value: 'change', tone: 'primary' }],
    });
    if (action === 'remove') onRemove(item.key);
    else if (action === 'change') setOpen({ adder: item.adder ?? adders[0]?.key, swap: item.key });
  };

  const pick = async (raw) => {
    const swap = open?.swap ?? null;
    const taken = await onPick(raw, { adder: adder?.key, swap });
    if (!taken) return;
    const at = swap != null ? items.findIndex((i) => i.key === swap) : items.length;
    setStep({ at, closes: swap != null || items.length + 1 >= count, entered: null });
  };

  return (
    <div className={[...items.map((i) => i.kind), ...adders.map((a) => a.key)].some((k) => WIDE.has(k)) ? `${styles.set} ${styles.wide}` : styles.set}>
      {items.map((item) => {
        const token = (
          <PickToken
            key={item.key}
            label={item.label}
            face={pickFace(item.kind, item.raw, { db, derived })}
            onOpen={item.raw ? () => look(item) : undefined}
            onRemove={item.locked ? undefined : () => onRemove(item.key)}
            onLock={item.locked ? () => alert({ title: 'Fixed', message: item.locked }) : null}
          />
        );
        if (!item.inner) return token;
        return (
          <div key={item.key} className={styles.group} role="group" aria-label={item.label}>
            {token}
            <PickInner key={`${item.key}-${item.label}`} done={item.done} summary={item.summary}>{item.inner}</PickInner>
          </div>
        );
      })}
      {items.length < count && adders.map((a) => (
        <PickAdd key={a.key} label={a.label} left={count - items.length} onClick={() => setOpen({ adder: a.key, swap: null })} />
      ))}
      {adder && (
        <SelectorPanel
          choiceId={choiceId}
          entity={adder.entity}
          db={db}
          currentId={null}
          heading={swapped ? `Change ${swapped.label}` : adder.heading}
          initialFilterState={adder.initialFilterState}
          exclude={(raw) => adder?.exclude?.(raw, swapped?.key ?? null) ?? false}
          locked={adder.locked}
          change={change ? (raw) => change(raw, { adder: adder?.key, swap: open?.swap ?? null }) : undefined}
          step={step?.entered && inside?.inner ? { title: inside.label, hint: 'This one asks for a choice of its own.', content: inside.inner, missing: !inside.done, onLeave: leaveStep } : null}
          onSelect={pick}
          onClose={close}
          multi={swapped ? undefined : { total: count, chosen: items.map((i) => ({ key: i.key, label: i.label })), onRemove }}
        />
      )}
    </div>
  );
}

/** As escolhidas: uma fila na ficha, a página inteira no guia. */
export default function PickSet(props) {
  return useLean() ? <PickCards {...props} /> : <PickRow {...props} />;
}
