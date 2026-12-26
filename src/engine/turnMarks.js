// =============================================================================
// turnMarks: o que a ficha do monstro mostra que já aconteceu na vez dele
// =============================================================================
// O QUE FAZ
//   Lê o log da cena e diz, desde o começo da vez de um membro: quantos golpes do Multiattack ele já deu, para as garras da linha, e o que
//   saiu nos dados de recarga, para o dado ao lado de cada ação (DDL-0484).
//
// FUNÇÕES
//   turnMarks(doc, member, groupId): { strikes, recharges }: `recharges` é { [chave do gasto]: { total, back, id } }.
//   strikeTotal(plan, strikes): quantas garras a linha tem: os golpes da primeira forma do Multiattack, ou a forma maior quando já passou dela.
//
// DECISÕES E ARMADILHAS
//   - Vale o log até o cursor: um Undo apaga a garra do golpe desfeito.
//   - Um ataque lendário ou de reação é de fora da vez, e não risca nada.
//   - A vez de outro que começa não apaga as garras: elas ficam até a próxima vez deste.
// -----------------------------------------------------------------------------

/** O que aconteceu desde o começo da vez deste membro. */
export function turnMarks(doc, member, groupId = null) {
  const events = doc?.events ?? [];
  const out = { strikes: 0, recharges: {} };
  for (let i = (doc?.cursor ?? 0) - 1; i >= 0; i -= 1) {
    const e = events[i];
    const p = e.payload ?? {};
    for (const r of p.recharges ?? []) {
      if (r.member === member && !out.recharges[r.key]) out.recharges[r.key] = { total: r.total, back: r.back, id: e.id };
    }
    const own = p.member === member && e.kind === 'attack' && !['legendary', 'reaction'].includes(p.economy);
    if (own && !(e.ops ?? []).some((o) => o.key === 'reaction')) out.strikes += 1;
    const turn = (e.ops ?? []).find((o) => o.op === 'combat');
    if (turn && !p.back && (turn.on != null || String(turn.member ?? turn.turn) === member || (turn.member == null && turn.turn === groupId))) break;
  }
  return out;
}

/** Quantas garras a linha do Multiattack tem. */
export function strikeTotal(plan, strikes = 0) {
  const sums = (plan?.options ?? []).map((o) => o.steps.reduce((n, s) => n + s.count, 0));
  if (!sums.length) return 0;
  return strikes > sums[0] ? Math.max(...sums) : sums[0];
}
