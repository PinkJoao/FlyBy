// =============================================================================
// creatureSpells: a conjuração de um monstro ou NPC em jogo (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Lê o `spellcasting` de um bloco do 5etools em grupos de jogo: o nome do grupo, o custo (Action, Bonus,
//   Reaction, Legendary), a CD e o ataque de magia, e cada magia com o uso dela:
//   - `will`: à vontade, sem gasto;
//   - `daily` { "2e": [...] }: 2 por dia CADA magia; { "3": [...] }: 3 por dia no grupo todo (um pool);
//   - `restLong` { "1": [...] }: como o pool, por descanso longo;
//   - `recharge` { "5": [...] } (ou "{@recharge 5}" no nome): o grupo gasta e volta na recarga;
//   - `legendary` { "1": [...] }: custa ações lendárias.
//   Com o db, cada magia ganha a mecânica do play mode do jogador (spellMechanics): o ataque, a salvaguarda, o
//   dano (com a versão de círculo maior do texto, "(level 4 version)") e a concentração, numa AÇÃO no formato do
//   parseAction, então o "Roll damage" e o "Apply to" da cena a rolam como uma ação do bloco.
//
// FUNÇÕES
//   creatureSpells(stats, db): os grupos, com as magias e as ações delas.
//   legendaryCasts(stats): as ações lendárias que lançam uma magia ("uses Spellcasting to cast Command"), cada uma como um grupo com
//     `of`, o índice da ação: a ficha a mostra na linha da ação, não na aba Spells.
//   spellRecharges(stats): as recargas dos grupos (a chave do gasto, o nome, o número), para o começo do turno.
//   spellOf(tag): o nome, a fonte e a versão de "{@spell Fireball|XPHB} (level 4 version)".
//   groupName(sc), groupRecharge(sc): o nome sem a marca de recarga e o número dela.
//   headerValue(sc, tag): a CD ou o ataque escrito no cabeçalho do grupo.
//   upcast(dice, extra, times): o dado com os dados a mais do círculo maior ("8d6" com 1d6 duas vezes dá "10d6").
//   spellAction(raw, row, group, stats): a ação rolável de uma magia, ou null.
//   spendKeyOf(gi, kind, k, i): a chave do gasto de uma magia.
//
// DECISÕES E ARMADILHAS
//   - "The mage casts ... using the same spellcasting ability as Spellcasting" não repete a CD: o grupo sem CD no
//     cabeçalho usa a do primeiro grupo (o mesmo para o ataque); sem nenhuma (o Priest), a regra: 8 + PB + o
//     modificador do atributo de conjuração, e o ataque PB + o modificador.
//   - "2e" é por magia, "3" é do grupo (o 5etools escreve assim; "Divine Aid (3/Day)" do Priest é um pool de 3 para as
//     quatro magias). As chaves: `spell:<grupo>:<k>` no pool, `spell:<grupo>:<k>:<i>` por magia, `recharge:spell:<grupo>`.
//   - O cantrip usa o dado do primeiro nível: o bloco de 2024 não diz o nível de conjurador (as cantrips de dano
//     viraram ações nos blocos novos). A versão de círculo maior vem do texto ("(level 5 version)") pelo
//     `{@scaledamage}` da magia (spellMechanics.upcast).
//   - O dano que soma o modificador de conjuração usa o do atributo do grupo. A cura (Healing Word) não vira ação: o
//     "Apply to" da cena tira PV; ela fica no texto e no Cast.
//   - O grupo cujo texto lista as magias só em prosa (Coven Magic das bruxas) fica sem linhas: o cabeçalho diz tudo.
// -----------------------------------------------------------------------------

import { legendaryCost, onceKey } from './creatureTurn';
import { resolveSpellObj } from './spells';
import { spellMechanics } from './playCatalog';

const COSTS = { action: 'action', bonus: 'bonus', reaction: 'reaction', legendary: 'legendary' };

