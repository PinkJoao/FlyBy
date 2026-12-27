// =============================================================================
// guideFaces: o desenho e o nome do que se escolheu em cada parada do guia
// =============================================================================
// O QUE FAZ
//   A estrada mostra o emblema da classe, o do traço da espécie, o do talento do background; a Revisão diz o nome de cada um.
//
// FUNÇÕES
//   plural(n, word), listOf(parts): o texto.
//   guideFaces(character, derived, db): { [parada]: { icon, label } }.
//
// DECISÕES E ARMADILHAS
//   - O emblema sai do texto por regra (featureIcon), nunca de uma lista de nomes.
// -----------------------------------------------------------------------------

import { ABILITIES } from '../../schema/character';
import { backgroundOf } from '../../engine/backgrounds';
import { trialTrait } from '../../engine/guideTrial';
import { resolveRaceObj } from '../../engine/resolve';
import { lineageLabel } from '../../engine/speciesData';
import { classIcon } from '../../selector/entities/class';
import { featureIcon } from '../../selector/featureIcon';
import { ABILITY_FULL, ALIGNMENT_LABEL } from '../builder/labels';

const TOLD = [['personality', 'a habit'], ['ideals', 'an ideal'], ['bonds', 'a bond'], ['flaws', 'a flaw'], ['backstory', 'a story']];
const plural = (n, word) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : null);
const listOf = (parts) => parts.filter(Boolean).join(', ');

/** O que se escolheu em cada parada. */
export function guideFaces(character, derived, db) {
  const cls = character.classes?.[0];
  const sp = character.species;
  const race = sp?.id ? resolveRaceObj(db, sp.id, sp.source, sp.lineage) : null;
  const feat = character.origin?.originFeat;
  const bg = backgroundOf(character, db);
  const trait = race ? trialTrait(race, derived) : null;
  const best = cls?.classId ? ABILITIES.reduce((a, b) => ((derived.scores?.[b] ?? 0) > (derived.scores?.[a] ?? 0) ? b : a), ABILITIES[0]) : null;
  const origins = (derived.spellcasting?.origins ?? []).filter((o) => o.kind === 'class');
  const count = (key) => origins.reduce((n, o) => n + (o[key]?.length ?? 0), 0);
  const raised = (character.origin?.abilityBoosts ?? []).filter((b) => b.ability);
  const name = character.meta?.name;
  const me = character.identity ?? {};
  const told = [...TOLD.filter(([k]) => me[k]).map(([, word]) => word), ALIGNMENT_LABEL[me.alignment]].filter(Boolean);
  const faces = {
    class: cls?.classId && { icon: classIcon(cls.classId), label: cls.classId.replace(/^./, (c) => c.toUpperCase()) },
    subclass: cls?.subclassId && { label: cls.subclassId },
    species: race && { icon: trait ? featureIcon(trait.name, '') : undefined, label: listOf([resolveRaceObj(db, sp.id, sp.source)?.name, sp.lineage && lineageLabel(sp.lineage)]) },
    background: feat && { icon: featureIcon(feat.id, ''), label: listOf([bg?.name ?? 'Your own', feat.id]) },
    boosts: raised.length > 0 && { label: listOf(raised.map((b) => `+${b.amount} ${ABILITY_FULL[b.ability]}`)) },
    abilities: best && { label: `${ABILITY_FULL[best]} ${derived.scores[best]}` },
    equipment: character.meta?.startingKit && { label: listOf([plural(character.inventory?.length, 'item'), `${character.currency?.gp ?? 0} GP`]) },
    spells: count('cantrips') + count('prepared') > 0 && { label: listOf([plural(count('cantrips'), 'cantrip'), plural(count('prepared'), 'spell')]) },
    personality: told.length > 0 && { label: listOf(told).replace(/^./, (c) => c.toUpperCase()) },
    identity: name && name !== 'New Character' && { label: name },
  };
  return Object.fromEntries(Object.entries(faces).filter(([, v]) => v));
}
