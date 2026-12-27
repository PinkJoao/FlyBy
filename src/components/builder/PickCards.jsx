// =============================================================================
// PickCards: a mesma escolha do PickSet, como página do guia
// =============================================================================
// O QUE FAZ
//   No lugar do encaixe vazio, os cartões das opções que mais combinam com a classe (engine/guidePicks.js), com uma frase cada. O resto
//   está em "Show more options", que abre o seletor de sempre, e cada cartão abre o próprio texto pelo botão de informação.
//
// FUNÇÕES
//   idOf(row): o id de uma opção.
//   poolOf(adders, db, taken): as opções de cada tipo, com o filtro inicial do seletor, sem as que a ficha não aceita.
//   pluralOf(label): "Add skill" vira "skills". Com dois tipos na mesma escolha, o botão diz qual ("Show more skills").
//   useSuggestions(props): a lista fixa da página, na ordem da classe, e quantas há de cada tipo.
//   PickCards(props): a página. Recebe o que o PickSet recebe; um `adder` pode trazer `lineFor`, `nameFor`, `artFor` e `suits`, de quem
//     tem frase, nome ou arte próprios (a linhagem) ou só sugere uma parte (as magias do círculo), e `classId`, a classe das magias.
//
// DECISÕES E ARMADILHAS
//   - A lista se decide quando a página abre e não muda debaixo do dedo: escolher não reordena nem encolhe. O que vem do seletor entra no
//     fim, no lugar da última sugestão que ninguém quis: a página segue do mesmo tamanho.
//   - Com a conta fechada, tocar noutra opção troca só quando a escolha é de uma. Nas de várias, a frase embaixo diz o que fazer.
//   - A escolha que a opção abre (o talento com magias) não aparece aqui: é a página seguinte (wizard/questions.js).
//   - O que pede um pré-requisito que falta (`locked`) não é sugerido, e segue no seletor, na prateleira fechada.
//   - Escolher por quem pediu ajuda vai uma a uma, com a função da última renderização (`live`): os picks moram no pai, e duas chamadas
//     seguidas com a mesma função gravariam só a última.
//   - `data-all-options`: os testes de interface abrem o seletor por ele. Só confere a lista inteira quem traz `choiceId`, o id de uma escolha do motor.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { rankPicks, lineOfPick } from '../../engine/guidePicks';
import { skillCode } from '../../engine/classData';
import { applyFilters } from '../../selector/filterModel';
import { lineOf } from '../../selector/rowModel';
import SelectorPanel from '../../selector/SelectorPanel';
import Button from '../common/Button';
import { showDetailPopup } from '../common/detailPopup';
import { useLean, useOffer } from '../wizard/leanPicks';
import { derivedOf } from './derivedOf';
import OptionCards, { CardLinks } from './OptionCards';
import { pickFace } from './pickFace';

const MOST = 6;
const BEAT = 90;
const idOf = (raw) => `${raw.name}|${raw.source ?? ''}`;

/** "Add skill" vira "skills". */
const pluralOf = (label) => `${String(label).replace(/^(Add|Choose)( an?)? /i, '')}s`.replace(/ss$/, 's');

/** As opções de cada tipo. */
function poolOf(adders, db, taken) {
  return adders.flatMap((a) => {
    const all = a.entity.list(db).map((raw) => ({ raw, adder: a.key, ...a.entity.precompute(raw, db) }));
    const kept = a.initialFilterState ? applyFilters(all, { query: '', filterState: a.initialFilterState }) : all;
    return kept.filter((x) => taken.has(idOf(x.raw)) || !a.exclude?.(x.raw, null)).map(({ raw, adder }) => ({ raw, adder, shut: a.locked?.(raw) ?? false }));
  });
}

/** O que a página mostra, decidido ao abrir. */
function useSuggestions({ adders, db, items, count, lean }) {
  const [state] = useState(() => {
    const taken = new Set(items.filter((i) => i.raw).map((i) => idOf(i.raw)));
    const pool = poolOf(adders, db, taken);
    const first = pool.filter((x) => x.adder === adders[0]?.key && !x.shut && (adders[0].suits?.(x.raw) ?? true));
    const kind = adders[0]?.key;
    const ranked = rankPicks(kind, first.map((x) => x.raw), { classId: adders[0]?.classId ?? lean.classId, owned: lean.owned, nameOf: (r) => (kind === 'skill' || kind === 'expertise' ? skillCode(r.name) : r.name) });
    const left = count - items.length;
    const room = ranked.length <= MOST ? ranked.length : Math.max(left > 0 ? Math.min(MOST, left + 2) : 2, 5 - items.length);
    const fresh = ranked.filter((r) => !taken.has(idOf(r))).slice(0, room);
    return {
      ids: ranked.filter((r) => taken.has(idOf(r)) || fresh.includes(r)).map(idOf),
      ranked,
      raws: new Map(pool.map((x) => [idOf(x.raw), x])),
      totals: Object.fromEntries(adders.map((a) => [a.key, pool.filter((x) => x.adder === a.key).length])),
    };
  });
  return state;
}

