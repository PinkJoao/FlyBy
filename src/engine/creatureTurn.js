// =============================================================================
// creatureTurn: o que cada gasto do turno de um monstro pode fazer
// =============================================================================
// O QUE FAZ
//   Lê o bloco de um monstro ou NPC e monta a lista de cada gasto (Action, Bonus Action, Reaction, Legendary) para os botões do turno da
//   ficha: o Multiattack, os ataques, as outras ações, as magias e as ações básicas, com o que resta de cada uma.
//
// FUNÇÕES
//   turnChoices({ stats, view, plan, spells, inCombat }): { action, bonus, reaction, legendary }, cada um [{ key, kind, name, detail, out, ... }].
//     `note` é o `detail` sem o ataque e o dano, que a janela mostra em botões; `action`, a ação do bloco.
//     `kind`: 'multi', 'block' (section, index, follow, cost), 'spell' (group, row, index) ou 'basic' (name); `out`: já gasto.
//   detailOf(action, left): a linha de baixo ("+6 to hit, 2d8 + 4 bludgeoning, DC 17 DEX save").
//   followOf(entry, actions): o índice do ataque que uma ação lendária manda fazer ("makes one Rend attack"), ou null.
//   legendaryCost(name): quantas ações lendárias ela custa ("(Costs 2 Actions)").
//   onceKey(entry, index): a chave do gasto de uma ação lendária que diz "can't take this action again until the start of its next turn".
//   legendaryLeft(stats, view): quantas restam.
//   plainName(name), prose(entries): o nome sem as marcas de recarga e uso, e o texto sem as marcas do 5etools.
//   signed(n): "+6" ou "-1".
//   blockRow(stats, view, section, index, spells): por dentro, a linha de uma ação do bloco; `cast`, a magia que ela lança. spellRow(stats, view, group, row, index): a de uma magia.
//
// DECISÕES E ARMADILHAS
//   - Nada aqui trava: um gasto usado continua abrindo a lista. Só o que tem uso contado e acabou fica desligado (`out`).
//   - O bloco de 2024 escreve a ação lendária como texto que aponta para um ataque ("Pounce ... makes one Rend attack"): `follow` acha o ataque.
// -----------------------------------------------------------------------------

import { abilityName } from './abilityNames';

export const BASIC_ACTIONS = ['Dash', 'Disengage', 'Dodge', 'Hide', 'Help'];

const SECTIONS = { action: 'actions', bonus: 'bonus', reaction: 'reactions', legendary: 'legendary' };
const signed = (n) => (n >= 0 ? `+${n}` : String(n));

/** O nome sem as marcas de recarga, uso e custo. */
export const plainName = (name) => String(name ?? '').replace(/\s*[{]@recharge[^}]*[}]/g, '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').replace(/\s*[(](?:Costs [0-9]+ Actions?|[0-9]+[/]Day[^)]*)[)]/i, '').trim();

/** O texto corrido, sem as marcas do 5etools. */
function prose(entries) {
  const flat = (e) => (typeof e === 'string' ? e : Array.isArray(e) ? e.map(flat).join(' ') : flat(e?.entries ?? e?.items ?? ''));
  return flat(entries ?? '').replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1').replace(/\s+/g, ' ').trim();
}

/** O custo de uma ação lendária. */
export const legendaryCost = (name) => Number(String(name ?? '').match(/Costs ([0-9]+) Actions/i)?.[1]) || 1;

