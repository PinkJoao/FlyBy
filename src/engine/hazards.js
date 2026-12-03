// =============================================================================
// hazards: os números de uma armadilha ou de um perigo lidos do texto (DDL-0400)
// =============================================================================
// O QUE FAZ
//   Lê de uma entrada do `trapshazards.json` o que a seção Hazards da cena do mestre usa: a CD para notar (Spot), a CD
//   para desarmar (Disarm), a salvaguarda de quem é pego e o dano, pelas tags do próprio texto ({@dc}, {@skill},
//   {@item}, {@damage}). O resultado preenche o perigo quando o mestre o põe na cena; ele edita o que quiser depois.
//
// FUNÇÕES
//   hazardRules(raw): `{ kind, spot, disarm, save, damage }` (`spot` e `disarm` são `{ skill, dc }`, `save` é
//     `{ ability, dc }`, `damage` é `[{ formula, type }]`; o que o texto não diz fica null ou vazio).
//   sectionsOf(entries): os textos da entrada por seção (o nome da seção, o texto puro com as tags).
//   ABILITIES: os seis atributos pelo nome, como o texto os escreve.
//   text(e): o texto puro de uma entrada (com as tags). checksIn(s): os testes `{ skill, dc }` de um texto, na ordem.
//
// DECISÕES E ARMADILHAS
//   - Medido nos 84 do arquivo: 42 têm salvaguarda, 36 têm dano, 24 têm algum teste; nenhum tem {@hit}, então o
//     gatilho rola só o dano e a salvaguarda vai aos jogadores como pedido (o jogador rola a dele, DDL-0364).
//   - Spot é o primeiro teste de Perception ou Investigation; Disarm é o primeiro outro teste (perícia ou ferramenta)
//     fora de Arcana (que só identifica, como no Fire-Casting Statue), e com uma seção "Detect and Disarm" só ela
//     conta para o Disarm (o Athletics do Falling Net, que solta da rede, fica no texto de cima).
//   - As seções "At Higher Levels" (o dano e a CD de outros níveis; o mestre ajusta à mão) e "Set the Trap" (armar, não
//     desarmar) ficam fora. Só armadilha tem Disarm: o Athletics do Falling (perigo) é para não cair, não para desarmar.
//   - Nas armadilhas de 2024 desarmar quase nunca pede teste ("the trip wire can be easily cut", uma Iron Spike na
//     placa): sem teste, `disarm` fica null e o botão Disarm da cena marca na hora.
//   - O dano é o da forma "N ({@damage XdY}) Tipo damage" ou "{@damage XdY} tipo damage"; o tipo vai em minúsculas,
//     como o resto da cena.
// -----------------------------------------------------------------------------

export const ABILITIES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

const SPOT_SKILLS = ['Perception', 'Investigation'];
const NOT_DISARM = ['Perception', 'Investigation', 'Arcana'];

const text = (e) => {
  if (typeof e === 'string') return e;
  if (Array.isArray(e)) return e.map(text).join(' ');
  if (e && typeof e === 'object') return [text(e.entries ?? []), text(e.items ?? []), text(e.entry ?? '')].join(' ');
  return '';
};

/** Os textos da entrada por seção: `[{ name, text }]`, a primeira sem nome. */
export function sectionsOf(entries) {
  const out = [{ name: '', text: '' }];
  for (const e of entries ?? []) {
    if (e && typeof e === 'object' && !Array.isArray(e) && e.name) out.push({ name: e.name, text: text(e) });
    else out[0].text += ` ${text(e)}`;
  }
  return out;
}

const checksIn = (s) => [...s.matchAll(/\{@dc (\d+)\} \w+ \(\{@(?:skill|item) ([^}|]+)[^}]*\}\)/g)].map((m) => ({ skill: m[2].trim(), dc: Number(m[1]) }));

/**
 * Os números de uma armadilha ou de um perigo do `trapshazards.json`.
 * @param {object} raw
 * @returns {{ kind: 'trap'|'hazard', spot: { skill: string, dc: number }|null, disarm: { skill: string, dc: number }|null,
 *   save: { ability: string, dc: number }|null, damage: { formula: string, type: string }[] }}
 */
export function hazardRules(raw) {
  const kind = raw?.trapHazType === 'TRP' || raw?.__kind === 'Trap' ? 'trap' : 'hazard';
  const sections = sectionsOf(raw?.entries).filter((s) => !/higher levels|set the trap/i.test(s.name));
  const all = sections.map((s) => s.text).join(' ');
  const detect = sections.find((s) => /detect|disarm/i.test(s.name));
  const checks = checksIn(all);
  const spot = checks.find((c) => SPOT_SKILLS.includes(c.skill)) ?? null;
  const disarm = kind === 'trap' ? (checksIn(detect ? detect.text : all).find((c) => !NOT_DISARM.includes(c.skill)) ?? null) : null;
  const s = all.match(/\{@dc (\d+)\} (\w+) saving throw/);
  const save = s && ABILITIES.includes(s[2]) ? { ability: s[2], dc: Number(s[1]) } : null;
  const damage = [...all.matchAll(/\{@damage ([^}|]+)[^}]*\}\)? (\w+) damage/g)].map((m) => ({ formula: m[1].trim(), type: m[2].toLowerCase() }));
  return { kind, spot, disarm, save, damage };
}
