// =============================================================================
// spell: a entity de magia (Spellbook)
// =============================================================================
// O QUE FAZ
//   Fluff (arte, lore), chips de meta (nível, escola, tempo, alcance, componentes,
//   duração) e o corpo do texto para o DetailView, mais lista, filtros e card para
//   o seletor do fluxo de preparar. O mapa magia para classe vive no db e o
//   precompute não o recebe, então a entity do seletor é uma FÁBRICA.
//
// FUNÇÕES
//   levelValue(spell), precomputeSpell(r, classIndex): o precompute.
//   makeSpellEntity(db, opts): a entity do seletor (memoize sobre o db).
//   Exporta spellEntity (sem filtro de classe). `window` é a janela de leitura (common/ReadingView): os números de quem lê, `opts.who` no seletor.
//
// DECISÕES E ARMADILHAS
//   - Cada característica leva a própria explicação (`about`, engine/spellAbout), e os componentes vão por extenso.
//   - `cardExtra`: a duração, o ataque ou a salvaguarda e os componentes entram
//     no espaço livre do card, se couberem.
//   - `sorts`: as ordenações do seletor além do nome (Level, School).
//   - O filtro de CLASSE é comum, com TODAS as classes; o SpellbookTab só pré-marca
//     a da origem. Dá para preparar uma magia de Warlock no Bardo se o mestre
//     deixar. Ele vem logo depois de Level, com "Already Prepared" abaixo (pré-marcado como exclude, então precisa estar à vista).
//   - As magias que uma feature ACRESCENTA à lista carregam a classe da
//     origem no filtro ("count as Bard spells for you") e ganham badge da fonte.
//   - O fluff é fatiado por livro: procura o da magia, senão varre os outros.
//   - As listas a que a magia pertence ficam numa seção RETRÁTIL,
//     fechada, entre as chips e o texto (de 9 a 40 entradas).
// -----------------------------------------------------------------------------

import { SPELL_FLUFF_SOURCES } from '../../data/config';
import {
  allSpells,
  spellClassIndex,
  schoolName,
  spellLevelLabel,
  castingTimeLabel,
  rangeLabel,
  isRitual,
  isConcentration,
  saveOrAttack,
} from '../../engine/spells';
import { componentNames, durationLabel, levelAbout, schoolAbout, spellFacts } from '../../engine/spellAbout';
import { spellReading } from '../../engine/spellReading';
import { spellSourceEntries } from '../../engine/spellSources';
import { ICONS } from '../../components/common/iconsData';
import { spellTint } from '../../components/common/damageTint';

const LEVEL_OPTIONS = Array.from({ length: 10 }, (_, i) => ({
  value: i === 0 ? 'Cantrip' : `${i}`,
  label: i === 0 ? 'Cantrip' : spellLevelLabel(i),
}));

const levelValue = (spell) => (spell.level === 0 ? 'Cantrip' : String(spell.level));

/** Pré-computa uma magia; sem `classIndex` o filtro de classe fica vazio. */
function precomputeSpell(r, classIndex) {
  const sa = saveOrAttack(r);
  const tags = [];
  if (isRitual(r)) tags.push('Ritual');
  if (isConcentration(r)) tags.push('Concentration');
  const classes = classIndex?.get(r.name.toLowerCase()) ?? [];
  return {
    searchText: `${r.name} ${r.source} ${schoolName(r.school)}`.toLowerCase(),
    filterValues: {
      level: [levelValue(r)],
      class: classes,
      school: [schoolName(r.school)],
      time: [castingTimeLabel(r) || 'Other'],
      roll: [sa.kind === 'attack' ? 'Attack' : sa.kind === 'save' ? 'Save' : 'No Roll'],
      tags,
      source: [r.source],
    },
  };
}

