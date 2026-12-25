// =============================================================================
// damageTint: a cor do tipo de dano, no ícone de uma arma ou de uma magia
// =============================================================================
// O QUE FAZ
//   Dá a cor de cada tipo de dano (DDL-0462). O nome do tipo sempre aparece escrito: a cor só ajuda a achar a linha.
//
// FUNÇÕES
//   tintOf(type): a cor de um tipo, pelo nome ou pela letra do 5e.tools; null sem tipo. itemTint(raw), spellTint(raw): a de uma arma e a de uma
//     magia que causa dano.
//
// DECISÕES E ARMADILHAS
//   - Só arma e magia de dano ganham cor; o resto segue no roxo do app. O dano físico é o cinza do aço, para o mágico se destacar.
//   - A cor entra misturada com o texto do tema: a mesma base clareia no escuro e escurece no claro e no papel, e o ícone lê nos três.
// -----------------------------------------------------------------------------

import { DAMAGE_NAME } from '../../engine/playCatalog';

const BASE = {
  acid: '#84b817',
  cold: '#38a9e0',
  fire: '#ee6a1c',
  force: '#d946c8',
  lightning: '#4d7dff',
  necrotic: '#2f9e78',
  poison: '#4ca32f',
  psychic: '#ea4f93',
  radiant: '#dba511',
  thunder: '#7c74dd',
  bludgeoning: '#8a93a0',
  piercing: '#8a93a0',
  slashing: '#8a93a0',
};

export function tintOf(type) {
  const base = BASE[String(DAMAGE_NAME[type] ?? type ?? '').toLowerCase()];
  return base ? `color-mix(in srgb, ${base} 78%, var(--text-h))` : null;
}

export const itemTint = (raw) => (raw?.dmg1 ? tintOf(raw.dmgType) : null);

export const spellTint = (raw) => tintOf(raw?.damageInflict?.[0]);
