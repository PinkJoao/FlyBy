// =============================================================================
// spellAbout: o que cada característica de uma magia quer dizer
// =============================================================================
// O QUE FAZ
//   Explica cada característica (tempo de conjuração, alcance, componentes, materiais, duração, ataque, salvaguarda, nível, escola) em três partes: o que
//   ela diz NESTA magia, como a regra funciona, e o que ela mostra na mesa, para interpretar.
//
// FUNÇÕES
//   spellFacts(spell): as características, na ordem de leitura: { label, value, about, parts?, highlight? }. `parts` são os componentes, cada um com o seu
//     `about`; um `about` é uma entrada de regra ({ type, name, entries }), como as do glossário.
//   levelAbout(spell), schoolAbout(spell): os da linha do nome.
//   componentNames(spell): "Verbal, Somatic, Material". durationLabel(spell): "Instantaneous", "Concentration, up to 1 minute". triggerOf(spell): o que dispara uma reação.
//   Por dentro: part(name, entries): um bloco com título. about(name, entries): a entrada. timeOf(t), lasting(d): um tempo e uma duração por extenso.
//     castingAbout, rangeAbout, componentsAbout, verbalAbout, somaticAbout, materialAbout, royaltyAbout, durationAbout, attackAbout, saveAbout (spell): os textos.
//
// DECISÕES E ARMADILHAS
//   - O texto é do app: os livros explicam isto num capítulo, não em verbetes, e o glossário da fonte não tem o que abrir. A regra é a do SRD 5.2 (2024).
//   - "At the table" é sugestão de interpretação, não regra: diz "try", nunca o que o livro não diz (quem percebe a magia é o mestre que decide).
//   - Ritual e Concentration seguem com o verbete da própria fonte (common/metaRule), que existe.
//   - Uma magia pode ter dois tempos (Plant Growth) ou duas durações (Mold Earth): os dois aparecem, com "or".
// -----------------------------------------------------------------------------

import { castingTimeLabel, isConcentration, isRitual, materialText, rangeLabel, saveOrAttack, schoolName, spellLevelLabel } from './spells';

const part = (name, ...entries) => ({ type: 'entries', name, entries: entries.filter(Boolean) });
const about = (name, ...entries) => ({ type: 'spellPart', name, entries: entries.filter(Boolean) });
const SELF = 'In this spell';
const RULE = 'How it works';
const TABLE = 'At the table';

const SCHOOLS = {
  Abjuration: ['It protects: it blocks, wards, banishes or undoes other magic.', 'Lines of light closing like a lock, a shield that rings when something hits it.'],
  Conjuration: ['It brings things from elsewhere, or moves creatures and objects through space.', 'A smell of another place, air rushing in to fill a gap, something that was not there a moment ago.'],
  Divination: ['It reveals: secrets, distant places, glimpses of what may come.', 'Eyes that stop seeing the room, a voice that is not quite yours, an answer you did not expect.'],
  Enchantment: ['It works on the mind: it charms, commands or calms.', 'A softer voice, a gaze held a little too long. The target often believes the idea was its own.'],
  Evocation: ['It channels raw energy: fire, lightning, cold, and also healing light.', 'Loud, bright and hard to miss. Say what color it is and what it leaves behind.'],
  Illusion: ['It fools the senses or the mind.', 'The best ones have one detail too many, or one missing. Decide which, and let others find it.'],
  Necromancy: ['It works on life and death, for better or worse.', 'Warmth leaving the room, a whisper, colors going grey. How your character feels about it says a lot.'],
  Transmutation: ['It changes what a creature or an object is.', 'Wood that bends like cloth, skin that turns to bark. Describe the change halfway through.'],
};

const AMOUNT = { action: 'an action', bonus: 'a Bonus Action', reaction: 'a Reaction' };

/** "Verbal, Somatic, Material". */
export function componentNames(spell) {
  const c = spell?.components ?? {};
  return [c.v && 'Verbal', c.s && 'Somatic', c.m && 'Material', c.r && 'Royalty'].filter(Boolean).join(', ');
}

/** O que dispara uma magia de reação, ou null. */
export function triggerOf(spell) {
  const text = spell?.time?.find((t) => t.unit === 'reaction')?.condition;
  return text ? text.replace(/^(which you take|which is taken|taken) /i, '').replace(/[.\s]+$/, '') : null;
}

const timeOf = (t) => castingTimeLabel({ time: [t] });