const spellEntity = {
  type: 'spell',
  title: 'Spell',

  list: (db) => allSpells(db),

  idOf: (r) => `${r.name}|${r.source}`,

  precompute: (r) => precomputeSpell(r, null),

  shelf: { of: (r) => (r.level === 0 ? 'Cantrip' : spellLevelLabel(r.level)), label: (key) => (key === 'Cantrip' ? 'Cantrips' : key), order: ['Cantrip', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(spellLevelLabel)], sort: 'level' },

  quick: [['time', '1 Action'], ['time', '1 Bonus Action'], ['time', '1 Reaction'], ['tags', 'Concentration'], ['tags', 'Ritual']],

  icon: (r) => (ICONS[`school${schoolName(r.school)}`] ? `school${schoolName(r.school)}` : 'stepSpells'),

  tint: spellTint,

  sorts: [
    { value: 'level', label: 'Level', defaultDir: 'asc', keyOf: (r) => r.level },
    { value: 'school', label: 'School', defaultDir: 'asc', dirLabels: ['A to Z', 'Z to A'], keyOf: (r) => schoolName(r.school) },
  ],

  filters: [
    { id: 'level', header: 'Level', options: LEVEL_OPTIONS },
    { id: 'school', header: 'School', derive: true },
    { id: 'time', header: 'Casting Time', derive: true },
    { id: 'roll', header: 'Save / Attack', options: ['Attack', 'Save', 'No Roll'] },
    { id: 'tags', header: 'Tags', options: ['Ritual', 'Concentration'] },
    { id: 'source', header: 'Source', derive: true },
  ],

  cardExtra: (r) => {
    const sa = saveOrAttack(r);
    return [
      durationLabel(r),
      sa.kind === 'attack' ? `${sa.detail} spell attack` : sa.kind === 'save' ? `${sa.detail} save` : null,
      componentNames(r),
    ].filter(Boolean);
  },
  card: (r) => ({
    title: r.name,
    meta: [schoolName(r.school), castingTimeLabel(r), rangeLabel(r)].filter(Boolean).join(' · '),
    badges: [r.level === 0 ? 'Cantrip' : spellLevelLabel(r.level)],
  }),

  fluff: (spell, db) => {
    if (!spell) return null;
    const src = spell.source?.toLowerCase();
    const files = src && SPELL_FLUFF_SOURCES.includes(src) ? [src, ...SPELL_FLUFF_SOURCES] : SPELL_FLUFF_SOURCES;
    for (const file of files) {
      const list = db?.[`fluff-spells-${file}`]?.spellFluff ?? [];
      const hit =
        list.find((f) => f.name === spell.name && f.source === spell.source) ??
        list.find((f) => f.name === spell.name);
      if (hit) return hit;
    }
    return null;
  },

  meta: (spell) => {
    const out = [
      { label: 'Level', value: spell.level === 0 ? 'Cantrip' : spellLevelLabel(spell.level), about: levelAbout(spell) },
      { label: 'School', value: schoolName(spell.school), about: schoolAbout(spell) },
      ...spellFacts(spell),
    ];
    if (isRitual(spell)) out.push({ label: 'Ritual', value: 'Yes' });
    if (isConcentration(spell)) out.push({ label: 'Concentration', value: 'Yes' });
    return out;
  },

  entries: (spell) => [...(spell.entries ?? []), ...(spell.entriesHigherLevel ?? [])],

  window: (spell, { who = null, level = null } = {}) => ({
    ...spellReading(spell, { who, level: who?.at ?? level, slot: who?.at == null }),
    line: spell.level === 0 ? [{ text: schoolName(spell.school), color: spellTint(spell), about: schoolAbout(spell) }, { text: 'cantrip', join: ' ', about: levelAbout(spell) }] : [{ text: spellLevelLabel(spell.level), about: levelAbout(spell) }, { text: schoolName(spell.school), join: ' ', color: spellTint(spell), about: schoolAbout(spell) }],
    shown: ['Level', 'School'],
  }),

  sections: (spell, db) => [
    { id: 'spell-lists', label: 'Spell Lists', entries: spellSourceEntries(db, spell) },
  ],
};

/**
 * A entity de magia para o seletor, com o filtro de Class do compêndio.
 * @param {object} db
 * @param {object} [opts]
 */
export function makeSpellEntity(db, opts = {}) {
  const classIndex = spellClassIndex(db);
  const elsewhere = opts.preparedElsewhere ?? null;
  const hasElsewhere = (elsewhere?.size ?? 0) > 0;
  const added = opts.addedToList ?? null;
  const addedClass = opts.addedListClass ?? null;
  const hasAdded = (added?.size ?? 0) > 0 && !!addedClass;
  return {
    ...spellEntity,
    ...(opts.who ? { who: () => opts.who } : {}),
    precompute: (r) => {
      const pre = precomputeSpell(r, classIndex);
      if (hasElsewhere) {
        pre.filterValues.owned = elsewhere.has(r.name.toLowerCase()) ? ['yes'] : [];
      }
      if (hasAdded && added.has(r.name.toLowerCase()) && !pre.filterValues.class.includes(addedClass)) {
        pre.filterValues.class = [...pre.filterValues.class, addedClass];
      }
      return pre;
    },
    ...(hasElsewhere || hasAdded
      ? {
          card: (r) => {
            const c = spellEntity.card(r);
            const badges = [...c.badges];
            const from = hasAdded ? added.get(r.name.toLowerCase()) : null;
            if (from) badges.push(from);
            if (hasElsewhere && elsewhere.get(r.name.toLowerCase())) badges.push('Already Prepared');
            return badges.length === c.badges.length ? c : { ...c, badges };
          },
        }
      : {}),
    filters: [
      spellEntity.filters[0],
      { id: 'class', header: 'Class', derive: true },
      ...(hasElsewhere
        ? [{ id: 'owned', header: 'Already Prepared', options: [{ value: 'yes', label: 'Prepared in another origin' }] }]
        : []),
      ...spellEntity.filters.slice(1),
    ],
  };
}

export default spellEntity;
