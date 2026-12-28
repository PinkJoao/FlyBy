// =============================================================================
// toolSkills: a perícia que costuma acompanhar uma ferramenta
// =============================================================================
// O QUE FAZ
//   A regra dá Advantage a quem é proficiente na ferramenta e numa perícia que vale para o mesmo teste. Aqui está a perícia que mais combina com
//   cada uma, para a janela de rolar oferecer a vantagem já com o nome dela.
//
// FUNÇÕES
//   toolSkillEffects(catalog, tool): as opções da janela, desligadas; [] sem uma perícia que combine.
//   isTool(name): é o nome de uma ferramenta que o mestre pode pedir. fitsOf(tool): as perícias da ferramenta.
//
// DECISÕES E ARMADILHAS
//   - Vem desligada: quem diz se a perícia vale naquele teste é o mestre.
//   - A lista é nossa, pelo uso comum de cada ferramenta; a regra não traz uma.
// -----------------------------------------------------------------------------

const FITS = {
  "thieves' tools": ['slt', 'inv'],
  "alchemist's supplies": ['arc', 'inv'],
  "brewer's supplies": ['med', 'per'],
  "calligrapher's supplies": ['his', 'arc'],
  "carpenter's tools": ['his', 'inv'],
  "cartographer's tools": ['sur', 'nat'],
  "cobbler's tools": ['his', 'inv'],
  "cook's utensils": ['sur', 'med'],
  "glassblower's tools": ['arc', 'inv'],
  "jeweler's tools": ['inv', 'arc'],
  "leatherworker's tools": ['inv', 'nat'],
  "mason's tools": ['his', 'inv'],
  "painter's supplies": ['his', 'arc'],
  "potter's tools": ['his', 'inv'],
  "smith's tools": ['his', 'inv'],
  "tinker's tools": ['inv', 'his'],
  "weaver's tools": ['inv', 'arc'],
  "woodcarver's tools": ['nat', 'arc'],
  'disguise kit': ['dec', 'prf'],
  'forgery kit': ['dec', 'inv'],
  'herbalism kit': ['med', 'nat'],
  "navigator's tools": ['sur', 'prc'],
  "poisoner's kit": ['med', 'nat'],
  'gaming set': ['ins', 'dec'],
  'musical instrument': ['prf'],
};
const GAMES = /\b(dice|cards?|chess|ante)\b|gaming set/i;
const MUSIC = /\b(lute|flute|drum|horn|lyre|viol|shawm|bagpipes|dulcimer|pan flute)\b|instrument/i;

const fitsOf = (tool) => FITS[String(tool).toLowerCase()] ?? (GAMES.test(tool) ? FITS['gaming set'] : MUSIC.test(tool) ? FITS['musical instrument'] : []);

/** O nome é de uma ferramenta? */
export const isTool = (name) => fitsOf(name ?? '').length > 0;

/** A vantagem de ser proficiente na ferramenta e na perícia. */
export function toolSkillEffects(catalog, tool, names) {
  return fitsOf(tool)
    .filter((code) => (catalog.checks?.skills ?? []).some((s) => s.skill === code && (s.prof ?? 0) >= 1))
    .slice(0, 1)
    .map((code) => ({ id: `tool:${code}`, label: `Also proficient in ${names[code] ?? code}: Advantage`, source: 'If the DM agrees that the skill fits', adv: true, defaultOn: false }));
}
