// =============================================================================
// reactionsNow: as reações que uma ficha ou um monstro pode usar agora
// =============================================================================
// O QUE FAZ
//   Junta as magias, as features e as reações do bloco que ainda têm espaço, uso ou carga, com a Reação livre, e diz a que momento cada uma serve
//   (engine/reactions).
//
// FUNÇÕES
//   sheetReactions({ catalog, state, conditionOf }): as de um personagem, [{ kind, name, key, ...triggerOf }]; `conditionOf(spell)`, o disparo que o livro dá.
//   creatureReactions({ stats, spells, view, able }): as de um membro da cena, com `section` e `index`, ou `from` ({ group, row, index }) nas magias, e `guard`.
//   guardOf(text): quanto a reação soma à CA contra o golpe (Parry), ou 0.
//   Por dentro: textOf(entries), o texto corrido. reactionText(entries): a frase da Reação até "you can", e o resto. leftOf: se ainda há uso.
//
// DECISÕES E ARMADILHAS
//   - A feature sem activity (a de um livro antigo) entra pelo texto: a janela da Reação não a lista, mas o jogador a tem.
//   - O que protege quem usa o amuleto (Shield Guardian) não é reação de quem é acertado.
// -----------------------------------------------------------------------------

import { spellCosts } from './playBasicActions';
import { castWays } from './playCast';
import { conditionList } from './playEffects';
import { plainText } from './playFeatures';
import { remainingOf } from './playState';
import { NAMED, triggerOf } from './reactions';

const SHIELD = 5;
/** O traço que só reúne as escolhas dele, cada uma já uma feature. */
const HOLDERS = ['Giant Ancestry'];

const textOf = (entries) => plainText(entries ?? []).replace(/\s+/g, ' ');

const reactionText = (entries) => {
  const lines = textOf(entries).split(/(?<=\.)\s+/);
  const at = lines.findIndex((s) => /\breaction\b/i.test(s) && /\b(?:when|if|after|response)\b/i.test(s));
  if (at === -1) return null;
  const [trigger] = lines[at].split(/,? you can\b(?! see)/i);
  return { text: trigger, more: lines.slice(at, at + 2).join(' ') };
};

export function sheetReactions({ catalog, state, conditionOf }) {
  if (state?.combat?.used?.reaction || conditionList(state).ids.includes('incapacitated')) return [];
  const leftOf = (key) => {
    const r = catalog.resources.find((x) => x.key === key);
    return !r || remainingOf(state, r.key, r.max) > 0;
  };
  const spells = catalog.spells.flatMap((origin) => origin.spells
    .filter((s) => s.prepared !== false && spellCosts(s, catalog).some((c) => c.cost === 'reaction') && castWays(catalog, state, s).some((w) => w.left == null || w.left > 0))
    .map((s) => ({ kind: 'spell', name: s.name, key: `${origin.key}|${s.key}`, ...triggerOf(conditionOf(s) ?? '', { more: s.name === 'Absorb Elements' ? 'resistance' : '' }) })));
  const features = (catalog.featureList ?? []).flatMap((f) => {
    const found = reactionText(f.entries);
    const action = catalog.actions.find((a) => a.name === f.name);
    const activity = action?.activities?.find((x) => x.activation?.type === 'reaction');
    if (!found || HOLDERS.includes(f.name) || (activity && !leftOf(activity.consumes?.[0]?.key ?? action.pool))) return [];
    return [{ kind: 'feature', name: f.name, key: activity ? `${action.key}|${activity.id}` : f.name, ...triggerOf(found.text, { more: found.more }) }];
  });
  return [...spells, ...features].filter((r) => r.hit || r.damage || r.cast);
}

export const guardOf = (text) => Number(text.match(/adds? (\d+) to its AC/i)?.[1] ?? 0);

export function creatureReactions({ stats, spells = [], view, able = true }) {
  if (!able || view.spent.reaction) return [];
  const spent = (key) => view.spent[key] ?? 0;
  const own = (stats?.reactions ?? []).flatMap((entry, index) => {
    const text = textOf(JSON.parse(JSON.stringify(entry.text ?? []).replace(/\{@actResponse[^}]*\}/g, 'Response:')));
    const perDay = Number(entry.name.match(/(\d+)\/Day/i)?.[1] ?? 0);
    if (spent(`recharge:reactions:${index}`) || (perDay && spent(`day:reactions:${index}`) >= perDay) || /wearer/i.test(text)) return [];
    const [trigger] = text.split('Response:');
    return [{ kind: 'reaction', name: entry.name.replace(/\s*[{(].*$/, ''), section: 'reactions', index, guard: guardOf(text), ...triggerOf(trigger, { me: NAMED, more: text }) }];
  });
  const cast = spells.filter((g) => g.cost === 'reaction').flatMap((group) => group.rows.flatMap((row, index) => {
    const { use } = row;
    if (use?.key && spent(use.key) >= (use.max ?? 1)) return [];
    return [{ kind: 'spell', name: row.name, from: { group, row, index }, guard: row.name === 'Shield' ? SHIELD : 0, ...triggerOf(row.condition ?? '') }];
  }));
  return [...own, ...cast].filter((r) => r.hit || r.damage || r.cast);
}
