// =============================================================================
// rollText: a fórmula de uma rolagem em texto, para a janela e para o botão que rola direto
// =============================================================================
// O QUE FAZ
//   Escreve a conta que os dados vão fazer: a da janela de rolar, com o que está marcado nela, e a curta do botão ("Roll 2d6 + 4"), com as
//   opções de quem não abriu a janela.
//
// FUNÇÕES
//   netModeOf(mode, on): vantagem e desvantagem somadas, a escolhida e as dos efeitos ligados.
//   formulaText(dialog, { on, mode, bonus, critical, versatile }): a fórmula inteira (o reroll do 1, os 3d20 da Elven Accuracy, o `max` do Savage
//     Attacker, o piso do Great Weapon Fighting, os dados que um Cunning Strike tira do Sneak Attack).
//   rollLabel({ dialog, effects }): { text, faces, mode } da rolagem com as opções de quem não abriu a janela; `faces`, o dado do botão.
//   Por dentro: shown(text, data): as refs trocadas pelo valor. brief(terms, twice): os termos somados ("1d8 + 5 + 1d8" vira "2d8 + 5"), com os
//     dados em dobro num crítico; termsOf e join a desmontam e remontam. has e sum: algum efeito com o campo, e a soma dele.
//
// DECISÕES E ARMADILHAS
//   - O botão diz os dados e o bônus: a vantagem vai no desenho (dois d20), e o piso e o reroll, só na janela. O que não sabe somar (`max`) vai como está.
//   - A ref sem valor fica como está: "@scale.barbarian.rage-damage" já apareceu assim na tela, e o teste prende.
// -----------------------------------------------------------------------------

import { resolveMode, resolveRefs } from './dice';
import { forgoDice, withDiceMin } from './playActions';
import { defaultOptions } from './rollAsk';

const has = (on, key) => on.some((e) => e[key]);
const sum = (on, key) => on.reduce((n, e) => n + (e[key] ?? 0), 0);

/** A fórmula com as refs trocadas pelo valor. */
function shown(text, data) {
  try {
    return resolveRefs(text, data ?? {}).replace(/^\((-?\d+|\d*d\d+)\)$/, '$1');
  } catch {
    return text;
  }
}

/** O modo que vale. */
export const netModeOf = (mode, on) => resolveMode((mode === 'advantage' ? 1 : 0) + sum(on, 'adv'), (mode === 'disadvantage' ? 1 : 0) + sum(on, 'dis'));

/** Os termos da fórmula. */
function termsOf({ kind, parts = [], versatileDice, rollData }, { on = [], mode = 'normal', bonus = '', versatile = false }) {
  const forgo = sum(on, 'forgo');
  const diceMin = on.reduce((m, e) => (e.diceMin ? Math.max(m ?? 0, e.diceMin) : m), null);
  const swap = on.find((e) => e.dice)?.dice ?? null;
  const all = [...parts, ...on.filter((e) => e.part).map((e) => (forgo && e.part.forgoable ? { ...e.part, formula: forgoDice(e.part.formula, forgo, rollData) } : e.part))];
  const list = all.map((p, i) => {
    const base = i === 0 && swap ? swap : i === 0 && versatile && versatileDice ? versatileDice : String(p.formula);
    const f = shown(i === 0 && diceMin && kind !== 'd20' ? withDiceMin(base, diceMin, rollData) : base, rollData);
    return i === 0 && has(on, 'twice') && kind !== 'd20' ? `max(${f}, ${f})` : f;
  });
  if (kind === 'd20') {
    const count = mode === 'normal' ? 1 : mode === 'advantage' && has(on, 'elven') ? 3 : 2;
    list.unshift(`${count}d20${has(on, 'rerollOnes') ? 'ro1' : ''}${mode === 'advantage' ? 'kh' : mode === 'disadvantage' ? 'kl' : ''}`);
  }
  if (String(bonus ?? '').trim()) list.push(String(bonus).trim());
  return list.filter((f) => f !== '0');
}

const join = (terms) => terms.join(' + ').replace(/\+ -/g, '- ');

/** A fórmula que vai ser rolada. */
export function formulaText(dialog, state) {
  const text = join(termsOf(dialog, state));
  return state.critical && /d/.test(text) ? `${text} (dice doubled)` : text;
}

/** Os termos somados, na ordem em que aparecem. */
function brief(terms, twice) {
  const dice = new Map();
  const rest = [];
  let flat = 0;
  for (const t of terms.map((x) => x.replace(/min\d+/g, '')).flatMap((x) => (/^[\dd+\s-]+$/.test(x) ? x.replace(/\s+/g, '').replace(/(?!^)-/g, '+-').split('+') : [x])).filter(Boolean)) {
    const [, n, faces] = t.match(/^(\d*)d(\d+)$/) ?? [];
    if (faces) dice.set(faces, (dice.get(faces) ?? 0) + Number(n || 1) * (twice ? 2 : 1));
    else if (/^-?\d+$/.test(t)) flat += Number(t);
    else rest.push(twice ? t.replace(/(\d*)d(\d+)/g, (m, k, f) => `${Number(k || 1) * 2}d${f}`) : t);
  }
  return join([...[...dice].map(([faces, n]) => `${n}d${faces}`), ...rest, ...(flat ? [String(flat)] : [])]) || '0';
}

/** O que o botão diz e o dado que ele mostra. */
export function rollLabel({ dialog, effects = [] }) {
  const options = defaultOptions(dialog, effects);
  const on = effects.filter((e) => options.effectIds.includes(e.id));
  const state = { ...options, on, mode: netModeOf(options.mode, on) };
  const terms = termsOf(dialog, state);
  if (dialog.kind === 'd20') {
    return { text: join(['1d20', brief(terms.slice(1), false)]).replace(/ \+ 0$/, ''), faces: 20, mode: state.mode };
  }
  const text = brief(terms, options.critical);
  return { text, faces: Number(text.match(/d(\d+)/)?.[1]) || null, mode: 'normal' };
}