const lasting = (d) => {
  if (!d) return '';
  if (d.type === 'instant') return 'Instantaneous';
  if (d.type === 'permanent') return `Until dispelled${d.ends?.includes('trigger') ? ' or triggered' : ''}`;
  if (d.type === 'special') return 'Special';
  if (d.type === 'timed' && d.duration) {
    const n = d.duration.amount ?? 1;
    return `${n} ${d.duration.type ?? ''}${n > 1 ? 's' : ''}`;
  }
  return d.type ?? '';
};

/** O rótulo da duração. */
export function durationLabel(spell) {
  const [d, ...rest] = spell?.duration ?? [];
  if (!d) return '';
  const first = d.concentration ? `Concentration, up to ${lasting(d)}` : lasting(d);
  return [first, ...rest.map(lasting)].filter(Boolean).join(' or ');
}

/** O nível: a força da magia e o espaço que ela gasta. */
export function levelAbout(spell) {
  if (spell.level === 0) {
    return about('Cantrip', part(RULE, 'A cantrip is magic you know by heart. Cast it as often as you like: it never uses a spell slot.', 'The ones that deal damage grow as your character gains levels.'),
      part(TABLE, 'This is the magic your character does without thinking. Use it for small things too, and let people get used to seeing it.'));
  }
  const more = spell.entriesHigherLevel?.length;
  return about(`${spellLevelLabel(spell.level)} spell`, part(RULE, `A spell level, from 1 to 9, says how strong the magic is. It is not your character level. This one uses a spell slot of level ${spell.level}${spell.level < 9 ? ' or higher' : ''}.`,
    more ? 'It does more in a higher slot. The rule text says how.' : 'A higher slot works too, but it adds nothing unless the rule text says so.'),
  part(TABLE, spell.level >= 6 ? 'Few people alive have seen magic like this. Give it a moment before you roll.' : 'A slot is effort. Your character can look a little more tired with each one.'));
}

/** A escola: o tipo de magia. */
export function schoolAbout(spell) {
  const name = schoolName(spell.school);
  const [what, looks] = SCHOOLS[name] ?? ['It is a kind of magic of its own.', null];
  return about(name, what, part(RULE, 'Every spell belongs to a school of magic. The school does nothing by itself, but some features look at it, like a Wizard who studies one school.'), looks && part(TABLE, looks));
}

/** O tempo de conjuração. */
function castingAbout(spell) {
  const here = (spell.time ?? []).map((t) => {
    const note = t.note ? `${t.note}: ` : '';
    if (t.unit === 'action') return `${note}You use your {@variantrule Action|XPHB} for the turn, the one called {@action Magic|XPHB}.`;
    if (t.unit === 'bonus') return `${note}You use your {@variantrule Bonus Action|XPHB}, so your action is still free for something else.`;
    if (t.unit === 'reaction') return `${note}You use your {@variantrule Reaction|XPHB}, even on another creature's turn${triggerOf(spell) ? `. You can do it ${/^(when|in response)/i.test(triggerOf(spell)) ? '' : 'at this moment: '}${triggerOf(spell)}` : ''}.`;
    return `${note}It takes ${timeOf(t)}. On each of your turns until then, you take the {@action Magic|XPHB} action and keep {@status Concentration|XPHB}. If that breaks, the spell fails, but you do not lose the slot.`;
  });
  const slow = (spell.time ?? []).some((t) => !AMOUNT[t.unit]);
  return about('Casting Time', 'How long it takes to cast the spell, and what it costs you on your turn.', part(SELF, ...here, isRitual(spell) && 'As a {@variantrule Ritual|XPHB}, it takes 10 minutes longer and spends no spell slot.'),
    part(RULE, 'You can spend only one spell slot on casting in the same turn. A cantrip does not count.'),
    part(TABLE, slow ? 'There is time to set a scene: drawing a circle, lighting candles, asking the others to keep watch.' : 'It is over in a breath. One gesture and one word are enough to describe it.'));
}

