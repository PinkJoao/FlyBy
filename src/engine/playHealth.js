// =============================================================================
// playHealth: dano, cura, temporário, morte e concentração no play mode
// =============================================================================
// O QUE FAZ
//   As regras de vida do 2024 (XPHB, capítulo 1 e o glossário) como funções
//   puras que olham o estado de jogo e o catálogo AGORA e devolvem as
//   operações concretas do evento (o redutor não lê a ficha). Quem
//   grava é a tela; quem rola é o engine/dice.
//
// FUNÇÕES
//   vitals(state, catalog): HP máximo, atual, temporário e o estado da morte.
//   traitFor(catalog, type): a defesa do personagem contra um tipo de dano.
//   reductionFor(catalog, type): a redução fixa do tipo (`defenses.reduce`, Heavy Armor Master).
//   adjustDamage(amount, trait): o dano depois de resistência, imunidade ou
//     vulnerabilidade.
//   saveDamage(amount, save, evasion): o dano depois da salvaguarda de "metade no sucesso"; o
//     Evasion (monge e ladino) zera no sucesso e corta à metade na falha.
//   concentrationDc(damage): a CD do save de concentração.
//     O Relentless Hunter tira o save quando a concentração é no Hunter's Mark, e o
//     Focused Conjuration quando é numa magia de Conjuration (pela escola no catálogo).
//   fallOps(state, catalog): cair a 0, Unconscious e Prone. wakeOps(state): voltar a ter PV acorda. insteadOps(name, healed, state): o que devolve PV no lugar da
//     queda também tira o Prone dela.
//   nextCuts(state, amount): o que os efeitos ligados tiram do próximo dano ({ left, cuts }). damageOutcome(state, catalog, opts): o que um dano faz (ops e resumo).
//   healOutcome(state, catalog, amount): o que uma cura faz.
//   tempHpOutcome(state, amount, opts): o temporário novo, sem somar (`opts.catalog` para o
//     Boon of Bountiful Health).
//   deathSaveOutcome(state, catalog, roll): o que um teste contra a morte faz.
//   maxHpOutcome(state, catalog, amount): subir o HP máximo (e o atual junto).
//   takeParts(parts, off, defenses): por dentro, o que sobra de cada tipo de um golpe com mais de um (`parts` em damageOutcome e hurtEvent).
//   hurtOutcome(state, catalog, opts): o dano do painel Hurt, que pode cortar
//     o máximo junto.
//   reviveEvent(args): a volta da morte com tantos PV; stableEvent(args): quem está a 0 para de fazer testes. Null quando não cabem.
//   healEvent(args), tempHpEvent(args), maxHpEvent(args),
//     hurtEvent(args): os eventos.
//   deathSaveEvent(args): rola o teste contra a morte e monta o evento.
//   concentrationEvent(args): começa ou termina a concentração.
//   concentrationCheckEvent(args): o save de CON para manter a concentração.
//
// DECISÕES E ARMADILHAS
//   - `reduceNext` (Nose for Trouble): o primeiro dano depois da iniciativa perde o nível do personagem,
//     antes da resistência como a redução fixa, e o modificador sai. O Deflect Attacks e as irmãs usam o mesmo campo, e
//     `halveNext` (Uncanny Dodge) corta o que sobra pela metade.
//   - Death Ward: o modificador com `deathWard` faz o dano que levaria a 0 deixar em 1 e sai ("drops to
//     1 Hit Point instead, and the spell ends"), antes da conta do dano massivo, que também é dano.
//   - A redução fixa (`defenses.reduce`: o Heavy Armor Master tira o PB do contundente, perfurante e
//     cortante com armadura pesada) vem ANTES da resistência, como as regras do XPHB ("resistance ...
//     is applied after all other modifiers"); o card mostra a linha. Sem o tipo no Hurt, nada sai.
//   - Modificadores de toda cura, pelo nome no catálogo: Boon of Fortitude soma o
//     CON a cada cura em healOutcome ("whenever you regain Hit Points, you can regain
//     additional Hit Points equal to your Constitution modifier"; "once per turn" fica com
//     o jogador), e Boon of Bountiful Health soma 5 a cada PV temporário em tempHpOutcome
//     (Augmented Health). O card do histórico mostra a linha do bônus.
//   - Forma: o dano que zera os PV temporários de uma forma que "acaba sem
//     eles" (Polymorph) tira a forma no mesmo evento, e a concentração nela junto.
//   Regras medidas no texto do XPHB (data/book/book-xphb.json)
//   - HP máximo: subir (Aid) sobe o atual junto, porque o estado guarda o DANO; o
//     corte do Hurt com "afeta o máximo" (o dreno de um vampiro) desce o máximo
//     pelo que passou do temporário, o atual fica no máximo novo se passar dele, e
//     o máximo em 0 mata. O descanso longo desfaz o ajuste (playRest).
//   - O tipo de dano do painel Hurt é OPCIONAL (vazio por padrão):
//     com ele, a defesa entra (a resistência da Rage, a imunidade da espécie), e o card
//     diz "resisted"; sem ele, o dano é o número digitado.
//   - Temporário é gasto PRIMEIRO; não soma com outro temporário (o jogador
//     escolhe: o padrão é ficar com o MAIOR, `replace` força o novo); cura não o
//     restaura; some no descanso longo.
//   - Dano com 0 HP: uma falha, duas num crítico; dano maior ou igual ao HP
//     máximo mata. Ao cair a 0, o que SOBRA do dano maior ou igual ao máximo
//     mata na hora (dano maciço). Dano tira a estabilidade.
//   - Teste contra a morte: 10 ou mais é sucesso; 1 natural, duas falhas; 20
//     natural, recupera 1 HP. Três sucessos deixam ESTÁVEL e zeram a contagem;
//     três falhas, morto. Recuperar qualquer HP zera tudo.
//   - Defesa: imunidade zera; resistência divide por dois (para baixo); a
//     vulnerabilidade dobra depois (as duas juntas voltam quase ao dano cheio).
//   - Concentração: CD 10 ou metade do dano sofrido (para baixo), o MAIOR, com
//     teto 30 (regra 2024). Falhar no save termina a concentração no MESMO
//     evento: o resultado está gravado, então o replay é o mesmo. Terminar a
//     concentração tira junto os modificadores ligados a ela (Bless, Hex,
//     playEffects.endConcentrationOps).
//   - A defesa contra o dano olha também os efeitos (a resistência da Rage, o
//     Petrified), por effectiveDefenses.
//   - Cair a 0 liga Unconscious e Prone e termina a concentração sem salvaguarda; voltar a ter PV tira só o Unconscious (XPHB, Unconscious:
//     "you remain Prone"). A Rage de quem tem Relentless Rage fica ligada: o teste dela pode desfazer a queda.
//   Forma
//   - O dano guardado é o que saiu do HP, nunca mais do que o atual: o HP não
//     fica negativo e uma cura parte do zero. A cura mira o HP ATUAL contra o
//     máximo de agora, então funciona mesmo com o dano guardado acima do máximo
//     (a ficha desceu de nível).
//   - A morte é ESTADO (`death.dead`), não a remoção da ficha: o mestre pode
//     trazer de volta, e uma cura limpa a marca.
// -----------------------------------------------------------------------------

