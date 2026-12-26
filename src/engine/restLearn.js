// =============================================================================
// restLearn: o que o personagem aprende num descanso longo, até o próximo (DDL-0495)
// =============================================================================
// O QUE FAZ
//   As features que dão proficiência (ou Expertise) até o descanso seguinte (o Trance do MPMM, o Astral Trance, o Astral Knowledge, o Severed
//   from Dreams, o Zhentarim Tactics): quais o personagem tem, o efeito que guarda a escolha e a ficha com ela dentro.
//
// FUNÇÕES
//   restProficiencies(catalog): as features, cada uma com quantas perícias, armas ou ferramentas e Expertises.
//   restProficiencyModifier(args): o efeito que guarda a escolha.
//   learnedNow(modifiers, feature): a escolha que vale agora para esta feature, ou null.
//   itemBonusOf(derived, skill): o que os itens somam a esta perícia.
//   withLearned(derived, modifiers): a ficha com tudo o que foi aprendido no descanso.
//
// DECISÕES E ARMADILHAS
//   - As features são lidas do TEXTO, nunca pelo nome (DDL-0275, TC-0223): o Trance do XPHB não dá proficiência; o do MPMM dá duas de arma ou
//     ferramenta.
//   - A escolha entra na FICHA, e não como um bônus solto na rolagem: o ataque com a arma, a perícia, o teste da ferramenta e o que depende de ter
//     proficiência (Reliable Talent) contam sozinhos. Antes a arma era texto livre, e o jogador ligava o bônus à mão a cada rolagem.
//   - Um efeito gravado antes disso não tem `learned` e segue com o bônus dele em `effects`, até o próximo descanso.
//   - A perícia aprendida troca a meia proficiência (Jack of All Trades) pela inteira, não soma as duas: por isso a conta é refeita do atributo.
// -----------------------------------------------------------------------------

import { plainText } from './playFeatures';

const REST_PROFS = [
  { re: /gain two proficiencies that you don't have, each one with a weapon or (?:a )?tool/i, rule: { skills: 0, tools: 2, expertise: 0 } },
  { re: /proficiency in one skill of your choice and (?:with )?one weapon or tool/i, rule: { skills: 1, tools: 1, expertise: 0 } },
  { re: /finish a long rest, you gain proficiency in one skill of your choice/i, rule: { skills: 1, tools: 0, expertise: 0 } },
  { re: /choose a skill in which you have proficiency\. you have expertise in that skill until you finish your next long rest/i, rule: { skills: 0, tools: 0, expertise: 1 } },
];

/** As features que dão proficiência (ou Expertise) até o próximo descanso longo: [{ feature, entries, skills, tools, expertise }]. */
export function restProficiencies(catalog) {
  const out = [];
  for (const f of catalog?.featureList ?? []) {
    const text = plainText(f.entries ?? []);
    const hit = REST_PROFS.find((x) => x.re.test(text));
    if (hit) out.push({ feature: f.name, entries: f.entries, ...hit.rule });
  }
  return out;
}

/** O efeito que guarda a escolha até o próximo descanso longo; `skills` e `expertise` são códigos, `weapons` e `tools`, nomes. */
export function restProficiencyModifier({ feature, skills = [], expertise = [], weapons = [], tools = [], skillLabel = (s) => s }) {
  const things = [...weapons, ...tools];
  return {
    label: `${feature}: ${[...[...skills, ...expertise].map(skillLabel), ...things].join(', ') || 'no choice'}`,
    source: 'feature',
    duration: 'longRest',
    learned: { feature, skills, expertise, weapons, tools },
    notes: [
      ...(skills.length ? [`Proficiency in ${skills.map(skillLabel).join(' and ')}`] : []),
      ...(expertise.length ? [`Expertise in ${expertise.map(skillLabel).join(' and ')}`] : []),
      ...(things.length ? [`Proficiency with ${things.join(' and ')}`] : []),
    ],
    effects: [],
  };
}

/** A escolha que vale agora para esta feature: { id, skills, expertise, weapons, tools }, ou null. */
export function learnedNow(modifiers, feature) {
  const m = (modifiers ?? []).find((x) => x.learned?.feature === feature);
  return m ? { id: m.id, ...m.learned } : null;
}

function itemBonusOf(derived, skill) {
  return (derived.itemCheckBonus?.bonus ?? 0) + (derived.itemCheckBonus?.skills?.[skill] ?? []).reduce((n, x) => n + x.value, 0);
}

/** A ficha com o que foi aprendido no descanso; sem nada aprendido, a mesma ficha. */
export function withLearned(derived, modifiers) {
  const all = (modifiers ?? []).map((m) => m.learned).filter(Boolean);
  if (!derived || !all.length) return derived;
  const skills = { ...derived.skills };
  const raise = (k, level) => {
    const now = skills[k];
    if (!now || now.proficiency >= level) return;
    skills[k] = { ...now, proficiency: level, bonus: (derived.modifiers?.[now.ability] ?? 0) + itemBonusOf(derived, k) + level * (derived.proficiencyBonus ?? 0) };
  };
  for (const l of all) {
    for (const k of l.skills ?? []) raise(k, 1);
    for (const k of l.expertise ?? []) raise(k, 2);
  }
  const add = (list, names) => [...(list ?? []), ...names.filter((n) => !(list ?? []).some((x) => String(x).toLowerCase() === n.toLowerCase()))];
  const of = (key) => all.flatMap((l) => l[key] ?? []);
  return { ...derived, skills, weapons: add(derived.weapons, of('weapons')), tools: add(derived.tools, of('tools')) };
}
