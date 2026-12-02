// =============================================================================
// composerDraft: o rascunho do turno de um jogador (o PlayerComposer, DDL-0389 e DDL-0390)
// =============================================================================
// O QUE FAZ
//   O estado do PlayerComposer num objeto só, e o que se faz com ele fora do componente: o rascunho vazio, a fonte
//   escolhida aplicada (o preparo do targetEffectsOf: o jeito, a salvaguarda, os danos com o dado, os efeitos), a troca
//   de círculo e o `log` que as ações gravam. O painel do diálogo devolve o rascunho para escolher no seletor da página
//   e volta com ele; com o objeto, o mesmo preenchimento vale nos dois lugares.
//
// FUNÇÕES
//   emptyDraft(dc, reaction): o rascunho vazio, com a CD lembrada e a reação ligada fora da vez do jogador (DDL-0391).
//   withSource(draft, entry, prep): a fonte aplicada (o nome, o jeito, a salvaguarda, os danos, os efeitos, as
//     sugestões, a concentração); os alvos ficam.
//   withLevel(draft, prep, level): o círculo trocado (só os dados das linhas mudam; os totais digitados ficam).
//   logOf(draft, targets, actions): o que as ações gravam (o jeito, os alvos com a cobertura, as linhas, a salvaguarda,
//     os resultados, os efeitos, a fonte).
//   hitOf(draft, target): Hit, Miss ou Crit de um alvo (o marcado, ou pelo total do jogador contra a CA com a cobertura).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte (o react-refresh: um arquivo de componentes não exporta funções).
//   - Trocar a fonte apaga as salvaguardas roladas (`outcomes`): a prévia é sempre o que vai ser gravado.
//   - Uma fonte sem dano (Hold Person) deixa a lista de dano vazia: só o "+ Damage" aparece.
//   - A concentração vem ligada quando a fonte pede; o mestre desliga (o jogador pode não estar concentrado de verdade).
// -----------------------------------------------------------------------------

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
    damage: prep.damage.map((d) => ({ amount: '', type: d.type, dice: d.dice, typeOptions: d.typeOptions ?? null })),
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
  const creatures = picked.filter((t) => t.member);
  const lines = draft.mode === 'effect' ? [] : draft.damage.filter((d) => Math.trunc(Number(d.amount) || 0) > 0);
  return {
    mode: draft.mode,
    what: draft.what.trim(),
    targets: picked,
    damage: lines.map((d) => ({ amount: Math.trunc(Number(d.amount) || 0), type: d.type })),
    save: draft.mode === 'save' ? { ability: draft.source?.abilities ? draft.source.abilities.join('/') : draft.ability, dc: Math.trunc(Number(draft.dc) || 0), onSave: draft.onSave } : null,
    abilities: draft.mode === 'save' && draft.source?.abilities ? draft.source.abilities : null,
    outcomes: draft.mode === 'attack'
      ? Object.fromEntries(creatures.map((t) => [t.member, { hit: hitOf(draft, t) }]))
      : draft.mode === 'save' ? draft.outcomes ?? {} : {},
    effects: draft.effects,
    reaction: !!draft.reaction,
    source: draft.source ? { name: draft.source.name, concentration: draft.concentrate, repeat: draft.source.repeat, stage: draft.source.stage } : null,
  };
}