/** A chave do gasto de uma ação lendária que não se repete até a próxima vez, ou null. */
export const onceKey = (entry, index) => (/can't take this action again until the start/i.test(prose(entry?.text)) ? `once:legendary:${index}` : null);

/** Quantas ações lendárias restam. */
export const legendaryLeft = (stats, view) => Math.max(0, (stats?.legendaryActions ?? 0) - (view?.spent?.legendary ?? 0));

/** O ataque que o texto de uma ação manda fazer. */
export function followOf(entry, actions = []) {
  const name = prose(entry?.text).match(/makes? (?:one|an?) ([A-Z][\w' -]*?) attack/)?.[1]?.toLowerCase();
  const at = name ? actions.findIndex((a) => a.attack && plainName(a.name).toLowerCase() === name) : -1;
  return at >= 0 ? at : null;
}

/** A linha de baixo de uma ação. */
export function detailOf(action, left = null) {
  const hits = (action?.damage ?? []).map((d) => [d.formula, d.type].filter(Boolean).join(' ')).join(' + ');
  const text = [
    action?.attack?.bonus != null && `${signed(action.attack.bonus)} to hit`,
    hits,
    action?.save?.dc && `DC ${action.save.dc} ${abilityName(action.save.ability)} save`,
  ].filter(Boolean).join(', ');
  return [text, left].filter(Boolean).join('. ') || null;
}

/** A linha de uma ação do bloco. */
function blockRow(stats, view, section, index, spells = []) {
  const a = stats[section][index];
  const used = view.spent[`day:${section}:${index}`] ?? 0;
  const recharging = !!a.recharge && !!view.spent[`recharge:${section}:${index}`];
  const cost = section === 'legendary' ? legendaryCost(a.name) : 0;
  const once = section === 'legendary' ? onceKey(a, index) : null;
  const done = !!once && !!view.spent[once];
  const left = done ? 'Not again until its next turn' : a.perDay ? `${Math.max(0, a.perDay - used)} of ${a.perDay} left today` : a.recharge ? (recharging ? 'Spent until it recharges' : `Recharge ${a.recharge === 6 ? '6' : `${a.recharge}-6`}`) : cost > 1 ? `Costs ${cost}` : null;
  const text = prose(a.text);
  const cast = section === 'legendary' ? spells.find((g) => g.of === index) ?? null : null;
  const told = a.attack || a.damage.length || a.save?.dc ? null : text.length > 110 ? `${text.slice(0, 107).trimEnd()}...` : text;
  return {
    key: `${section}:${index}`,
    kind: 'block',
    section,
    index,
    name: plainName(a.name),
    detail: [detailOf(a, left), told].filter(Boolean).join('. ') || null,
    note: [detailOf({ save: a.save, damage: [] }), left].filter(Boolean).join('. ') || null,
    action: a,
    out: done || recharging || (!!a.perDay && used >= a.perDay) || cost > legendaryLeft(stats, view),
    ...(cost ? { cost } : {}),
    ...(once ? { once } : {}),
    ...(told ? { follow: followOf(a, stats.actions) } : {}),
    ...(cast ? { cast: { group: cast, row: cast.rows[0], index: 0 } } : {}),
  };
}

/** A linha de uma magia. */
function spellRow(stats, view, group, row, index) {
  const { use } = row;
  const left = !use ? null
    : use.legendary ? (legendaryLeft(stats, view) >= use.legendary ? 1 : 0)
      : use.recharge ? (view.spent[use.key] ? 0 : 1)
        : Math.max(0, use.max - (view.spent[use.key] ?? 0));
  const way = !use ? 'At will' : use.max ? `${left} of ${use.max} left${use.pool ? ' for the group' : ''}` : use.recharge && !left ? 'Spent until it recharges' : null;
  return { key: `spell-${group.index}:${index}`, kind: 'spell', group, row, index, name: row.version ? `${row.name} (level ${row.version})` : row.name, detail: detailOf(row.action, way), out: left === 0 };
}

/** O que cada gasto do turno pode fazer. */
export function turnChoices({ stats, view, plan = null, spells = [] }) {
  const out = {};
  for (const [slot, section] of Object.entries(SECTIONS)) {
    const rows = (stats[section] ?? []).map((_, i) => blockRow(stats, view, section, i, spells));
    const multi = slot === 'action' && plan ? rows.filter((r) => r.index === plan.index).map((r) => ({ ...r, kind: 'multi' })) : [];
    const rest = rows.filter((r) => !multi.some((m) => m.key === r.key));
    const attacks = (r) => (stats[section][r.index].attack ? 0 : 1);
    out[slot] = [
      ...multi,
      ...rest.sort((a, b) => attacks(a) - attacks(b) || a.index - b.index),
      ...spells.filter((g) => g.cost === slot && g.of == null).flatMap((g) => g.rows.map((row, i) => spellRow(stats, view, g, row, i))),
    ];
  }
  const melee = (stats.actions ?? []).findIndex((a) => a.attack?.kind?.includes('melee'));
  if (melee >= 0) out.reaction.push({ ...blockRow(stats, view, 'actions', melee), key: 'opportunity', name: 'Opportunity attack', detail: `${plainName(stats.actions[melee].name)}: ${detailOf(stats.actions[melee])}`, note: plainName(stats.actions[melee].name), opportunity: true });
  out.action.push(...BASIC_ACTIONS.map((name) => ({ key: `basic:${name}`, kind: 'basic', name, detail: null, out: false })));
  return out;
}