import { hpView, makeEvent } from './playState';
import { d20Test } from './dice';
import { bonusParts, rngFor, d20Options } from './playActions';
import { effectiveDefenses, endConcentrationOps, incapacitatedOps } from './playEffects';

const INSTEAD = /^(?:relentless (?:endurance|rage)|undying sentinel|strength before death)\b/i;
const NO_DEATH = { success: 0, failure: 0, stable: false, dead: false };

/** HP máximo, atual e temporário, mais o estado da morte. */
export function vitals(state, catalog) {
  const hp = hpView(state, catalog.stats?.hpMax ?? 0);
  const death = { ...NO_DEATH, ...(state.death ?? {}) };
  return { ...hp, death, dying: hp.current === 0 && hp.max > 0 && !death.stable && !death.dead };
}

/** A defesa contra um tipo de dano: 'immune', 'resist', 'vulnerable', 'resist+vulnerable' ou null. */
export function traitFor(catalog, type) {
  const t = String(type ?? '').toLowerCase();
  if (!t) return null;
  const d = catalog.defenses ?? {};
  if ((d.immune ?? []).includes(t)) return 'immune';
  const resist = (d.resist ?? []).includes(t);
  const vulnerable = (d.vulnerable ?? []).includes(t);
  if (resist && vulnerable) return 'resist+vulnerable';
  return resist ? 'resist' : vulnerable ? 'vulnerable' : null;
}

