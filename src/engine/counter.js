// =============================================================================
// counter: a magia que uma reação interrompe (Counterspell)
// =============================================================================
// O QUE FAZ
//   Desfaz na ficha o que uma magia interrompida tinha feito: o espaço volta, a concentração e os efeitos dela acabam, e a ação segue gasta.
//
// FUNÇÕES
//   counteredEvent({ doc, state, ask }): { event, gone }: o evento que desfaz a magia de `ask.counter` (o id do lançamento), e os eventos dela que o
//     mestre deve esquecer; null se ela já não está no histórico.
//   castingOf(event): o que se conta à mesa de um lançamento ({ id, name, level }), ou null.
//   stoppedCast(event, use, by): o lançamento de um monstro que não chegou a sair: a ação foi, o uso e a concentração nova não.
//   Por dentro: undoOp(op): a operação contrária, ou null.
//
// DECISÕES E ARMADILHAS
//   - É um evento novo, com o `sid` do pedido, e não uma mudança no antigo: o histórico conta o que houve, e desfazê-lo traz a magia de volta.
//   - A concentração anterior, que a magia nova encerrou, não volta: ela acaba quando se começa a lançar.
//   - Um truque não chama o aviso: pararia a mesa a cada golpe. Quem quer interromper um usa o botão Reaction.
// -----------------------------------------------------------------------------

import { endConcentrationOps } from './playEffects';
import { makeEvent } from './playState';

const undoOp = (op) => {
  if (op.op === 'spend' && op.key) return { op: 'restore', key: op.key, amount: op.amount ?? 1 };
  if (op.op === 'hp') return { op: 'hp', damage: -(op.damage ?? 0), temp: -(op.temp ?? 0), ...(op.max ? { max: -op.max } : {}) };
  if ((op.op === 'modifier' || op.op === 'summon') && op.add) return { op: op.op, remove: op.add.id };
  return null;
};

export function castingOf(event) {
  const { level, counter } = event?.payload ?? {};
  return event?.kind === 'cast' && level > 0 && !counter ? { id: event.id, name: event.label, level } : null;
}

export function stoppedCast(event, use, by) {
  const { economy, member } = event.payload;
  return {
    ...event,
    kind: 'note',
    label: `${event.label}, and it fails`,
    ops: event.ops.filter((o) => !(o.op === 'spend' && o.key === use?.key)).map((o) => (o.op === 'concentration' ? { ...o, value: null } : o)),
    payload: { member, ...(economy ? { economy } : {}), lines: [`Stopped by ${by}`, use?.key && 'Its use comes back; the action does not'].filter(Boolean) },
  };
}

export function counteredEvent({ doc, state, ask, now = new Date() }) {
  const live = doc.events.slice(0, doc.cursor);
  const at = live.findIndex((e) => e.id === ask.counter);
  if (at === -1) return null;
  const { spellKey } = live[at].payload;
  const gone = live.slice(at).filter((e, i) => !i || (spellKey && [e.payload?.spellKey, e.payload?.attackKey].includes(spellKey)));
  const ops = gone.flatMap((e) => e.ops ?? []).map(undoOp).filter(Boolean);
  const held = state.concentration && state.concentration.spellKey === spellKey ? endConcentrationOps(state) : [];
  const slot = ops.some((o) => o.op === 'restore');
  const event = makeEvent('note', {
    label: `${live[at].label} fails`,
    ops: [...ops, ...held],
    payload: { lines: [`Stopped by ${ask.from || 'the DM'}`, slot && 'What it cost comes back; the action does not'].filter(Boolean), from: ask.from || 'the DM', sid: ask.id },
  }, now);
  return { event, gone };
}
