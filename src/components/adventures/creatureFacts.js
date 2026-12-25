// =============================================================================
// creatureFacts: o que a ficha da criatura diz em texto (perícias, defesas, sentidos, idiomas)
// =============================================================================
// O QUE FAZ
//   Lê o bloco pronto (creatureStats) e devolve as perícias que rolam e o resto em pares, para a FactLine (DDL-0469).
//
// FUNÇÕES
//   numberOf(val), plain(s): o número de "+5"; o texto sem as marcas do 5etools.
//   skillsOf(stats): as perícias, `{ code, label, bonus }`.
//   factsOf(stats): os pares [rótulo, texto, chave do patch]; vazio quando o bloco não diz nada.
// -----------------------------------------------------------------------------

import { SKILL_LABEL } from '../builder/labels';
import { SKILL_NAME_TO_CODE } from '../../engine/classData';
import { traitList } from '../../selector/entities/creature';

export const SPEEDS = ['walk', 'fly', 'swim', 'climb', 'burrow'];

/** Um número do bloco ("+5") como número. */
export const numberOf = (val) => Number(String(val).replace(/[^-\d]/g, '')) || 0;
/** Sem as marcas do 5etools num texto solto. */
const plain = (s) => String(s ?? '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1');

/** As perícias do bloco, com o bônus. */
export function skillsOf(stats) {
  return Object.entries(stats.skills ?? {}).flatMap(([name, val]) => {
    const code = SKILL_NAME_TO_CODE[name.toLowerCase()];
    return code ? [{ code, label: SKILL_LABEL[code], bonus: numberOf(val) }] : [];
  });
}

/** O resto do bloco em pares [rótulo, texto, chave do patch]. */
export function factsOf(stats) {
  const d = stats.defenses;
  const others = SPEEDS.slice(1).filter((k) => stats.speed[k]).map((k) => `${k} ${stats.speed[k]?.number ?? stats.speed[k]} ft`);
  return [
    ['Moves', others.join(', '), 'speed'],
    ['Resists', plain(traitList(d.resist, 'resist')), 'resist'],
    ['Immune to', [traitList(d.immune, 'immune'), traitList(d.conditionImmune, 'conditionImmune')].map(plain).filter(Boolean).join('; '), 'immune'],
    ['Vulnerable to', plain(traitList(d.vulnerable, 'vulnerable')), 'vulnerable'],
    ['Senses', [...stats.senses.map(plain), ...(stats.passive != null ? [`Passive Perception ${stats.passive}`] : [])].join(', '), 'senses'],
    ['Speaks', stats.languages.map(plain).join(', '), 'languages'],
  ];
}
