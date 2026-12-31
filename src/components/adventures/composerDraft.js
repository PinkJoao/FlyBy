// =============================================================================
// composerDraft: o rascunho do turno de um jogador (a janela por etapas)
// =============================================================================
// O QUE FAZ
//   O estado do PlayerActionPanel num objeto só, e o que se faz com ele fora do componente: o rascunho vazio, a fonte
//   escolhida aplicada (o preparo do targetEffectsOf: o jeito, a salvaguarda, os danos com o dado, os efeitos), a troca
//   de círculo e o `log` que as ações gravam. A janela devolve o rascunho para escolher no seletor da página e volta com
//   ele (o seletor não abre dentro de um diálogo).
//
// FUNÇÕES
//   emptyDraft(dc, reaction): o rascunho vazio, com a CD lembrada e a reação ligada fora da vez do jogador.
//   withSource(draft, entry, prep): a fonte aplicada (o nome, o jeito, a salvaguarda, os danos, os efeitos, as
//     sugestões, a concentração); os alvos ficam.
//   withLevel(draft, prep, level): o círculo trocado (só os dados das linhas mudam; os totais digitados ficam).
//   logOf(draft, targets, actions): o que as ações gravam (o jeito, os alvos com a cobertura, as linhas, a salvaguarda,
//     os resultados, os efeitos, a fonte).
//   hitOf(draft, target): Hit, Miss ou Crit de um alvo (o marcado, ou pelo total do jogador contra a CA com a cobertura).
//   actionDraft(economy, dc): o rascunho da janela por etapas: o gasto do turno, o tipo (`kind`), a etapa e o
//     caminho percorrido (`trail`). goTo(draft, step), goBack(draft): andar e voltar. stepsOf(draft): as etapas do jeito
//     (FLOW). ECONOMY_NAME: o nome de cada gasto. nextOf(draft): a etapa seguinte, ou null na última. withPicked(draft, entry, prep): a fonte do seletor aplicada.
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte (o react-refresh: um arquivo de componentes não exporta funções).
//   - Trocar a fonte apaga as salvaguardas roladas (`outcomes`): a prévia é sempre o que vai ser gravado.
//   - Uma fonte sem dano (Hold Person) deixa a lista de dano vazia: só o "+ Damage" aparece.
//   - A concentração vem ligada quando a fonte pede; o mestre desliga (o jogador pode não estar concentrado de verdade).
//   - FLOW: o que o JOGADOR rola (ataque, dano sem salvaguarda, efeito) começa pelo alvo, com a CA e o PV à vista,
//     e presume acerto (errou? o mestre fecha a janela); a salvaguarda começa pelo que acontece (círculo, danos extras,
//     efeitos) e escolhe os alvos por último, com a salvaguarda rolada pelo app.
// -----------------------------------------------------------------------------

/** O nome de cada gasto do turno (os botões do cartão e o título da janela). */
export const ECONOMY_NAME = { action: 'Action', bonus: 'Bonus action', free: 'Free action', reaction: 'Reaction' };

/** As etapas de cada jeito, depois do tipo e da fonte. */
export const FLOW = { attack: ['targets', 'details'], damage: ['targets', 'details'], effect: ['targets', 'details'], heal: ['targets', 'details'], save: ['details', 'saves'] };

/** O rascunho da janela por etapas. */
export function actionDraft(economy, dc = 15) {
  return { ...emptyDraft(dc, economy === 'reaction'), economy, kind: null, step: 'kind', trail: [] };
}

/** Anda para uma etapa, lembrando de onde veio. */
export function goTo(draft, step) {
  return { ...draft, step, trail: [...draft.trail, draft.step] };
}

/** Volta uma etapa. */
export function goBack(draft) {
  if (!draft.trail.length) return draft;
  return { ...draft, step: draft.trail[draft.trail.length - 1], trail: draft.trail.slice(0, -1) };
}

/** As etapas do jeito do rascunho. */
export function stepsOf(draft) {
  return FLOW[draft.mode] ?? FLOW.effect;
}

/** A etapa seguinte do jeito, ou null na última. */
export function nextOf(draft) {
  const steps = stepsOf(draft);
  const at = steps.indexOf(draft.step);
  return at >= 0 && at < steps.length - 1 ? steps[at + 1] : null;
}

/**
 * A fonte escolhida no seletor da janela por etapas: com preparo, aplicada e na primeira etapa do jeito; sem (Custom, uma
 * feature do glossário), a etapa "how" com o nome dela.
 */
