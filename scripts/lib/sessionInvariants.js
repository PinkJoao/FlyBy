// =============================================================================
// sessionInvariants: o que tem de valer em todo estado de uma sessão de jogo (U5)
// =============================================================================
// O QUE FAZ
//   Os invariantes da U5 (docs/UI-TEST-PLAN.md), usados pelo fuzz no motor (scripts/fuzz-session.js) e pela
//   conferência da sessão feita na tela (scripts/ui-check-session.js): PV no intervalo, gasto de recurso entre 0
//   e o máximo (menos o que o evento marcou que faltou), nenhum gasto num recurso que a ficha não tem, uma
//   concentração por vez, e o que cada descanso tem de devolver.
//
// FUNÇÕES
//   restOwed(catalog, state, period): os recursos que o descanso tem de deixar cheios.
//   concentrationProblems(state): o que fica preso a uma concentração que não existe.
//   stateProblems(catalog, state, overdraft): as violações de um estado.
//   restProblems(catalog, before, after, kind, overdraft): o que um descanso não devolveu; libera o excesso marcado.
//   markOverdraft(event, overdraft): as chaves que o evento gastou além do que sobrava, com a marca dele.
//   docProblems(doc, base, overdraft): as violações de cada passo de um documento de jogo, do começo ao cursor; o
//     `overdraft` passado sai com o excesso marcado que vale no cursor (o fuzz o refaz depois de um desfazer).
//
// DECISÕES E ARMADILHAS
//   - O gasto além do que sobra é legítimo quando o evento o marca (`payload.short`, o "Use anyway" da tela): a
//     chave fica liberada até um descanso devolvê-la.
//   - Recursos com bloqueio de vários descansos (`lockouts`) e os de `resetTo` ficam fora da conta do descanso: a
//     regra deles é outra (DDL-0253, DDL-0275).
//   - O catálogo de cada estado é o da tela (`screenCatalog`), como o Play.jsx.
// -----------------------------------------------------------------------------

import { screenCatalog } from '../../src/engine/playView.js';
import { hpView, applyEvent } from '../../src/engine/playState.js';

const PERIODS = { sr: ['sr'], lr: ['lr', 'sr', 'day', 'dawn', 'dusk'] };

/** Os recursos que o descanso tem de deixar cheios. */
export function restOwed(catalog, state, period) {
  return (catalog.resources ?? []).filter((r) => {
    if ((state.lockouts?.[r.key] ?? 0) > 0) return false;
    const list = (r.recovery ?? []).map((x) => (x?.type ? x : { ...x, type: 'recoverAll' }));
    if (list.some((x) => x.type === 'resetTo')) return false;
    return list.some((x) => x.type === 'recoverAll' && PERIODS[period].includes(x.period));
  });
}

/** O que fica preso a uma concentração que não existe. */
export function concentrationProblems(state) {
  const out = [];
  if (state.concentration) return out;
  for (const m of state.modifiers ?? []) if (m.concentration) out.push(`efeito "${m.name ?? m.label ?? m.id}" de concentração sem concentração`);
  for (const s of state.summons ?? []) if (s.concentration) out.push(`summon "${s.label}" de concentração sem concentração`);
  return out;
}

/** As violações de um estado. */
export function stateProblems(catalog, state, overdraft) {
  const out = [];
  const hp = hpView(state, catalog.stats?.hpMax ?? 0);
  if (state.damage < 0) out.push(`dano negativo (${state.damage})`);
  if (state.tempHp < 0) out.push(`PV temporário negativo (${state.tempHp})`);
  if (hp.current < 0 || hp.current > hp.max) out.push(`PV ${hp.current} fora de 0..${hp.max}`);
  const keys = new Map((catalog.resources ?? []).map((r) => [r.key, r]));
  for (const [key, spent] of Object.entries(state.spent ?? {})) {
    if (!spent) continue;
    if (spent < 0) out.push(`${key}: gasto negativo (${spent})`);
    const r = keys.get(key);
    if (!r) {
      if (!overdraft.has(key)) out.push(`${key}: gasto ${spent} num recurso que a ficha não tem`);
      continue;
    }
    if (spent > r.max && !overdraft.has(key)) out.push(`${r.name ?? key}: gasto ${spent} de ${r.max} sem o evento marcar que faltou`);
  }
  out.push(...concentrationProblems(state));
  return out;
}

/** As chaves que o evento gastou além do que sobrava, com a marca dele. */
export function markOverdraft(event, overdraft, forced = false) {
  const marked = Array.isArray(event?.payload?.short) ? event.payload.short.length > 0 : !!event?.payload?.short;
  if (!marked && !forced) return;
  for (const op of event.ops ?? []) if (op.op === 'spend' && op.key) overdraft.add(op.key);
}

/** O que um descanso não devolveu; libera o excesso marcado do que ele devolve. */
export function restProblems(catalog, before, after, kind, overdraft) {
  const out = [];
  const period = kind === 'longRest' ? 'lr' : 'sr';
  for (const r of restOwed(catalog, before, period)) {
    if ((after.spent?.[r.key] ?? 0) > 0) out.push(`${r.name ?? r.key} não voltou cheio (${after.spent[r.key]} gasto)`);
    overdraft.delete(r.key);
  }
  if (kind === 'longRest') {
    const hp = hpView(after, catalog.stats?.hpMax ?? 0);
    if (hp.current !== hp.max) out.push(`PV ${hp.current} de ${hp.max} depois do descanso longo`);
    if (after.tempHp) out.push(`PV temporário ${after.tempHp} depois do descanso longo`);
    if (after.concentration) out.push('a concentração ficou depois do descanso longo');
  }
  return out;
}

/** As violações de cada passo de um documento de jogo, do começo ao cursor (e o excesso marcado no fim). */
export function docProblems(doc, base, overdraft = new Set()) {
  const out = [];
  let state = doc.baseline;
  doc.events.slice(0, doc.cursor).forEach((event, i) => {
    const after = applyEvent(state, event);
    markOverdraft(event, overdraft);
    const cat = screenCatalog(base, after);
    for (const m of stateProblems(cat, after, overdraft)) out.push(`#${i + 1} ${event.label || event.kind}: ${m}`);
    if (event.kind === 'longRest' || event.kind === 'shortRest') {
      for (const m of restProblems(cat, state, after, event.kind, overdraft)) out.push(`#${i + 1} ${event.label}: ${m}`);
    }
    state = after;
  });
  return out;
}
