// =============================================================================
// objects: um objeto da cena que se pode quebrar
// =============================================================================
// O QUE FAZ
//   A CA pelo material e os PV pelo tamanho e pela resistência, das tabelas da regra. O objeto entra na cena como um bloco parado, imune a Poison e a
//   Psychic: os jogadores o escolhem como alvo, e com 0 PV ele está destruído.
//
// FUNÇÕES
//   MATERIALS, SIZES: as duas tabelas. objectBlock({ name, material, size, sturdy }): o bloco. isObject(stats): o bloco é de um objeto.
//
// DECISÕES E ARMADILHAS
//   - Um objeto não rola iniciativa: quem começa o combate o deixa fora da ordem.
//   - Huge e Gargantuan não têm linha na tabela: a regra manda dividir em partes Large, cada uma com os seus PV.
// -----------------------------------------------------------------------------

export const MATERIALS = [
  { id: 'cloth', label: 'Cloth, paper, rope', ac: 11 },
  { id: 'glass', label: 'Crystal, glass, ice', ac: 13 },
  { id: 'wood', label: 'Wood', ac: 15 },
  { id: 'stone', label: 'Stone', ac: 17 },
  { id: 'iron', label: 'Iron, steel', ac: 19 },
  { id: 'mithral', label: 'Mithral', ac: 21 },
  { id: 'adamantine', label: 'Adamantine', ac: 23 },
];

export const SIZES = [
  { id: 'T', label: 'Tiny', like: 'a bottle, a lock', fragile: [2, '1d4'], sturdy: [5, '2d4'] },
  { id: 'S', label: 'Small', like: 'a chest, a lute', fragile: [3, '1d6'], sturdy: [10, '3d6'] },
  { id: 'M', label: 'Medium', like: 'a barrel, a door', fragile: [4, '1d8'], sturdy: [18, '4d8'] },
  { id: 'L', label: 'Large', like: 'a cart, a gate', fragile: [5, '1d10'], sturdy: [27, '5d10'] },
];

/** O bloco de um objeto. */
export function objectBlock({ name, material = 'wood', size = 'M', sturdy = true }) {
  const row = SIZES.find((s) => s.id === size) ?? SIZES[2];
  const [average, formula] = row[sturdy ? 'sturdy' : 'fragile'];
  return {
    name: name.trim() || 'Object',
    source: 'Custom',
    size: [row.id],
    type: 'object',
    ac: [(MATERIALS.find((m) => m.id === material) ?? MATERIALS[2]).ac],
    hp: { average, formula },
    speed: { walk: 0 },
    str: 10, dex: 10, con: 10, int: 1, wis: 1, cha: 1,
    immune: ['poison', 'psychic'],
    cr: '0',
    trait: [{ name: 'Object', entries: ['It is destroyed at 0 Hit Points. It has Immunity to Poison and Psychic damage, and you decide if some damage does more or less to it.'] }],
  };
}

/** O bloco é de um objeto? */
export const isObject = (stats) => stats?.type === 'object';
