// =============================================================================
// multiattack: o que o Multiattack de um bloco manda fazer, em passos roláveis
// =============================================================================
// O QUE FAZ
//   Lê o texto da ação Multiattack de um bloco do 5etools (já lido pelo creatureStats) e devolve as
//   formas de fazê-lo: cada forma é uma lista de passos (uma ação de ataque da seção `actions` e quantas
//   vezes) mais as ações sem ataque que ele manda usar junto ("and uses Beating Wings"). A ficha do monstro
//   do mestre rola os ataques de uma vez.
//
// FUNÇÕES
//   multiattackPlan(stats): { index, options: [{ label, steps: [{ index, name, count }], uses: string[] }] } ou null.
//   attackSteps(option): os ataques da forma, um por rolagem, na ordem ({ index, name, n, of }).
//   plainText(entries): o texto da ação sem as marcas do 5etools, sem acentos, em minúsculas; fold(s): sem acentos.
//   fromPortuguese(t): um Multiataque escrito em português passado para o jeito em inglês que o leitor conhece.
//   countOf(word): "two" -> 2, "twice" -> 2, "a" -> 1, "3" -> 3.
//   stem(s): o nome sem plural e sem o que vem entre parênteses, para comparar "claws" com "Claw".
//   matchAction(phrase, candidates, kind): a ação cujo nome a frase cita (o nome mais longo vence); uma lista
//     ("bite, spear, or longbow") dá cada uma; `kind` ou uma frase genérica ('melee', 'ranged', 'weapon', '')
//     dá todas as de ataque daquele tipo.
//   clauseSteps(clause, candidates): as formas de uma frase, pelos jeitos de escrever (abaixo).
//   alternatives(sentence): as formas de uma frase, cortada no " or " que começa outra contagem.
//   mixes(actions, n): "in any combination", os jeitos de repartir os ataques entre as ações.
//   usesOf(clause, candidates): as ações sem ataque que a frase manda usar. finish(found, clause, candidates): os
//     passos achados em formas. mergeSteps(steps): os passos da mesma ação somados.
//
// DECISÕES E ARMADILHAS
//   - Medido na cópia local do 5e.tools: 2.506 blocos com Multiattack, 2.424 lidos (96,7%). Os jeitos de
//     escrever um passo: "two Claw attacks" e "a Bite attack" (2024), a lista depois de "makes three attacks:" ("one with
//     its bite and two with its claws", "one to constrict", "one beak attack"; os pedaços têm de somar o total, senão a
//     forma cai), "two attacks with its scimitar", "attacks twice with its greatclub", "uses Fire Ray twice" e "two
//     unarmed strikes". "two melee attacks" (ou "weapon", ou só "two attacks") é GENÉRICO: vira uma forma para cada
//     ação de ataque daquele tipo, e o mestre escolhe. Fora (82): "as many bite attacks as it has heads", "a number of
//     attacks equal to half this spell's level", combinações livres ("any combination of"), ações sem ataque ("uses
//     Eye Rays twice").
//   - Decide a primeira frase com passos (a segunda quando a primeira é só "can use its Frightful Presence", que vai
//     para `uses`), mais as que começam por "Alternatively" ou "Or": "It can replace one attack with a use of
//     Spellcasting" e "The second attack has disadvantage" são notas que o mestre aplica (o texto fica na prévia).
//   - Uma forma que cita uma ação sem ataque ("uses Beating Wings", "uses Evil Eye once") guarda o nome em `uses`: a
//     ficha não rola isso sozinha, só diz no card. Um passo cujo nome não casa com nenhuma ação derruba a forma
//     inteira; sem forma nenhuma o plano é null e a ficha segue com o Attack de cada ação, como antes.
//   - O mestre escreve blocos em português (o NPC próprio): a ação "Multiataque" e os jeitos "faz dois
//     ataques de Golpe", "e usa Devorar Memórias", "faz dois ataques, com o Machado ou com o Pseudópode" e "faz dois
//     ataques: um com a Mordida e um com as Garras" viram o inglês antes da leitura (fromPortuguese, só quando o texto
//     diz "faz" ou "ataque"). O sujeito sai antes: o "A" de "A réplica faz dois ataques" era lido como o "a" (um) do inglês. Os nomes se comparam sem acentos (fold), e o card mostra o nome como está no bloco.
//   - "two Bite or Claw attacks": o " or " sem contagem do lado direito não abre outra forma; a frase vira as duas
//     formas puras (duas Bite, duas Claw). "one of each" e misturas não ditas ficam de fora (o mestre rola à mão).
// -----------------------------------------------------------------------------