/** O nome, a fonte e a versão de "{@spell Fireball|XPHB} (level 4 version)". */
export function spellOf(tag) {
  const text = String(tag ?? '');
  const m = text.match(/[{]@spell ([^|}]+)(?:[|]([^|}]*))?[^}]*[}]/);
  const name = m ? m[1].trim() : text.replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').trim();
  const note = text.replace(/[{]@spell [^}]*[}]/, '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').trim();
  const version = Number(note.match(/level (\d+) version/i)?.[1]) || null;
  return { name, source: m?.[2] || null, note, version };
}

/** O nome do grupo sem a marca de recarga. */
const groupName = (sc) => String(sc?.name ?? 'Spellcasting').replace(/\s*[{]@recharge[^}]*[}]/, '').trim();

/** O número da recarga do grupo (pelo nome ou pela chave `recharge`), ou null. */
function groupRecharge(sc) {
  const byName = String(sc?.name ?? '').match(/[{]@recharge ?([0-9])?[}]/);
  if (byName) return byName[1] ? Number(byName[1]) : 6;
  const key = Object.keys(sc?.recharge ?? {})[0];
  return key ? Number(key) || 6 : null;
}

/** A CD (`dc`) ou o ataque (`hit`) escrito no cabeçalho de um grupo, ou null. */
function headerValue(sc, tag) {
  const m = JSON.stringify(sc?.headerEntries ?? []).match(new RegExp(`[{]@${tag} (-?[0-9]+)[}]`));
  return m ? Number(m[1]) : null;
}

/** O dado com os dados a mais do círculo maior ("8d6" com "1d6" duas vezes dá "10d6"). */
function upcast(dice, extra, times) {
  if (!extra || times <= 0) return dice;
  const a = String(dice).match(/^(\d+)d(\d+)$/);
  const b = String(extra).match(/^(\d+)d(\d+)$/);
  if (a && b && a[2] === b[2]) return `${Number(a[1]) + Number(b[1]) * times}d${a[2]}`;
  return `${dice} + ${times > 1 && b ? `${Number(b[1]) * times}d${b[2]}` : extra}`;
}

/** A chave do gasto de uma magia: o pool do grupo, a magia, ou a recarga do grupo. */
const spendKeyOf = (gi, kind, k, i) => (kind === 'each' ? `spell:${gi}:${k}:${i}` : kind === 'recharge' ? `recharge:spell:${gi}` : `spell:${gi}:${k}`);

/**
 * A ação rolável de uma magia (no formato do parseAction), ou null quando ela não ataca nem causa dano.
 * @param {object} raw a magia do db.
 * @param {{ version: number|null }} row
 * @param {{ dc: number|null, attack: number|null, ability: string|null }} group
 * @param {object} stats
 */
function spellAction(raw, row, group, stats) {
  const mech = spellMechanics(raw, 1);
  const save = mech.save && group.dc != null ? { ability: mech.save, dc: group.dc } : null;
  const attack = mech.attack && group.attack != null ? { bonus: group.attack, kind: mech.attack === 'r' ? 'ranged' : 'melee' } : null;
  if (!mech.damage?.dice || mech.damage.later) return save || attack ? { name: raw.name, attack, damage: [], save, text: [] } : null;
  const times = !row.version || !(raw.level > 0) ? 0 : mech.upcastAt ? mech.upcastAt.filter((n) => n <= row.version).length : row.version - raw.level;
  let formula = upcast(mech.damage.dice, mech.upcast, mech.damage.grows === false ? 0 : times);
  const mod = group.ability ? stats?.mods?.[group.ability] ?? 0 : 0;
  if (mech.damage.addMod && mod) formula = `${formula} ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}`;
  const more = (mech.damage.more ?? []).map((x) => ({ formula: upcast(x.dice, mech.upcast, x.grows ? times : 0), type: x.type }));
  return { name: raw.name, attack, damage: [{ formula, type: mech.damage.types[0] ?? null }, ...more], save, text: [] };
}

/** As ações lendárias que lançam uma magia, cada uma como um grupo. */
function legendaryCasts(stats) {
  return (stats?.legendary ?? []).flatMap((a, i) => {
    const text = JSON.stringify(a.text ?? []);
    const tag = text.match(/\bcasts? ([{]@spell [^}]+[}](?: [(]level \d+ version[)])?)/)?.[1];
    if (!tag) return [];
    return [{ name: a.name, headerEntries: [], legendary: { [legendaryCost(a.name)]: [tag] }, of: i, once: onceKey(a, i) }];
  });
}