/** A página de uma escolha. */
export default function PickCards({ choiceId = null, db, character, count, items, adders, onPick, onRemove, change = null }) {
  const lean = useLean();
  const { ids, ranked, raws, totals } = useSuggestions({ adders, db, items, count, lean });
  const [open, setOpen] = useState(null);
  const [full, setFull] = useState(false);
  const derived = derivedOf(character, db);
  const live = useRef(null);
  useEffect(() => {
    live.current = { onPick, items };
  });

  const byId = new Map(items.filter((i) => i.raw).map((i) => [idOf(i.raw), i]));
  const extra = [...byId.keys()].filter((id) => !ids.includes(id));
  const spare = new Set(ids.filter((id) => !byId.has(id)).slice(-extra.length || ids.length));
  const shown = [...ids.filter((id) => !spare.has(id)), ...extra];
  const adderOf = (id) => adders.find((a) => a.key === (byId.get(id)?.adder ?? raws.get(id)?.adder)) ?? adders[0];
  const rawOf = (id) => byId.get(id)?.raw ?? raws.get(id)?.raw;
  const left = count - items.length;
  const nameOf = (raw, a) => a.nameFor?.(raw) ?? raw.name;
  const lineFor = (raw, a) => a.lineFor?.(raw) ?? lineOfPick(a.key === 'skill' || a.key === 'expertise' ? skillCode(raw.name) : raw.name) ?? lineOf(raw, a.entity, db, a.entity.card(raw, db));

  const toggle = async (id) => {
    const mine = byId.get(id);
    setFull(false);
    if (mine) {
      onRemove(mine.key);
      return;
    }
    if (left <= 0 && count > 1) {
      setFull(true);
      return;
    }
    await onPick(rawOf(id), { adder: adderOf(id)?.key, swap: left > 0 ? null : items[0].key });
  };

  const best = ranked.slice(0, count);
  const todo = best.filter((r) => !byId.has(idOf(r)));
  useOffer(best.length ? {
    names: best.map((r) => nameOf(r, adderOf(idOf(r)))),
    why: lineFor(best[0], adderOf(idOf(best[0]))),
    run: todo.length && (left > 0 || count === 1) ? async () => {
      for (const raw of todo.slice(0, Math.max(1, left))) {
        const now = live.current;
        await now.onPick(raw, { adder: adderOf(idOf(raw))?.key, swap: now.items.length < count ? null : now.items[0]?.key });
        await new Promise((r) => setTimeout(r, BEAT));
      }
    } : null,
  } : null);

  const panel = adders.find((a) => a.key === open);
  return (
    <OptionCards
      label={pluralOf(adders[0]?.label ?? 'options')}
      missing={left > 0}
      onToggle={toggle}
      note={count > 1 ? (full ? `That is all ${count}. Tap one of yours to let it go.` : `${items.length} of ${count} chosen`) : null}
      rows={shown.map((id) => {
        const raw = rawOf(id);
        const a = adderOf(id);
        const on = byId.has(id);
        const face = pickFace(a.key, raw, { db, derived });
        return { key: id, name: nameOf(raw, a), line: lineFor(raw, a), icon: a.iconFor?.(raw) ?? face.icon, art: a.artFor?.(raw) ?? null, on, off: !on && left <= 0 && count > 1, about: () => showDetailPopup({ entity: a.entity, raw, db }) };
      })}
    >
      <CardLinks>
        {adders.map((a) => (totals[a.key] > shown.filter((id) => adderOf(id)?.key === a.key).length ? (
          <Button key={a.key} data-all-options="" onClick={() => setOpen(a.key)}>Show more {adders.length > 1 ? pluralOf(a.label) : 'options'}</Button>
        ) : null))}
      </CardLinks>
      {panel && (
        <SelectorPanel
          choiceId={choiceId}
          entity={panel.entity}
          db={db}
          currentId={count === 1 && items[0]?.raw ? panel.entity.idOf(items[0].raw) : null}
          heading={panel.heading}
          initialFilterState={panel.initialFilterState}
          exclude={(raw) => panel.exclude?.(raw, null) ?? false}
          locked={panel.locked}
          change={change ? (raw) => change(raw, { adder: panel.key, swap: left > 0 ? null : items[0]?.key }) : undefined}
          onSelect={async (raw) => {
            if (!(await onPick(raw, { adder: panel.key, swap: left > 0 ? null : items[0]?.key }))) return;
            if (items.length + 1 >= count) setOpen(null);
          }}
          onClose={() => setOpen(null)}
          multi={count > 1 ? { total: count, chosen: items.map((i) => ({ key: i.key, label: i.label })), onRemove } : undefined}
        />
      )}
    </OptionCards>
  );
}