/** O alcance. */
function rangeAbout(spell) {
  const { type, distance: d = {} } = spell.range ?? {};
  const shape = type && type !== 'point' && type !== 'special' ? type : null;
  const far = d.type === 'feet' ? `${d.amount} feet` : d.type === 'miles' ? `${d.amount} ${d.amount === 1 ? 'mile' : 'miles'}` : null;
  const here = shape ? `The magic starts on you and spreads from there${far ? `, reaching ${far}` : ''}.`
    : d.type === 'self' ? 'The magic is cast on you, or starts from you.'
      : d.type === 'touch' ? 'You need to touch the target, so it must be within your {@variantrule Reach|XPHB}, usually 5 feet.'
        : d.type === 'sight' ? 'It reaches as far as you can see.'
          : d.type === 'unlimited' ? 'Distance does not matter.'
            : far ? `The target, or the point where the magic starts, can be up to ${far} from you.${d.type === 'feet' && d.amount >= 10 ? ` On a grid, that is ${Math.floor(d.amount / 5)} squares.` : ''}`
              : 'The rule text says where it reaches.';
  return about('Range', 'How far from you the magic can begin.', part(SELF, here),
    part(RULE, 'Something solid in between can stop it: you need a clear path to the target, with no total {@variantrule Cover|XPHB} in the way.', 'An area can go past the range. What has to be within it is the point where the area starts.'),
    part(TABLE, d.type === 'touch' ? 'Touch says a lot: a hand on a shoulder, two fingers on a forehead, a slap.' : d.type === 'self' ? 'Say what the others see change in you.' : 'Say how it crosses the distance: a streak of light, a whisper, or nothing at all until it lands.'));
}

/** Falar a magia. */
function verbalAbout() {
  return about('Verbal', 'You say words of power out loud.',
    part(RULE, 'You use a normal speaking voice. If you are gagged, or inside an area of magical silence, you cannot cast the spell.'),
    part(TABLE, 'People near you can hear it, so it is hard to do in secret: the DM decides who notices.', 'Try words of your own. A Cleric may pray, a Bard may sing one line, a Wizard may mutter a formula, a Warlock may repeat a name.'));
}

/** Os gestos. */
function somaticAbout(spell) {
  return about('Somatic', 'You make gestures: a sweep of the arm, or fingers moving in a precise pattern.',
    part(RULE, 'You need at least one free hand. With both hands full or tied, you cannot cast the spell.', spell.components?.m && 'This spell also has a material. The hand that holds it can make the gestures.'),
    part(TABLE, 'Anyone looking at you can see it. Pick a style and keep it: wide and proud, small and quick, or a habit from whoever taught you.'));
}

/** O material. */
function materialAbout(spell, name = 'Material') {
  const m = spell.components?.m;
  const text = materialText(spell);
  const cost = typeof m === 'object' && !!m?.cost;
  const used = typeof m === 'object' ? m?.consume : null;
  return about(name, 'You hold something that helps the magic happen.',
    part(SELF, text && `You need ${text}.`,
      used === 'optional' ? 'The spell may use it up. The rule text says when.' : used ? 'The spell uses it up, so you need another one for the next time.' : null,
      cost ? 'It has a price, so you need the real thing. A pouch or a focus does not replace it.' : used ? `${used === 'optional' ? 'When' : 'Because'} it is used up, a pouch or a focus does not replace it.` : 'It has no price and is not used up, so you do not have to look for it: a {@item Component Pouch|XPHB}, or a {@variantrule Spellcasting Focus|XPHB} your class can use, takes its place.'),
    part(RULE, 'You need a hand free to reach it. It can be the same hand that makes the gestures.'),
    part(TABLE, 'The material hints at what the spell does, and sometimes it is a joke. Show it: a pinch of dust thrown in the air, or a staff that glows where your hand holds it.'));
}

/** O pagamento de quem usa a magia de outro. */
function royaltyAbout() {
  return about('Royalty', 'The spell belongs to someone, and casting it costs you a payment.', part(RULE, 'Only a few spells have it. The book of the spell, or your DM, says how much.'),
    part(TABLE, 'Somewhere, somebody keeps the accounts. Not paying makes a good story.'));
}

const COMPONENTS = [['v', 'Verbal', verbalAbout], ['s', 'Somatic', somaticAbout], ['m', 'Material', materialAbout], ['r', 'Royalty', royaltyAbout]];

/** Os componentes juntos. */
function componentsAbout(spell) {
  const c = spell.components ?? {};
  const lines = [
    c.v ? '{@b Verbal:} you say words out loud.' : '{@b No Verbal:} you can cast it in silence.',
    c.s ? '{@b Somatic:} you make gestures, with one hand free.' : c.m ? null : '{@b No Somatic:} you can cast it with your hands full or tied.',
    c.m ? `{@b Material:} you hold ${materialText(spell) ?? 'something'}${typeof c.m === 'object' && (c.m.cost || c.m.consume) ? '' : ', or a pouch or focus instead'}.` : null,
    c.r ? '{@b Royalty:} you pay whoever owns the spell.' : null,
  ];
  return about('Components', 'What your character has to do to cast the spell.', part(SELF, { type: 'list', items: lines.filter(Boolean) }),
    part(RULE, 'You need all of them. If one is missing, you cannot cast the spell.'), part(TABLE, 'This is what the others see and hear before the magic happens. In the spell, tap each one to read more about it.'));
}

