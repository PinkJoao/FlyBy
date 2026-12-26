// =============================================================================
// PickSet: as escolhidas de uma lista, cada uma com contexto, e o que falta (DDL-0486)
// =============================================================================
// O QUE FAZ
//   As fichinhas das escolhas de qualquer tipo (perícia, ferramenta, idioma, arma, magia, invocação, plano): o emblema, o
//   nome e uma linha que diz o que é aquilo. Tocar abre o detalhe inteiro, com "Change" (troca só aquela) e "Remove"; o X
//   tira direto. O que falta escolher é um encaixe tracejado por tipo ("Add skill, 2 left"), que abre o seletor.
//
// FUNÇÕES
//   PickToken(props): uma fichinha; sem `onRemove`, sem o X (o que a ficha já concede).
//   PickAdd(props): o encaixe de adicionar.
//   PickSet(props): a fila, o detalhe e o seletor.
//
// DECISÕES E ARMADILHAS
//   - `items`: { key, label, kind, raw, entity, adder, inner }: `inner` são as escolhas que a escolhida abre (o cantrip da Agonizing
//     Blast), dentro do cartão dela, na linha inteira: nunca depois do encaixe vazio (DDL-0488).
//     `adders`: { key, label, entity, exclude(raw, swap), heading,
//     initialFilterState }. `onPick(raw, { adder, swap })` devolve se entrou (pode ser uma promessa, por causa do aviso de
//     pré-requisito); `swap` é a chave da que se troca, ou null.
//   - `adder?.key` no `pick` mesmo sem painel aberto: o compilador do React lê as dependências do fechamento na renderização.
//   - Trocar abre o mesmo seletor, sem o modo múltiplo: escolheu, fecha. Fechar sem escolher deixa tudo como estava.
//   - O seletor múltiplo só fecha quando a contagem se completa (a regra de antes, no ChoiceList).
//   - Invocação, metamagia e afins ocupam a linha: o texto deles é o que importa, e em meia coluna não cabia.
//   - O encaixe é um botão com o ícone como filho direto e o texto "Add ...": o guideDriver da U3 o reconhece assim.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import SelectorPanel from '../../selector/SelectorPanel';
import { showDetailPopup } from '../common/detailPopup';
import Icon from '../common/Icon';
import { pickFace } from './pickFace';
import { derivedOf } from './derivedOf';
import styles from './PickSet.module.css';

/** Uma escolha feita: o emblema, o nome e a linha de contexto. */
export function PickToken({ label, face, onOpen, onRemove, title }) {
  const body = (
    <>
      <span className={styles.mark} aria-hidden="true">{face.mark ?? <Icon name={face.icon} />}</span>
      <span className={styles.text}>
        <span className={styles.name}>{label}</span>
        {face.sub && <span className={styles.sub} data-entries>{face.sub}</span>}
      </span>
    </>
  );
  return (
    <span className={onRemove ? `${styles.token} ${styles.removable}` : styles.token} title={title} data-pick={label}>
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
    </span>
  );
}

/** O encaixe vazio: o que ainda falta escolher. */
export function PickAdd({ label, left, onClick }) {
  return (
    <button type="button" className={styles.add} onClick={onClick}>
      <Icon name="plus" />
      <span className={styles.text}>
        <span className={styles.name}>{label}</span>
        {left > 0 && <span className={styles.sub}>{left} left</span>}
      </span>
    </button>
  );
}

/** A fila das escolhidas, com o detalhe, a troca e o seletor. */
export default function PickSet({ choiceId, db, character, count, items, adders, onPick, onRemove }) {
  const [open, setOpen] = useState(null);
  const derived = derivedOf(character, db);
  const adder = open ? adders.find((a) => a.key === open.adder) ?? adders[0] : null;
  const swapped = open?.swap != null ? items.find((i) => i.key === open.swap) : null;

  const look = async (item) => {
    if (!item.raw) return;
    const action = await showDetailPopup({
      entity: item.entity,
      raw: item.raw,
      db,
      actions: [{ label: 'Remove', value: 'remove' }, { label: 'Change', value: 'change', tone: 'primary' }],
    });
    if (action === 'remove') onRemove(item.key);
    else if (action === 'change') setOpen({ adder: item.adder ?? adders[0]?.key, swap: item.key });
  };

  const pick = async (raw) => {
    const swap = open?.swap ?? null;
    const taken = await onPick(raw, { adder: adder?.key, swap });
    if (swap != null ? taken : items.length + (taken ? 1 : 0) >= count) setOpen(null);
  };

  return (
    <div className={items.some((i) => i.kind === 'optionalfeature') || adders.some((a) => a.key === 'optionalfeature') ? `${styles.set} ${styles.wide}` : styles.set}>
      {items.map((item) => {
        const token = (
          <PickToken
            key={item.key}
            label={item.label}
            face={pickFace(item.kind, item.raw, { db, derived })}
            onOpen={item.raw ? () => look(item) : undefined}
            onRemove={() => onRemove(item.key)}
          />
        );
        if (!item.inner) return token;
        return (
          <div key={item.key} className={styles.group} role="group" aria-label={item.label}>
            {token}
            <div className={styles.inner}>{item.inner}</div>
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
          onSelect={pick}
          onClose={() => setOpen(null)}
          multi={swapped ? undefined : { total: count, chosen: items.map((i) => ({ key: i.key, label: i.label })), onRemove }}
        />
      )}
    </div>
  );
}
