// =============================================================================
// tableLook: o rosto de cada um da mesa, pelo nome
// =============================================================================
// O QUE FAZ
//   Acha o retrato de quem fez algo, para o cartão do jogador (PlayerCalls) e as linhas do chat, dos dois lados.
//
// FUNÇÕES
//   guestLook(guest, me): `look(id)`, com a chave da linha, o nome ou 'You', dá { name, side, art } ou null; `me`, quem joga.
//   partyLook(party): o mesmo, do lado do mestre, pelo grupo da campanha.
// -----------------------------------------------------------------------------

export function guestLook(guest, me) {
  const rows = guest?.table?.rows ?? [];
  return (id) => {
    if (id === 'You') return me;
    const row = rows.find((r) => r.key === id) ?? rows.find((r) => r.name === id);
    const mate = row ? null : (guest?.table?.mates ?? []).find((m) => m.key === id || m.name === id);
    if (mate) return { name: mate.name, side: 'ally', art: { src: guest.faces?.[mate.key] ?? null, icon: 'portrait' } };
    if (!row) return null;
    return row.key === guest.table.you ? me : { name: row.name, side: row.side === 'other' ? null : row.side, art: { src: guest.faces?.[row.face] ?? null, icon: row.icon ?? (row.side === 'foe' ? 'creatureMonstrosity' : 'portrait') } };
  };
}

export const partyLook = (party) => (name) => {
  const p = party.find((x) => x.name === name);
  return p ? { name, side: 'ally', art: { src: p.img, icon: 'portrait' } } : null;
};