const COUNTS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, once: 1, twice: 2, thrice: 3 };
const COUNT = '(one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+)';
const COUNT_NC = '(?:one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+)';
const GENERIC = new Set(['', 'melee', 'ranged', 'weapon', 'melee weapon', 'ranged weapon', 'natural weapon']);

/** O texto sem acentos, em minúsculas ("Lâmina" -> "lamina"). */
const MARKS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');
const fold = (s) => String(s ?? '').normalize('NFD').replace(MARKS, '').toLowerCase();

/** O texto da ação sem as marcas do 5etools, sem acentos, em minúsculas. */
export function plainText(entries) {
  const flat = (e) => (typeof e === 'string' ? e : Array.isArray(e) ? e.map(flat).join(' ') : e?.entries ? flat(e.entries) : e?.items ? flat(e.items) : '');
  return fold(flat(entries).replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1').replace(/\s+/g, ' ').trim());
}

const PT_COUNTS = { um: 'one', uma: 'one', dois: 'two', duas: 'two', tres: 'three', quatro: 'four', cinco: 'five', seis: 'six' };
const PT_COUNT = '(um|uma|dois|duas|tres|quatro|cinco|seis)';

/** Um Multiataque escrito em português no jeito de escrever em inglês que o leitor conhece. */
export function fromPortuguese(t) {
  const n = (w) => PT_COUNTS[w] ?? w;
  return t
    .replace(/(^|[.;:] )(?:os?|as?|um|uma) [a-z' -]+? (?=faz )/g, '$1')
    .replace(new RegExp(`\\bfaz ${PT_COUNT} ataques?, com (?:o|a|seu|sua) (.+?) ou com (?:o|a|seu|sua) (.+?)(?=\\.|$)`, 'g'), (m, c, a, b) => `makes ${n(c)} ${a} or ${b} attacks`)
    .replace(new RegExp(`\\bfaz ${PT_COUNT} ataques?:`, 'g'), (m, c) => `makes ${n(c)} attacks:`)
    .replace(new RegExp(`\\b${PT_COUNT} com (?:o|a|seu|sua|os|as|seus|suas) `, 'g'), (m, c) => `${n(c)} with its `)
    .replace(new RegExp(`\\b(?:faz )?${PT_COUNT} ataques? (?:de|com (?:o|a|seu|sua)) (.+?)(?= e\\b|,|\\.|;| ou\\b|$)`, 'g'), (m, c, x) => `makes ${n(c)} ${x} attacks`)
    .replace(/\be usa (?:o|a|seu|sua)? ?/g, 'and uses ')
    .replace(/\be\b/g, 'and')
    .replace(/\bou\b/g, 'or');
}

/** "two" -> 2, "twice" -> 2, "3" -> 3. */
export function countOf(word) {
  const w = String(word ?? '').toLowerCase();
  return COUNTS[w] ?? (Number.isFinite(Number(w)) ? Number(w) : null);
}

const MAX_MIXES = 8;

/** O nome sem plural e sem o que vem entre parênteses ("Claws (Hybrid Form Only)" -> "claw"). */
export function stem(s) {
  return fold(s).replace(/[{]@\w+[^}]*[}]/g, '').replace(/\([^)]*\)/g, '').replace(/[^a-z' -]/g, ' ')
    .split(/\s+/).filter(Boolean).map((w) => w.replace(/(?:es|s)$/, (m, i, all) => (all.length > 3 ? '' : m))).join(' ');
}

/** As ações que a frase cita; genérica, todas as de ataque do tipo pedido; uma lista ("bite, spear, or longbow"), cada uma. */
export function matchAction(phrase, candidates, kind = null) {
  const p = stem(phrase.replace(/^(?:its|his|her|their|a|an)\s+/, ''));
  if (GENERIC.has(p) || kind != null) {
    const k = kind ?? p;
    return candidates.filter((c) => c.attack && (!/melee/.test(k) || c.attack.kind !== 'ranged') && (!/ranged/.test(k) || c.attack.kind !== 'melee'));
  }
  const parts = phrase.toLowerCase().split(/,? or |, /).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) {
    const each = parts.map((x) => matchAction(x, candidates));
    if (each.every((x) => x.length === 1)) return [...new Set(each.flat())];
  }
  const byLength = [...candidates].sort((a, b) => b.stem.length - a.stem.length);
  const hit = byLength.find((c) => c.stem === p) ?? byLength.find((c) => c.stem && (p.endsWith(` ${c.stem}`) || p.startsWith(`${c.stem} `) || c.stem.endsWith(` ${p}`)));
  return hit ? [hit] : [];
}

/** As formas de uma frase: cortada no " or " cujo lado direito começa outra contagem. */
export function alternatives(sentence) {
  return sentence.split(new RegExp(`,? or (?=(?:it |he |she |they |the [a-z]+ )?(?:makes |uses |attacks )?${COUNT_NC}\\b)|,? or (?=(?:it |he |she |they )?makes )`)).map((s) => s.trim()).filter(Boolean);
}

/** Os passos de uma forma (listas de passos possíveis: uma frase genérica abre várias). */
export function clauseSteps(clause, candidates) {
  const found = [];
  const push = (at, count, phrase, kind = null) => {
    const n = countOf(count);
    if (!n) return;
    found.push({ at, n, actions: matchAction(phrase, candidates, kind), phrase });
  };
  const END = `(?= and\\b|,|\\.|;|:| or\\b|$)`;
  const WITH = `with (?:its|his|her|their|a|an) ([a-z' -]+?)${END}`;
  const lead = clause.match(new RegExp(`(?:makes ${COUNT} (?:melee |ranged |weapon )*attacks?|attacks ${COUNT} times)[:.,]? (.*)$`));
  if (lead && /^(?:one|two|three|four|five|six|once|twice|thrice|[0-9]+) /.test(lead[3])) {
    const total = countOf(lead[1] ?? lead[2]);
    for (const piece of lead[3].replace(/\.$/, '').split(/,? and |, /)) {
      const m = piece.match(/^(one|two|three|four|five|six|once|twice|thrice|[0-9]+) (?:(?:attack|attacks) )?(?:with (?:its|his|her|their|a|an) |to |using (?:its )?)?([a-z' -]+?)(?: attacks?)?$/);
      if (!m) return [];
      push(found.length, m[1], m[2]);
    }
    if (found.reduce((n, x) => n + x.n, 0) !== total) return [];
    return finish(found, clause, candidates);
  }
  for (const m of clause.matchAll(new RegExp(`${COUNT} ((?:melee |ranged )?weapon |melee |ranged |natural weapon )?(?:attacks? )?${WITH}`, 'g'))) push(m.index, m[1], m[3]);
  for (const m of clause.matchAll(new RegExp(`attacks (once|twice|thrice|[a-z0-9]+ times) ${WITH}`, 'g'))) push(m.index, m[1].replace(' times', ''), m[2]);
  for (const m of clause.matchAll(new RegExp(`uses (?:its |his |her |their )?([a-z' -]+?) (once|twice|thrice)${END}`, 'g'))) {
    if (matchAction(m[1], candidates).some((a) => a.attack)) push(m.index, m[2], m[1]);
  }
  if (!found.length) {
    for (const m of clause.matchAll(new RegExp(`(one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+|\\ba|\\ban) ([a-z' ,-]*?)(attacks?|strikes?)\\b`, 'g'))) {
      const phrase = `${m[2].trim()}${/^strike/.test(m[3]) ? ' strike' : ''}`.trim();
      if (/\b(?:with|of|only|which|other)\b/.test(phrase)) continue;
      push(m.index, m[1], phrase);
    }
  }
  return finish(found, clause, candidates);
}

/** As ações sem ataque que a frase manda usar ("and uses Beating Wings", "can use its Frightful Presence"). */
function usesOf(clause, candidates) {
  return [...clause.matchAll(/\b(?:can )?uses? (?:its |his |her |their )?([a-z' -]+?)(?: once| twice)?(?= and\b|,|\.|;| or\b| if\b|$)/g)]
    .map((m) => candidates.find((c) => !c.attack && (c.stem === stem(m[1]) || stem(m[1]).startsWith(c.stem))))
    .filter(Boolean).map((c) => c.name);
}

/** "in any combination": cada jeito de repartir `n` ataques entre as ações; se são jeitos demais, só os de uma ação. */
function mixes(actions, n) {
  const all = (list, left) => (list.length === 1 ? [[left]] : Array.from({ length: left + 1 }, (_, i) => left - i).flatMap((k) => all(list.slice(1), left - k).map((rest) => [k, ...rest])));
  const ways = all(actions, n).map((counts) => counts.map((count, i) => ({ index: actions[i].index, name: actions[i].name, count })).filter((s) => s.count));
  return ways.length > MAX_MIXES ? ways.filter((w) => w.length === 1) : ways;
}

/** Junta os passos achados em formas; um passo sem ação derruba a forma, um genérico abre uma por ação. */
function finish(found, clause, candidates) {
  if (!found.length || found.some((f) => !f.actions.length)) return [];
  const uses = usesOf(clause, candidates);
  let forms = [[]];
  for (const f of found.sort((a, b) => a.at - b.at)) {
    const ways = /\bin any combination\b/.test(clause) ? mixes(f.actions, f.n) : f.actions.map((a) => [{ index: a.index, name: a.name, count: f.n }]);
    forms = forms.flatMap((steps) => ways.map((way) => [...steps, ...way]));
  }
  return forms.map((steps) => ({ steps, uses }));
}

/** O plano do Multiattack de um bloco (ou null sem Multiattack, ou sem forma que a ficha saiba rolar). */
export function multiattackPlan(stats) {
  const actions = stats?.actions ?? [];
  const index = actions.findIndex((a) => /^multi-?at+a(?:ck|que)/i.test(fold(a.name)));
  if (index === -1) return null;
  const candidates = actions.map((a, i) => ({ ...a, index: i, name: String(a.name).replace(/[{]@\w+[^}]*[}]/g, '').replace(/\s*\([^)]*\)\s*$/, '').trim(), stem: stem(a.name) }))
    .filter((a) => a.index !== index && (a.attack || a.damage?.length || a.save));
  const raw = plainText(actions[index].text);
  const sentences = (/\b(?:faz|ataques?)\b/.test(raw) ? fromPortuguese(raw) : raw).split(/(?<=\.)\s+/);
  const usable = (i) => sentences[i] && clauseSteps(sentences[i], candidates).length;
  const lead = usable(0) || !usable(1) ? 0 : 1;
  const kept = sentences.filter((x, i) => i === lead || (i > lead && /^(alternatively|or)\b/.test(x)));
  const before = lead ? sentences[0] : '';
  const options = [];
  const seen = new Set();
  for (const clause of kept.flatMap(alternatives)) {
    for (const form of clauseSteps(clause, candidates)) {
      const steps = mergeSteps(form.steps).filter((s) => candidates.find((c) => c.index === s.index)?.attack);
      if (!steps.length) continue;
      const key = JSON.stringify(steps);
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ label: steps.map((s) => `${s.count > 1 ? `${s.count} × ` : ''}${s.name}`).join(' + '), steps, uses: [...new Set([...usesOf(before, candidates), ...form.uses])] });
    }
  }
  return options.length ? { index, options } : null;
}

/** Junta os passos da mesma ação ("one with its claws and one with its claws"). */
function mergeSteps(steps) {
  const out = [];
  for (const s of steps) {
    const same = out.find((o) => o.index === s.index);
    if (same) same.count += s.count;
    else out.push({ ...s });
  }
  return out;
}

/** Os ataques de uma forma, um por rolagem, na ordem do texto. */
export function attackSteps(option) {
  const total = option.steps.reduce((s, x) => s + x.count, 0);
  const out = [];
  for (const s of option.steps) for (let i = 0; i < s.count; i += 1) out.push({ index: s.index, name: s.name, n: out.length + 1, of: total });
  return out;
}
