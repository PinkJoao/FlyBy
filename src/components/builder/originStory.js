// =============================================================================
// originStory: o que a origem ainda pede e as perguntas que ela inspira
// =============================================================================
// O QUE FAZ
//   Lê a ficha e devolve, em palavras, o que falta escolher na origem e as perguntas da história (engine/storyQuestions), para a aba
//   Background e o guia (DDL-0491).
//
// FUNÇÕES
//   originLeft(character, db): o que falta: ["1 tool", "the choices of Magic Initiate"].
//   questionsFor(character, db): as perguntas das escolhas desta ficha.
//
// DECISÕES E ARMADILHAS
//   - Só as escolhas da ORIGEM contam nas perguntas de perícia, ferramenta e idioma: as da classe e da espécie têm outra história.
// -----------------------------------------------------------------------------

import { boostsEmpty } from '../../engine/abilityMethods';
import { backgroundFixedTool, backgroundOf, backgroundSkills, originChoicesFor } from '../../engine/backgrounds';
import { resolveRaceObj } from '../../engine/resolve';
import { classDisplayName } from '../../engine/spells';
import { storyQuestions } from '../../engine/storyQuestions';
import { totalLevel } from '../../schema/character';
import { choicesComplete } from '../wizard/createGuideContext';
import { originFeatChoices } from './originSetup';

/** O que ainda falta escolher na origem. */
export function originLeft(character, db) {
  const origin = character.origin ?? {};
  const boosts = origin.abilityBoosts ?? [];
  const left = [];
  if (boostsEmpty(boosts) || boosts.some((b) => !b.ability)) left.push('ability boosts');
  if (!origin.originFeat) left.push('an origin feat');
  else if (!choicesComplete(originFeatChoices(character, db), origin.originFeat.choices, db, totalLevel(character))) left.push(`the choices of ${origin.originFeat.id}`);
  for (const c of originChoicesFor(origin, db)) {
    const n = c.count - (origin.choices?.[c.id]?.picks?.length ?? 0);
    if (n > 0) left.push(n === 1 ? `1 ${c.kind}` : `${n} ${c.kind}s`);
  }
  return left;
}

/** As perguntas das escolhas desta ficha. */
export function questionsFor(character, db) {
  const origin = character.origin ?? {};
  const bg = backgroundOf(character, db);
  const picks = (id) => origin.choices?.[id]?.picks ?? [];
  const tool = bg ? backgroundFixedTool(db, bg) : null;
  const sp = character.species;
  return storyQuestions({
    background: bg?.name ?? null,
    species: sp ? resolveRaceObj(db, sp.id, sp.source)?.name ?? null : null,
    classes: (character.classes ?? []).filter((c) => c.classId).map((c) => classDisplayName(c.classId)),
    skills: [...(bg ? backgroundSkills(bg) : []), ...picks('skill')],
    feat: origin.originFeat?.id ?? null,
    tools: [...(tool ? [tool] : []), ...picks('tool')],
    languages: picks('language'),
  });
}