export function withPicked(draft, entry, prep) {
  if (!prep) return goTo({ ...draft, source: null, level: null, what: entry.kind === 'other' ? draft.what : entry.name }, 'how');
  const next = withSource(draft, entry, prep);
  return goTo(next, stepsOf(next)[0]);
}

/** O rascunho vazio, com a CD lembrada. */
export function emptyDraft(dc = 15, reaction = false) {
  return {
    reaction,
    mode: 'attack', what: '', chosen: [], cover: {}, hits: {}, total: '', ability: 'dex', dc: String(dc), onSave: 'half',
    damage: [{ amount: '', type: '' }], effects: [], outcomes: null, source: null, level: null, concentrate: false,
  };
}

/** A fonte escolhida aplicada ao rascunho. */
export function withSource(draft, entry, prep) {
  return {
    ...draft,
    what: prep.what,
    mode: prep.mode,
    ability: prep.save?.ability ?? draft.ability,
    onSave: prep.save?.onSave ?? draft.onSave,
    damage: (prep.mode === 'heal' && !prep.damage.length ? [{ type: '' }] : prep.damage).map((d) => ({ amount: '', type: d.type, dice: d.dice, typeOptions: d.typeOptions ?? null })),
    effects: prep.effects.map((e) => ({ ...e })),
    outcomes: null,
    level: prep.levels?.at ?? null,
    concentrate: prep.concentration,
    source: {
      entry,
      name: prep.what,
      levels: prep.levels,
      note: prep.note,
      choices: prep.conditionChoices,
      abilities: prep.save?.chooses ? prep.save.abilities : null,
      concentration: prep.concentration,
      repeat: prep.repeat,
      stage: prep.stage,
      time: prep.time ?? null,
      endsOnDamage: !!prep.endsOnDamage,
      zone: prep.zone ?? null,
    },
  };
}

/** O círculo trocado: só os dados das linhas mudam. */
export function withLevel(draft, prep, level) {
  return {
    ...draft,
    level,
    damage: draft.damage.map((d, i) => (prep.damage[i] ? { ...d, dice: prep.damage[i].dice } : d)),
  };
}

/** Hit, Miss ou Crit de um alvo: o marcado, ou pelo total do jogador contra a CA com a cobertura. */
export function hitOf(draft, t) {
  if (draft.hits[t.key]) return draft.hits[t.key];
  const total = String(draft.total).trim() === '' ? null : Math.trunc(Number(draft.total) || 0);
  if (total == null) return 'hit';
  return total >= (t.ac ?? 0) + (draft.cover[t.key] ?? 0) ? 'hit' : 'miss';
}

/** O que as ações gravam. */
export function logOf(draft, targets) {
  const picked = draft.chosen.map((k) => targets.find((t) => t.key === k)).filter(Boolean).map((t) => (t.member ? { ...t, cover: draft.cover[t.key] ?? 0 } : t));
  const lines = draft.mode === 'effect' ? [] : draft.damage.filter((d) => Math.trunc(Number(d.amount) || 0) > 0);
  return {
    mode: draft.mode,
    what: draft.what.trim(),
    targets: picked,
    damage: lines.map((d) => ({ amount: Math.trunc(Number(d.amount) || 0), type: d.type })),
    save: draft.mode === 'save' ? { ability: draft.source?.abilities ? draft.source.abilities.join('/') : draft.ability, dc: Math.trunc(Number(draft.dc) || 0), onSave: draft.onSave } : null,
    abilities: draft.mode === 'save' && draft.source?.abilities ? draft.source.abilities : null,
    ...(draft.shares ? { shares: draft.shares } : {}),
    outcomes: draft.mode === 'attack'
      ? Object.fromEntries(picked.map((t) => [t.member ?? t.key, { hit: hitOf(draft, t) }]))
      : draft.mode === 'save' ? draft.outcomes ?? {} : {},
    effects: draft.effects,
    riders: draft.riders ?? [],
    reaction: !!draft.reaction,
    economy: draft.economy ?? null,
    source: draft.source ? { name: draft.source.name, concentration: draft.concentrate, repeat: draft.source.repeat, stage: draft.source.stage, time: draft.source.time ?? null, endsOnDamage: !!draft.source.endsOnDamage, zone: draft.source.zone ?? null, held: !!draft.source.held, entry: draft.source.entry?.id ?? null, level: draft.level ?? null } : null,
  };
}