/**
 * A conjuração de uma criatura em grupos de jogo.
 * @param {object} stats o creatureStats do bloco (o `spellcasting` cru, os modificadores).
 * @param {object} [db] o db do app, para a mecânica de cada magia.
 * @returns {{ index: number, name: string, cost: string, ability: string|null, dc: number|null, attack: number|null,
 *   header: any[], pool: { key: string, max: number, rest?: boolean }|null, recharge: { key: string, value: number }|null,
 *   legendary: number, rows: object[] }[]}
 */
export function creatureSpells(stats, db = null) {
  const list = [...(stats?.spellcasting ?? []), ...legendaryCasts(stats)];
  const first = list[0] ?? null;
  return list.map((sc, gi) => {
    const ability = sc.ability ?? first?.ability ?? null;
    const base = ability && stats?.pb != null ? stats.pb + (stats.mods?.[ability] ?? 0) : null;
    const group = {
      index: gi,
      name: groupName(sc),
      cost: COSTS[sc.displayAs] ?? 'action',
      ability,
      dc: headerValue(sc, 'dc') ?? headerValue(first, 'dc') ?? (base != null ? 8 + base : null),
      attack: headerValue(sc, 'hit') ?? headerValue(first, 'hit') ?? base,
      header: sc.headerEntries ?? [],
      pool: null,
      recharge: null,
      legendary: 0,
      rows: [],
      ...(sc.of != null ? { of: sc.of } : {}),
    };
    const add = (tags, use) => tags.forEach((tag, i) => {
      const s = spellOf(tag);
      const raw = db ? resolveSpellObj(db, s.name, s.source) : null;
      const row = { ...s, tag, raw, condition: raw?.time?.find((t) => t.unit === 'reaction')?.condition ?? null, level: raw?.level ?? null, concentration: !!raw?.duration?.some((d) => d.concentration), use: use(i) };
      row.action = raw ? spellAction(raw, row, group, stats) : null;
      group.rows.push(row);
    });
    add(sc.will ?? [], () => null);
    for (const [k, tags] of Object.entries(sc.daily ?? {})) {
      const n = Number.parseInt(k, 10) || 1;
      if (k.endsWith('e')) add(tags, (i) => ({ key: spendKeyOf(gi, 'each', k, i), max: n }));
      else {
        group.pool = { key: spendKeyOf(gi, 'pool', k), max: n };
        add(tags, () => ({ key: group.pool.key, max: n, pool: true }));
      }
    }
    for (const [k, tags] of Object.entries(sc.restLong ?? {})) {
      const n = Number.parseInt(k, 10) || 1;
      group.pool = { key: spendKeyOf(gi, 'pool', `rest${k}`), max: n, rest: true };
      add(tags, () => ({ key: group.pool.key, max: n, pool: true }));
    }
    const rechargeValue = groupRecharge(sc);
    if (rechargeValue) {
      group.recharge = { key: spendKeyOf(gi, 'recharge'), value: rechargeValue };
      add(Object.values(sc.recharge ?? {}).flat(), () => ({ key: group.recharge.key, recharge: rechargeValue }));
    }
    for (const [k, tags] of Object.entries(sc.legendary ?? {})) {
      group.legendary = Number.parseInt(k, 10) || 1;
      group.cost = 'legendary';
      add(tags, () => ({ legendary: group.legendary, ...(sc.once ? { once: sc.once } : {}) }));
    }
    return group;
  });
}

/** As recargas dos grupos de conjuração (a chave do gasto, o nome, o número), sem precisar do db. */
export function spellRecharges(stats) {
  return (stats?.spellcasting ?? []).map((sc, gi) => {
    const value = groupRecharge(sc);
    return value ? { key: spendKeyOf(gi, 'recharge'), name: groupName(sc), recharge: value } : null;
  }).filter(Boolean);
}