/** A redução fixa que vale para o tipo (Heavy Armor Master), somada, ou null. */
export function reductionFor(catalog, type) {
  const t = String(type ?? '').toLowerCase();
  if (!t) return null;
  const hits = (catalog?.defenses?.reduce ?? []).filter((r) => r.types.includes(t));
  if (!hits.length) return null;
  return { amount: hits.reduce((s, r) => s + r.amount, 0), label: hits.map((r) => r.label).join(', ') };
}

/** O dano depois da defesa: imunidade zera, resistência divide, vulnerabilidade dobra. */
export function adjustDamage(amount, trait) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (trait === 'immune') return 0;
  let v = n;
  if (trait === 'resist' || trait === 'resist+vulnerable') v = Math.floor(v / 2);
  if (trait === 'vulnerable' || trait === 'resist+vulnerable') v *= 2;
  return v;
}

/** A CD do save de concentração: 10 ou metade do dano, o maior, até 30. */
export function concentrationDc(damage) {
  return Math.min(30, Math.max(10, Math.floor(damage / 2)));
}

/**
 * O que um dano faz agora: as operações e o resumo para o cartão.
 * @param {{ amount: number, type?: string, critical?: boolean }} opts
 */
/** O dano depois da salvaguarda de "metade no sucesso"; com Evasion, nada no sucesso e metade na falha. */
export function saveDamage(amount, save = null, evasion = false) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (save === 'saved') return evasion ? 0 : Math.floor(n / 2);
  if (save === 'failed') return evasion ? Math.floor(n / 2) : n;
  return n;
}

/** Cair a 0: Unconscious e Prone, e o fim do que não sobrevive a isso; a Rage de quem tem Relentless Rage espera o teste. */
function fallOps(state, catalog) {
  const stays = (catalog?.features ?? []).includes('relentless rage') ? (state.modifiers ?? []).filter((m) => m.label === 'Rage').map((m) => m.id) : [];
  return [
    ...['unconscious', 'prone'].filter((id) => !state.conditions?.[id] || state.until?.[id]).map((id) => ({ op: 'condition', id, level: 1 })),
    ...incapacitatedOps(state).filter((o) => !stays.includes(o.remove)),
  ];
}

/** Quem ficaria com PV no lugar de cair (Relentless Endurance) não caiu no chão. */
export function insteadOps(name, healed, state) {
  return healed?.from === 0 && healed.to > 0 && INSTEAD.test(String(name ?? '')) && state.conditions?.prone ? [{ op: 'condition', id: 'prone', level: 0 }] : [];
}

/** Voltar a ter PV: acorda, e segue no chão. */
export const wakeOps = (state) => (state.conditions?.unconscious ? [{ op: 'condition', id: 'unconscious', level: 0 }] : []);

/** O que os efeitos ligados tiram do próximo dano: { left, cuts: [{ id, label, amount }] }. */
export function nextCuts(state, amount) {
  let left = Math.max(0, Math.floor(Number(amount) || 0));
  if (!left) return { left, cuts: [] };
  const cuts = [];
  const mods = state?.modifiers ?? [];
  for (const m of [...mods.filter((x) => x.reduceNext), ...mods.filter((x) => x.halveNext)]) {
    const less = m.halveNext ? Math.ceil(left / 2) : m.reduceNext;
    cuts.push({ id: m.id, label: m.label, amount: less });
    left = Math.max(0, left - less);
  }
  return { left, cuts };
}

/** O que sobra de cada tipo de um golpe com mais de um: a redução dos efeitos ligados sai do primeiro que a tiver. */
function takeParts(parts, off, defenses) {
  let left = off;
  return parts.map(({ amount, type }) => {
    const less = Math.min(left, amount);
    left -= less;
    const trait = traitFor({ defenses }, type);
    return { amount, type, trait, taken: adjustDamage(amount - less, trait) };
  });
}

