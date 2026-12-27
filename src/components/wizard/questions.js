// =============================================================================
// questions: as escolhas de uma parada viram perguntas, uma por página
// =============================================================================
// O QUE FAZ
//   Uma espécie, um background ou uma classe pedem várias escolhas, e algumas abrem outras (o talento que traz magias). Aqui tudo isso
//   vira uma lista reta de perguntas, cada uma com o título, a frase, o que falta e a ajuda.
//
// FUNÇÕES
//   said, labelOf, categories, isStyle, isOrigin, isCantrip: o que a escolha é, para o texto dela.
//   nounOf(choice, n): o nome do que se escolhe, no número certo.
//   askingOf(choice, by): { title, lead, name, help }: como o guia pergunta. `by` é quem dá a escolha ("Being a Fighter").
//   leftOf(choice, entry): quantas faltam nela, sem contar o que ela abre.
//   needOf(q): o que o botão principal diz enquanto a página não fecha.
//   questionsOf(choices, bag, onChange, opts): as perguntas, as que uma opção abre logo depois dela.
//
// DECISÕES E ARMADILHAS
//   - A escolha aberta por outra tem o próprio saco (`sub`) dentro do da mãe: `onChange` dela regrava a mãe inteira.
//   - `whatIf` de uma escolha de dentro só serve ao "On your sheet" do seletor, e ele simula pelo saco da mãe.
//   - `leftOf` olha só a própria página: o botão principal leva ao que falta AQUI, e a parada só fecha com tudo (createGuideContext).
//   - Os títulos por nome de feature cobrem as do SRD; as outras usam o rótulo da escolha, que é o nome da feature.
// -----------------------------------------------------------------------------

import { parseChoices } from '../../engine/choices';
import { subKeyOf, withTargetOptions } from '../../engine/optionTargets';
import { resolveFeat, resolveOptionalFeature } from '../../engine/resolve';
import { withReplaced } from '../../engine/whatIf';
import { totalLevel } from '../../schema/character';
import { featSubChoices } from './createGuideContext';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const NOUN = { skill: 'skill', expertise: 'skill', tool: 'tool', language: 'language', weapon: 'weapon', weaponProf: 'weapon', feat: 'feat', spell: 'spell', cantripTarget: 'cantrip', plan: 'plan', optionalfeature: 'option', featureoption: 'option', ability: 'ability', mixed: 'skill or tool' };
const BY_NAME = {
  'divine order': ['How do you serve?', 'Out front, or deep in the books.', 'A Cleric can stand in the front line, or know more magic and lore.'],
  'primal order': ['What kind of Druid are you?', 'Out front, or deep in the magic.', 'A Druid can stand in the front line, or know more magic and lore.'],
  "hunter's prey": ['How do you hunt?', 'One big target, or many small ones.', 'It decides when you deal more damage. You can swap it after a rest.'],
  'eldritch invocations': ['What did your patron teach you?', null, 'Invocations are secrets that are always with you. You can trade one each time you level up.'],
  metamagic: ['How do you bend your spells?', null, 'Metamagic changes a spell as you cast it, and costs Sorcery Points.'],
};

const said = (n) => NUMBER[n] ?? String(n);
const labelOf = (choice) => String(choice.label ?? '').replace(/^Level\s+\d+\s*-\s*/i, '').trim();
const categories = (choice) => [choice.pool?.category ?? []].flat();
const isStyle = (choice) => categories(choice).some((c) => c.startsWith('FS'));
const isOrigin = (choice) => choice.kind === 'feat' && categories(choice).every((c) => ['O', 'D', 'DG'].includes(c));
const isCantrip = (choice) => /level=0(\||$)/.test(choice.pool?.filter ?? '');

/** O nome do que se escolhe, no singular ou no plural. */
export function nounOf(choice, n = 1) {
  const noun = isStyle(choice) ? 'fighting style' : isOrigin(choice) ? 'talent' : choice.kind === 'spell' && isCantrip(choice) ? 'cantrip' : NOUN[choice.kind] ?? 'option';
  if (n === 1) return noun;
  return noun === 'ability' ? 'abilities' : noun === 'skill or tool' ? 'skills or tools' : `${noun}s`;
}