/** A duração. */
function durationAbout(spell) {
  const list = spell.duration ?? [];
  const here = list.map((d) => {
    if (d.type === 'instant') return 'It happens at once and the magic is gone. What it did stays: the wound, the healing, the hole in the wall.';
    if (d.type === 'permanent') return `It stays until something ends it, like {@spell Dispel Magic|XPHB}${d.ends?.includes('trigger') ? ', or until it is triggered' : ''}.`;
    if (d.type !== 'timed') return 'The rule text says when it ends.';
    const minutes = d.duration?.type === 'minute' ? d.duration.amount ?? 1 : null;
    const rounds = minutes && minutes <= 10 ? ` In a fight, that is ${minutes * 10} rounds.` : '';
    return d.concentration ? `It lasts up to ${lasting(d)}, while you keep your {@status Concentration|XPHB}.${rounds}` : `It lasts ${lasting(d)} and then ends by itself.${rounds}`;
  });
  const timed = list.some((d) => d.type === 'timed');
  return about('Duration', 'How long the magic stays.', part(SELF, ...here),
    timed && part(RULE, 'You can end it earlier whenever you want, without spending an action, unless you are {@condition Incapacitated|XPHB}.', isConcentration(spell) && 'You concentrate on one spell at a time. Taking damage may break it: you make a Constitution saving throw.'),
    part(TABLE, isConcentration(spell) ? 'Part of your mind stays on the spell. Show it: a hand still raised, short answers, sweat.' : timed ? 'Say how the others can tell that it is still on, and what happens when it goes out.' : 'Say what it leaves behind: smoke, silence, a mark on the floor.'));
}

/** O ataque de magia. */
function attackAbout(spell, kind) {
  return about(kind === 'Attack' ? 'Spell attack' : `${kind} spell attack`, 'You have to hit the target, as you would with a weapon.',
    part(RULE, 'Roll a d20 and add your {@variantrule Spell Attack|XPHB|spell attack bonus}. You hit when you reach the {@variantrule Armor Class|XPHB} of the target. A 20 on the die is a {@variantrule Critical Hit|XPHB}.',
      kind === 'Ranged' && 'With an enemy within 5 feet of you, you usually have {@variantrule Disadvantage|XPHB}.'),
    part(TABLE, 'A miss is a scene too: the ray burns the wall, the target ducks just in time.'));
}

/** A salvaguarda. */
function saveAbout(spell, ability) {
  return about(ability === 'Save' ? 'Saving throw' : `${ability} saving throw`, 'The target rolls, not you.',
    part(RULE, `The target rolls a d20 and adds its own ${ability === 'Save' ? '' : `${ability} `}bonus. If it reaches your spell save {@variantrule Difficulty Class|XPHB|DC}, it resists. The rule text says what happens then: nothing, or only part of the effect.`, 'See {@variantrule Saving Throw|XPHB}.'),
    part(TABLE, 'Ask how the target resists: it jumps aside, grits its teeth, or shakes the thought away.'));
}

/** As características de uma magia, cada uma com a sua explicação. */
export function spellFacts(spell) {
  const names = COMPONENTS.filter(([key]) => spell.components?.[key]);
  const mat = materialText(spell);
  const sa = saveOrAttack(spell);
  return [
    { label: 'Casting Time', value: (spell.time ?? []).map(timeOf).join(' or '), about: castingAbout(spell) },
    { label: 'Range', value: rangeLabel(spell), about: rangeAbout(spell) },
    { label: 'Components', value: componentNames(spell), about: componentsAbout(spell), parts: names.map(([, text, of]) => ({ text, about: of(spell) })) },
    { label: 'Materials', value: mat, about: materialAbout(spell, 'Materials') },
    { label: 'Duration', value: durationLabel(spell), about: durationAbout(spell) },
    sa.kind === 'attack' ? { label: 'Attack', value: `${sa.detail} spell attack`, highlight: true, about: attackAbout(spell, sa.detail) } : null,
    sa.kind === 'save' ? { label: 'Save', value: `${sa.detail} saving throw`, highlight: true, about: saveAbout(spell, sa.detail) } : null,
  ].filter((f) => f?.value);
}