export function damageOutcome(state, catalog, { amount: total, type = '', parts: raw = null, critical = false }) {
  const v = vitals(state, catalog);
  const defenses = effectiveDefenses(catalog, state);
  const amount = raw ? raw.reduce((n, p) => n + p.amount, 0) : total;
  const cuts = raw ? raw.map((p) => reductionFor(catalog, p.type)) : [];
  const each = raw?.map((p, i) => ({ type: p.type, amount: Math.max(0, p.amount - (cuts[i]?.amount ?? 0)) }));
  const cut = raw ? cuts.find(Boolean) : reductionFor(catalog, type);
  const whole = raw ? each.reduce((n, p) => n + p.amount, 0) : Math.floor(Number(amount) || 0) - (cut?.amount ?? 0);
  const next = nextCuts(state, whole);
  const parts = raw && takeParts(each, whole - next.left, defenses);
  const trait = raw ? null : traitFor({ ...catalog, defenses }, type);
  const taken = parts ? parts.reduce((n, p) => n + p.taken, 0) : adjustDamage(next.left, trait);
  const toTemp = Math.min(v.temp, taken);
  const rest = taken - toTemp;
  const ops = next.cuts.map((c) => ({ op: 'modifier', remove: c.id }));
  const notes = [];
  let fell = false;
  let toHp = 0;
  if (cut && Number(amount) > 0) notes.push(`${cut.label}: -${cut.amount}`);
  for (const c of next.cuts) notes.push(`${c.label}: -${c.amount}`);
  for (const p of parts ?? []) if (p.trait) notes.push(`${p.type}: ${p.trait === 'resist+vulnerable' ? 'resistant and vulnerable' : { resist: 'resistant', immune: 'immune', vulnerable: 'vulnerable' }[p.trait]}, ${p.taken} of ${p.amount}`);

  if (v.current === 0 && rest > 0) {
    const failures = critical ? 2 : 1;
    const dead = rest >= v.max || v.death.failure + failures >= 3;
    ops.push({ op: 'death', set: { stable: false, ...(dead ? { dead: true } : {}) }, failure: failures });
    notes.push(dead ? 'Dies' : `Death save failure${failures > 1 ? 's' : ''} +${failures}`);
  } else if (rest > 0) {
    toHp = Math.min(rest, v.current);
    const overflow = rest - toHp;
    const ward = (state.modifiers ?? []).find((m) => m.deathWard);
    if (toHp === v.current && ward) {
      toHp = v.current - 1;
      ops.push({ op: 'modifier', remove: ward.id });
      notes.push(`${ward.label ?? 'Death Ward'}: drops to 1 hit point instead, and ends`);
    } else if (toHp === v.current) {
      if (overflow >= v.max) {
        ops.push({ op: 'death', set: { dead: true } });
        notes.push('Dies from massive damage');
      } else {
        fell = true;
        notes.push('Drops to 0 hit points: Unconscious and Prone');
        if (state.concentration) notes.push(`Concentration on ${state.concentration.name ?? 'the spell'} ends`);
        ops.push(...fallOps(state, catalog));
      }
    }
  }
  if (toHp || toTemp) ops.unshift({ op: 'hp', damage: toHp, temp: -toTemp });
  const formEnds = !!state.form?.endsAtZeroTemp && v.temp > 0 && toTemp === v.temp;
  if (formEnds) {
    ops.push({ op: 'form', clear: true });
    const conc = String(state.concentration?.name ?? '').toLowerCase();
    if (state.form.concentration && conc === String(state.form.source ?? '').toLowerCase()) ops.push(...endConcentrationOps(state).filter((o) => o.op !== 'form' && o.op !== 'hp'));
    notes.push(`${state.form.source} ends (no temporary hit points left)`);
  }

  const concKey = state.concentration?.spellKey ?? null;
  const concSchool = concKey ? (catalog?.spells ?? []).flatMap((o) => o.spells ?? []).find((sp) => sp.key === concKey)?.school : null;
  const unbroken = (/^hunter's mark$/i.test(state.concentration?.name ?? '') && (catalog?.features ?? []).includes('relentless hunter'))
    || (concSchool === 'C' && (catalog?.features ?? []).includes('focused conjuration'));
  const dc = state.concentration && taken > 0 && !formEnds && !unbroken && !fell ? concentrationDc(taken) : null;
  return {
    ops,
    summary: { amount: Math.max(0, Math.floor(Number(amount) || 0)), taken, trait, type: (parts ? parts.map((p) => p.type).filter(Boolean).join(' / ') : type) || null, toTemp, toHp, notes, concentrationDc: dc, ...(parts ? { parts } : {}) },
  };
}

/** O que uma cura faz: sobe o HP atual até o máximo e, saindo do zero, limpa a morte. */
export function healOutcome(state, catalog, amount) {
  const v = vitals(state, catalog);
  const base = Math.max(0, Math.floor(Number(amount) || 0));
  const fortitude = base > 0 && (catalog?.features ?? []).includes('boon of fortitude') ? Math.max(0, catalog.rollData?.abilities?.con?.mod ?? 0) : 0;
  const n = base + fortitude;
  const target = Math.min(v.max, v.current + n);
  const delta = (v.max - target) - state.damage;
  const ops = [];
  if (delta !== 0) ops.push({ op: 'hp', damage: delta });
  const deathMarked = v.death.success || v.death.failure || v.death.stable || v.death.dead;
  if (n > 0 && deathMarked) ops.push({ op: 'death', reset: true });
  if (n > 0 && v.current === 0) ops.push(...wakeOps(state));
  return { ops, summary: { amount: n, healed: target - v.current, from: v.current, to: target, ...(fortitude ? { bonus: { label: 'Boon of Fortitude', value: fortitude } } : {}) } };
}

/** Volta à vida com `amount` PV (Revivify, Raise Dead): zera a morte. Null se não está morto. */
export function reviveEvent({ state, catalog, amount, label = 'Back to life', now = new Date() }) {
  const v = vitals(state, catalog);
  if (!v.death.dead) return null;
  const to = Math.max(1, Math.min(v.max, amount));
  return makeEvent('heal', { label, ops: [{ op: 'hp', damage: v.max - to - state.damage }, { op: 'death', reset: true }, ...wakeOps(state)], payload: { amount: to, healed: to - v.current, from: v.current, to } }, now);
}

/** Quem está a 0 fica estável. Null se não está morrendo. */
export function stableEvent({ state, catalog, label = 'Stable', now = new Date() }) {
  const v = vitals(state, catalog);
  if (v.current > 0 || v.death.dead || v.death.stable) return null;
  return makeEvent('deathSave', { label, ops: [{ op: 'death', set: { success: 0, failure: 0, stable: true } }], payload: { result: 'Stable' } }, now);
}

/** O temporário novo: sem somar; fica o maior, ou o novo com `replace`. */
export function tempHpOutcome(state, amount, { replace = false, catalog = null } = {}) {
  const base = Math.max(0, Math.floor(Number(amount) || 0));
  const augmented = base > 0 && (catalog?.features ?? []).includes('boon of bountiful health') ? 5 : 0;
  const n = base + augmented;
  const next = replace ? n : Math.max(state.tempHp, n);
  return {
    ops: next !== state.tempHp ? [{ op: 'hp', temp: next - state.tempHp }] : [],
    summary: { amount: n, from: state.tempHp, to: next, kept: next === state.tempHp && n !== next, ...(augmented ? { bonus: { label: 'Augmented Health', value: augmented } } : {}) },
  };
}

/** O que um teste contra a morte faz, pelo natural e pelo total. */
export function deathSaveOutcome(state, catalog, { natural, total }) {
  const v = vitals(state, catalog);
  if (natural === 20) {
    const heal = healOutcome(state, catalog, 1);
    return { ops: [...heal.ops.filter((o) => o.op !== 'death'), { op: 'death', reset: true }], result: 'Regains 1 hit point' };
  }
  const failures = natural === 1 ? 2 : total >= 10 ? 0 : 1;
  if (failures) {
    const dead = v.death.failure + failures >= 3;
    return {
      ops: [{ op: 'death', failure: failures, ...(dead ? { set: { dead: true } } : {}) }],
      result: dead ? 'Dies' : failures === 2 ? 'Two failures' : 'Failure',
    };
  }
  if (v.death.success + 1 >= 3) {
    return { ops: [{ op: 'death', set: { success: 0, failure: 0, stable: true } }], result: 'Stable' };
  }
  return { ops: [{ op: 'death', success: 1 }], result: 'Success' };
}

/** Subir o HP máximo em `amount`: o atual sobe junto; saindo do zero, limpa a morte. */
export function maxHpOutcome(state, catalog, amount) {
  const v = vitals(state, catalog);
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  const ops = n ? [{ op: 'hp', max: n }] : [];
  const deathMarked = v.death.success || v.death.failure || v.death.stable || v.death.dead;
  if (n > 0 && v.current === 0 && deathMarked) ops.push({ op: 'death', reset: true });
  if (n > 0 && v.current === 0) ops.push(...wakeOps(state));
  return { ops, summary: { amount: n, from: v.max, to: v.max + n, current: v.current + n } };
}

/**
 * O dano do painel Hurt, com o tipo opcional; com `affectMax`, o máximo cai pelo que passou do temporário.
 * @param {{ amount: number, type?: string, affectMax?: boolean }} opts
 */
export function hurtOutcome(state, catalog, { amount, type = '', parts = null, critical = false, affectMax = false, save = null, evasion = false }) {
  const out = damageOutcome(state, catalog, { amount: saveDamage(amount, save, evasion), type, parts: parts?.map((p) => ({ ...p, amount: saveDamage(p.amount, save, evasion) })), critical });
  if (save === 'saved' || save === 'failed') out.summary.notes.unshift(evasion ? `Evasion: ${save === 'saved' ? 'no damage' : 'half damage'}` : save === 'saved' ? 'Saved: half damage' : 'Failed the save');
  if (!affectMax) return out;
  const v = vitals(state, catalog);
  const { summary } = out;
  const cut = Math.min(v.max, summary.taken - summary.toTemp);
  if (cut <= 0) return out;
  const max = v.max - cut;
  const current = Math.min(v.current - summary.toHp, max);
  const ops = out.ops.filter((o) => o.op !== 'hp');
  ops.unshift({ op: 'hp', damage: (max - current) - state.damage, temp: -summary.toTemp, max: -cut });
  const notes = [...summary.notes];
  if (max === 0 && !ops.some((o) => o.op === 'death' && o.set?.dead)) {
    ops.push({ op: 'death', set: { dead: true } });
    notes.push('Dies (hit point maximum 0)');
  }
  return { ops, summary: { ...summary, notes, maxCut: cut, maxTo: max } };
}

/** O evento de uma cura. */
export function healEvent({ state, catalog, amount, label = 'Healing', now = new Date() }) {
  const { ops, summary } = healOutcome(state, catalog, amount);
  return makeEvent('heal', { label, ops, payload: summary }, now);
}

/** O evento de HP temporário. */
export function tempHpEvent({ state, catalog = null, amount, replace = false, label = 'Temporary hit points', now = new Date() }) {
  const { ops, summary } = tempHpOutcome(state, amount, { replace, catalog });
  return makeEvent('tempHp', { label, ops, payload: summary }, now);
}

/** O evento de subir o HP máximo. */
export function maxHpEvent({ state, catalog, amount, label = 'Hit point maximum', now = new Date() }) {
  const { ops, summary } = maxHpOutcome(state, catalog, amount);
  return makeEvent('maxHp', { label, ops, payload: summary }, now);
}

/** O evento do painel Hurt (o tipo é opcional; pode cortar o máximo). */
export function hurtEvent({ state, catalog, amount, type = '', parts = null, critical = false, affectMax = false, save = null, evasion = false, label = 'Damage taken', now = new Date() }) {
  const { ops, summary } = hurtOutcome(state, catalog, { amount, type, parts, critical, affectMax, save, evasion });
  return makeEvent('damage', { label, ops, payload: { ...summary, critical } }, now);
}

/** Rola o teste contra a morte (d20 puro, mais o bônus do diálogo) e monta o evento. */
export function deathSaveEvent({ state, catalog, options = {}, rng, now = new Date() }) {
  const rolls = d20Test({ parts: [...(options.applied?.parts ?? []), ...bonusParts(options)], ...d20Options(options), data: catalog.rollData, rng: rngFor(options, rng) });
  const { ops, result } = deathSaveOutcome(state, catalog, { natural: rolls.natural, total: rolls.total });
  return makeEvent('deathSave', { label: 'Death saving throw', ops, payload: { result }, rolls }, now);
}

/** Começa (com o nome do que se concentra) ou termina a concentração, com o que dependia dela. */
export function concentrationEvent({ state = null, name = null, now = new Date() }) {
  const ends = state ? endConcentrationOps(state).filter((o) => o.op === 'modifier' || o.op === 'summon' || o.op === 'form' || (o.op === 'hp' && o.temp < 0)) : [];
  return makeEvent('concentration', {
    label: name ? `Concentrating on ${name}` : 'Concentration ended',
    ops: [...ends, { op: 'concentration', value: name ? { name } : null }],
    payload: { name },
  }, now);
}

/** O save de CON para manter a concentração; a falha a termina no mesmo evento. */
export function concentrationCheckEvent({ state, catalog, dc, options = {}, rng, now = new Date() }) {
  const rolls = d20Test({
    parts: [{ label: 'Constitution save', formula: catalog.checks?.concentration?.bonus ?? 0 }, ...(options.applied?.parts ?? []), ...bonusParts(options)],
    ...d20Options(options),
    data: catalog.rollData,
    rng: rngFor(options, rng),
  });
  const kept = rolls.total >= dc;
  const name = state.concentration?.name ?? null;
  return makeEvent('concentrationCheck', {
    label: name ? `Concentration: ${name}` : 'Concentration',
    ops: kept || !state.concentration ? [] : endConcentrationOps(state),
    payload: { dc, kept, name },
    rolls,
  }, now);
}