/** Como o guia pergunta esta escolha. */
export function askingOf(choice, by = 'This') {
  const n = choice.count ?? 1;
  const gives = `${by} gives you ${said(n)} ${nounOf(choice, n)} of your choice.`;
  const label = labelOf(choice);
  const ask = (title, lead, name, help) => ({ title, lead, name, help });
  const known = BY_NAME[label.toLowerCase()];
  if (known) return ask(known[0], known[1] ?? `Pick ${said(n)}.`, label, known[2]);
  switch (choice.kind) {
    case 'skill': return ask('What are you good at?', gives, 'Skills', 'When you roll for a skill you know, you add your proficiency bonus: +2 at level 1. You can still try the others, without it.');
    case 'expertise': return ask('What are you best at?', `Pick ${said(n)}. Your bonus counts twice there.`, 'Expertise', 'Expertise doubles your proficiency bonus in a skill you already know.');
    case 'mixed': return ask('What else did you learn?', gives, label, 'A skill or a tool you know adds your proficiency bonus to its rolls.');
    case 'tool': return ask('Which tools do you know?'.replace('tools', n === 1 ? 'tool' : 'tools'), gives, 'Tools', 'When you use a tool you know, you add your proficiency bonus. Some of them also make things.');
    case 'language': return ask('What do you speak?', gives, 'Languages', 'You already speak Common, the language most people share. One more opens doors, and lets you listen in.');
    case 'weapon': return ask('Which weapons are yours?', `Pick ${said(n)}. The ones in your bag come first.`, 'Weapons', 'Each weapon has a trick of its own, like knocking someone down. You can use it with the weapons you pick here, and swap them after a long rest.');
    case 'weaponProf': return ask('Which weapon did you learn?', gives, 'Weapons', 'You add your proficiency bonus when you attack with a weapon you know.');
    case 'optionalfeature': return ask(label, `Pick ${said(n)}.`, label, 'Each one is a small power that stays with you.');
    case 'featureoption': return ask(label, `Pick ${said(n)}.`, label, 'It stays with you. The sheet lets you change it later.');
    case 'plan': return ask('What can you build?', `Pick ${said(n)}.`, 'Plans', 'You turn a plan into a real magic item after a long rest.');
    case 'spell': return ask(isCantrip(choice) ? 'Which cantrips do you know?'.replace('cantrips', n === 1 ? 'cantrip' : 'cantrips') : 'Which spells do you know?'.replace('spells', n === 1 ? 'spell' : 'spells'), gives, isCantrip(choice) ? 'Cantrips' : 'Spells', isCantrip(choice) ? 'A cantrip is a spell you cast as often as you like.' : 'It comes on top of the magic your class gives you.');
    case 'cantripTarget': return ask('Which cantrip gets better?', 'One you already know.', label, 'The power works with this cantrip only.');
    case 'size': return ask('How tall are you?', 'It changes how you look more than how you play.', 'Size', 'A Small character hides behind bigger people and squeezes through narrow places. Heavy weapons are harder for them.');
    case 'dcAbility': case 'spellAbility': return ask('What powers this magic?', 'The highest number works best.', 'Magic', 'You add this ability when you attack with these spells, and it makes them harder to resist.');
    case 'spellSet': return ask('Where does your magic come from?', 'It decides the spells you can pick.', 'Magic', 'Each kind of magic has a list of spells of its own.');
    case 'ability': return ask('What got better?', 'It raises your scores for good.', 'Scores', 'An even score is what changes the small number you add to your rolls. No score goes over 20 this way.');
    case 'resist': case 'immune': case 'damageType': return ask('What can you shrug off?', 'You take half the damage of this kind.', label, 'Resistance cuts that kind of damage in half, always.');
    case 'feat':
      if (isStyle(choice)) return ask('How do you fight?', 'One style, on all the time.', 'Fighting style', 'A fighting style is a small bonus that never runs out.');
      if (isOrigin(choice)) return ask('What is your talent?', 'A small gift, on top of your class.', 'Talent', 'An origin feat is a bonus that stays with you. Your past gives you one, and some species give one more.');
      return ask('What did you learn?', 'A feat, or higher scores.', 'Feat', 'At some levels you raise your scores, or take a feat that lets you do something new.');
    default: return ask(label, `Pick ${said(n)}.`, label, 'It stays with you. The sheet lets you change it later.');
  }
}

/** Quantas faltam nesta escolha. */
export function leftOf(choice, entry) {
  const picks = entry?.picks?.length ?? 0;
  if (choice.pool?.type !== 'ability') return Math.max(0, (choice.count ?? 1) - picks);
  const alts = choice.pool.alternatives ?? [];
  const alt = entry?.alt ?? (alts.length === 1 ? 0 : null);
  return alt == null ? 1 : Math.max(0, (alts[alt]?.count ?? 1) - picks);
}

/** O que o botão principal diz enquanto a página não fecha, ou null. */
export function needOf({ choice, left }) {
  if (!left) return null;
  if (left > 1) return `Choose ${left} ${nounOf(choice, left)}`;
  if ((choice.count ?? 1) > 1) return `Choose one more ${nounOf(choice)}`;
  const noun = nounOf(choice);
  return `Choose ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
}

/**
 * As perguntas de uma lista de escolhas.
 * @param {object[]} choices
 * @param {object} bag
 * @param {(bag: object) => void} onChange
 * @param {{ db: object, character: object, by?: string|((choice: object) => string), path?: string, whatIf?: Function }} opts
 */
export function questionsOf(choices, bag, onChange, { db, character, by = 'This', path = '', whatIf = null }) {
  const level = totalLevel(character);
  const simulate = whatIf ?? ((next) => withReplaced(character, bag, next));
  return (choices ?? []).flatMap((choice) => {
    const entry = bag?.[choice.id];
    const picks = entry?.picks ?? [];
    const from = typeof by === 'function' ? by(choice) : by;
    const left = leftOf(choice, entry);
    const mine = { id: `${path}${choice.id}`, choice, bag: bag ?? {}, onChange, whatIf: simulate, left, ...askingOf(choice, from) };
    const inside = (key, name, list) => {
      const put = (sub) => ({ ...(bag ?? {}), [choice.id]: { ...entry, sub: { ...(entry?.sub ?? {}), [key]: sub } } });
      return questionsOf(list, entry?.sub?.[key] ?? {}, (sub) => onChange(put(sub)), { db, character, by: name, path: `${path}${choice.id}/${key}/`, whatIf: (sub) => simulate(put(sub)) });
    };
    const open = picks.flatMap((id, i) => {
      if (choice.kind === 'feat') return inside(id, id.split('|')[0], featSubChoices(resolveFeat(db, id), level, entry?.sub?.[id] ?? {}));
      if (choice.kind !== 'optionalfeature') return [];
      const raw = resolveOptionalFeature(db, id);
      if (!raw) return [];
      const key = subKeyOf(picks, i);
      const taken = picks.flatMap((p, j) => (j !== i && p === id ? entry?.sub?.[subKeyOf(picks, j)]?.cantripTarget?.picks ?? [] : []));
      return inside(key, id.split('|')[0], withTargetOptions(parseChoices(raw, { level, bag: entry?.sub?.[key] ?? null }), { character, db, taken }));
    });
    return [mine, ...open];
  });
}
