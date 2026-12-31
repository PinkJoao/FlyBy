// =============================================================================
// sections: as seções da ficha PDF (combate, features, magias, inventário, história)
// =============================================================================
// O QUE FAZ
//   Cada seção recebe a sua fatia do modelo (sheetModel), o tema `t`, a largura
//   útil `w` e as opções, e desenha em FLUXO: o @react-pdf quebra a página onde
//   precisar. Nenhuma seção calcula regra: só arruma o que o modelo
//   já traz.
//
// FUNÇÕES
//   body(t, size): o estilo do texto corrido.
//   Header(props): nome, linha de classes, espécie, emblema, nível e retrato.
//   AbilityRow(props), Shield(props), StatStrip(props), TableBoxes(props): o alto da página de combate, com a CA dentro do escudo.
//   SkillList(props), Senses(props), AttackTable(props), Resources(props), Proficiencies(props): as duas colunas da página de combate.
//   CombatTop(props), CombatRight(props), CombatSection(props): a página de combate, e as duas partes que o measure.jsx mede.
//   keepFirst(blocks), FeatureItem(props), TitleGrid(props), FeatureGroup(props), FeaturesSection(props): as features por grupo.
//   anchor(kind, name), cardId(name): os destinos dos atalhos entre a tabela e os cartões.
//   SlotTracker(props), SpellTable(props), SpellCard(props), SpellTop(props), SpellsSection(props): a conjuração.
//   CardPages(props): as folhas de cartões já repartidos (packCards.js).
//   CreatureCard(props), CreaturesSection(props): os summons e as formas (opcional).
//   ItemTable(props), Coins(props), InventorySection(props): o inventário.
//   TextBox(props), TextPair(props), BiographySection(props): a história. NotesSection(props): as notas do jogador.
//   isLong(blocks, limit), pairs(list), rightColumnHeight(m, f): o texto que pode partir, as linhas de dois, e a altura estimada da coluna
//     direita quando ninguém mediu.
//
// DECISÕES E ARMADILHAS
//   - LISTA PLANA: a seção e o grupo devolvem Fragment, nunca uma View em volta. Quando um bloco que pode partir chega ao pé da
//     folha e o primeiro filho dele não cabe, o @react-pdf põe esse filho ali mesmo e o CORTA; com caixas dentro de caixas isso apagava o
//     texto de magias e traços inteiros. Não embrulhe uma seção numa View. O sheetLayout.test.jsx acusa o texto cortado.
//   - QUEBRA DE PÁGINA: caixa, linha de tabela, cartão, item e todo texto curto são inquebráveis (`wrap={false}`); só o texto LONGO (acima
//     de SHORT_CHARS, ou LONG_ITEM_CHARS num item) continua na página seguinte, e mesmo ele leva o título junto.
//   - TÍTULO PRESO: o título de um grupo viaja DENTRO do bloco inquebrável do primeiro item (`lead`), e o da feature com o primeiro
//     parágrafo (até KEEP_FIRST_CHARS). O `minPresenceAhead` sozinho deixa título órfão: a biblioteca só o respeita num nó que não parte.
//   - Os cartões vêm repartidos em folhas (packCards.js) com a altura medida (`fit`, measure.jsx): a linha de dois da versão anterior
//     deixava um vão embaixo do cartão curto. O cartão mais alto que a folha ocupa a largura toda e pode partir.
//   - A página de combate cabe numa folha: as notas ganham só as linhas que sobram na coluna direita, e somem abaixo de 3.
//   - Com as descrições ligadas, a linha da tabela de inventário ganha o texto do item logo abaixo, recuado; o flavour sai em itálico apagado.
//   - Recurso com até MAX_PIPS usos ganha uma caixa por uso; acima disso vira "____ / máximo", para o lápis.
//   - As caixas da mesa (PV atual, temporário, dados gastos, testes contra a morte, inspiração, exaustão) ficam em branco: são para o lápis.
//   - Retrato: o círculo no cabeçalho (`cover`) e, na história, inteiro (`contain`) ao lado da aparência. Os dois obedecem ao campo Portrait.
// -----------------------------------------------------------------------------

import { View, Text, Image, Link, Svg, Path } from '@react-pdf/renderer';
import { FONTS } from './theme';
import { Blocks, SectionTitle, GroupTitle, Label, Box, Pips } from './parts';
import { blocksText } from './entries';
import { emblemOf } from './classEmblem';
import { packCards, estimateCard } from './packCards';

const CARDS_TITLE = 30;
const SECTION_TITLE = 36;
const NOTES_FRAME = 30;
const SHORT_CHARS = 1200;
const LONG_ITEM_CHARS = 2000;
const KEEP_FIRST_CHARS = 900;

/** O texto é longo o bastante para PODER continuar na página seguinte? */
const isLong = (blocks, limit = SHORT_CHARS) => blocksText(blocks).length > limit;

/** A altura estimada (pt) da coluna direita da página de combate, sem as notas, para quando ninguém mediu. */
function rightColumnHeight(m, f) {
  const profLines = Object.values(m.proficiencies)
    .reduce((n, v) => n + Math.max(1, Math.ceil((String(v).length + 12) / 80)), 0);
  return (f.attacks ? 36 + 16 * Math.max(m.attacks.length, 4) : 0)
    + (m.resources.length ? 32 + 23 * m.resources.length : 0)
    + (f.proficiencies ? 28 + 13 * profLines : 0);
}

const body = (t, size = 9) => ({ fontFamily: FONTS.body, fontSize: size, color: t.ink });

/** Nome, linha de classes, espécie, nível e retrato. */
function Header({ h, t, showPortrait }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
      {showPortrait && h.portrait ? (
        <View style={{ width: 74, height: 74, borderWidth: 1.5, borderColor: t.red, borderRadius: 37, overflow: 'hidden', marginRight: 12, backgroundColor: t.box }}>
          <Image src={h.portrait} style={{ width: 74, height: 74, objectFit: 'cover' }} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 22, color: t.red, letterSpacing: 0.8 }}>
          {h.name || 'Unnamed Hero'}
        </Text>
        <Text style={{ ...body(t, 10.5), fontStyle: 'italic', marginTop: 1 }}>{h.classLine}</Text>
        <Text style={{ ...body(t, 9), color: t.muted }}>{[h.species, h.background, h.alignment].filter(Boolean).join('  ·  ')}</Text>
      </View>
      {(h.classIds ?? []).map((id) => {
        const icon = emblemOf(id);
        return icon ? <Svg key={id} viewBox={icon.viewBox} style={{ width: 27, height: 27, marginRight: 9 }}><Path d={icon.d} fill={t.red} /></Svg> : null;
      })}
      <View style={{ width: 52, height: 52, borderWidth: 1.2, borderColor: t.red, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.box }}>
        <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 18, color: t.ink }}>{h.level}</Text>
        <Label t={t} size={5.5}>LEVEL</Label>
      </View>
    </View>
  );
}

/** Os seis atributos, com a salvaguarda. */
function AbilityRow({ abilities, t }) {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 6 }}>
      {abilities.map((a, i) => (
        <Box key={a.code} t={t} style={{ flex: 1, marginLeft: i ? 5 : 0, alignItems: 'center', paddingVertical: 4 }}>
          <Label t={t} color={t.red}>{a.name.toUpperCase()}</Label>
          <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 19, color: t.ink, marginTop: 1 }}>{a.mod}</Text>
          <View style={{ borderWidth: 0.8, borderColor: t.rule, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 0.5, backgroundColor: t.panel }}>
            <Text style={{ ...body(t, 8.5), fontWeight: 700 }}>{a.score}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
            <Pips t={t} n={1} size={5.5} filled={a.saveProf ? 1 : 0} />
            <Text style={{ ...body(t, 7.5), marginLeft: 3 }}>Save {a.save}</Text>
          </View>
        </Box>
      ))}
    </View>
  );
}

/** A CA dentro do escudo, como na ficha do app. */
function Shield({ value, t }) {
  return (
    <View style={{ width: 29, height: 32, marginTop: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Svg viewBox="0 0 36 40" style={{ position: 'absolute', left: 0, top: 0, width: 29, height: 32 }}>
        <Path d="M18 2 33 7v13c0 9-6 15-15 18C9 35 3 29 3 20V7z" fill={t.redSoft} stroke={t.red} strokeWidth={1.8} />
      </Svg>
      <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 13, color: t.ink }}>{value}</Text>
    </View>
  );
}

/** A faixa de números de combate. */
function StatStrip({ c, t }) {
  const stats = [
    ['INITIATIVE', c.initiative],
    ['SPEED', c.speed, c.otherSpeeds.join(', ') || null],
    ['SIZE', c.size],
    ['PROFICIENCY', c.profBonus],
    ['HIT POINT MAX', c.hpMax],
    ['HIT DICE', c.hitDice],
  ];
  return (
    <View style={{ flexDirection: 'row', marginBottom: 6 }}>
      <Box t={t} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
        <Label t={t} size={5.8}>ARMOR CLASS</Label>
        <Shield value={c.ac} t={t} />
        {c.shield ? <Text style={{ ...body(t, 6.5), color: t.muted, fontStyle: 'italic', textAlign: 'center' }}>with shield</Text> : null}
      </Box>
      {stats.map(([label, value, sub]) => (
        <Box key={label} t={t} style={{ flex: 1, marginLeft: 5, alignItems: 'center', paddingVertical: 4 }}>
          <Label t={t} size={5.8}>{label}</Label>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={/[a-z]/i.test(String(value))
              ? { ...body(t, String(value).length > 7 ? 10 : 12.5), fontWeight: 700 }
              : { fontFamily: FONTS.title, fontWeight: 700, fontSize: 14, color: t.ink }}
            >
              {value}
            </Text>
            {sub ? <Text style={{ ...body(t, 6.5), color: t.muted, fontStyle: 'italic', textAlign: 'center' }}>{sub}</Text> : null}
          </View>
        </Box>
      ))}
    </View>
  );
}

/** As caixas da mesa, em branco para o lápis. */
function TableBoxes({ t }) {
  const blank = (label, flex) => (
    <Box t={t} style={{ flex, height: 46, marginRight: 5 }}>
      <Label t={t} size={5.8} align="left">{label}</Label>
    </Box>
  );
  return (
    <View style={{ flexDirection: 'row', marginBottom: 8 }}>
      {blank('CURRENT HIT POINTS', 2.2)}
      {blank('TEMP HP', 1)}
      {blank('HIT DICE SPENT', 1)}
      <Box t={t} style={{ flex: 1.4, height: 46, marginRight: 5 }}>
        <Label t={t} size={5.8} align="left">DEATH SAVES</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <Text style={{ ...body(t, 7), width: 40 }}>Successes</Text><Pips t={t} n={3} size={6.5} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
          <Text style={{ ...body(t, 7), width: 40 }}>Failures</Text><Pips t={t} n={3} size={6.5} />
        </View>
      </Box>
      <Box t={t} style={{ flex: 1.2, height: 46 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Label t={t} size={5.8} align="left">INSPIRATION</Label></View>
          <Pips t={t} n={1} shape="diamond" size={9} />
        </View>
        <Label t={t} size={5.8} align="left">EXHAUSTION</Label>
        <View style={{ marginTop: 2 }}>
          <Pips t={t} n={6} shape="square" size={6.5} gap={2} />
        </View>
      </Box>
    </View>
  );
}

/** As 18 perícias. */
function SkillList({ skills, t }) {
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>SKILLS</Label>
      <View style={{ marginTop: 3 }}>
        {skills.map((s) => (
          <View key={s.code} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 1.1, borderBottomWidth: 0.3, borderBottomColor: t.rule }}>
            <Pips t={t} n={s.prof === 2 ? 2 : 1} size={5.5} gap={1} filled={s.prof} />
            <Text style={{ ...body(t, 8.5), fontWeight: 700, width: 22, textAlign: 'right', marginRight: 5, marginLeft: s.prof === 2 ? 0 : 6.5 }}>{s.value}</Text>
            <Text style={{ ...body(t, 8.5), flex: 1 }}>{s.name}</Text>
            <Text style={{ ...body(t, 7), color: t.muted }}>{s.ability}</Text>
          </View>
        ))}
      </View>
    </Box>
  );
}

/** As passivas, a visão e as defesas. */
function Senses({ c, t }) {
  const rows = [
    ['Passive Perception', c.passives.perception],
    ['Passive Insight', c.passives.insight],
    ['Passive Investigation', c.passives.investigation],
  ];
  if (c.darkvision) rows.push(['Darkvision', c.darkvision]);
  const defenses = [
    ['Resistances', c.defenses.resist],
    ['Immunities', c.defenses.immune],
    ['Vulnerabilities', c.defenses.vulnerable],
  ].filter(([, list]) => list.length);
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>SENSES</Label>
      {rows.map(([label, value]) => (
        <View key={label} style={{ flexDirection: 'row', marginTop: 2 }}>
          <Text style={{ ...body(t, 8.5), flex: 1 }}>{label}</Text>
          <Text style={{ ...body(t, 8.5), fontWeight: 700 }}>{value}</Text>
        </View>
      ))}
      {defenses.map(([label, list]) => (
        <Text key={label} style={{ ...body(t, 8), marginTop: 3 }}>
          <Text style={{ fontWeight: 700 }}>{label}: </Text>{list.join(', ')}
        </Text>
      ))}
    </Box>
  );
}

/** Armas e cantrips de ataque. */
function AttackTable({ rows, t }) {
  const col = [{ flex: 2.2 }, { width: 44, textAlign: 'center' }, { flex: 1.5 }, { flex: 2 }];
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>ATTACKS &amp; DAMAGE CANTRIPS</Label>
      <View style={{ flexDirection: 'row', borderBottomWidth: 0.8, borderBottomColor: t.red, marginTop: 3, paddingBottom: 1 }}>
        {['Name', 'Atk / DC', 'Damage', 'Notes'].map((h, i) => (
          <Text key={h} style={{ ...body(t, 7), color: t.muted, fontWeight: 700, ...col[i] }}>{h}</Text>
        ))}
      </View>
      {rows.length ? rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', paddingVertical: 1.8, backgroundColor: i % 2 ? 'transparent' : t.stripe }}>
          <Text style={{ ...body(t, 8.5), fontWeight: r.equipped ? 700 : 400, ...col[0] }}>{r.name}</Text>
          <Text style={{ ...body(t, 8.5), fontWeight: 700, ...col[1] }}>{r.bonus}</Text>
          <Text style={{ ...body(t, 8.5), ...col[2] }}>{r.damage}</Text>
          <Text style={{ ...body(t, 7.5), color: t.muted, ...col[3] }}>{r.notes}</Text>
        </View>
      )) : Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={{ height: 13, borderBottomWidth: 0.3, borderBottomColor: t.rule }} />
      ))}
    </Box>
  );
}

const MAX_PIPS = 12;

/** Os recursos com usos, com caixas para marcar. */
function Resources({ rows, t }) {
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>RESOURCES</Label>
      {rows.map((r) => (
        <View key={r.name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 2, borderBottomWidth: 0.3, borderBottomColor: t.rule }}>
          <View style={{ flex: 1, paddingRight: 6 }}>
            <Text style={{ ...body(t, 8.5), fontWeight: 700 }}>{r.name}</Text>
            {r.recovery ? <Text style={{ ...body(t, 7), color: t.muted, fontStyle: 'italic' }}>{r.recovery}</Text> : null}
          </View>
          {r.max <= MAX_PIPS ? (
            <Pips t={t} n={r.max} shape="square" size={7.5} gap={2.5} />
          ) : (
            <Text style={{ ...body(t, 9) }}>
              <Text style={{ color: t.rule }}>______</Text> / <Text style={{ fontWeight: 700 }}>{r.max}</Text>
            </Text>
          )}
        </View>
      ))}
    </Box>
  );
}

/** Armadura, armas, ferramentas e idiomas. */
function Proficiencies({ p, t }) {
  const rows = [['Armor', p.armor], ['Weapons', p.weapons], ['Tools', p.tools], ['Languages', p.languages]];
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>PROFICIENCIES &amp; LANGUAGES</Label>
      {rows.map(([label, value]) => (
        <Text key={label} style={{ ...body(t, 8.5), marginTop: 2.5 }}>
          <Text style={{ fontWeight: 700, color: t.red }}>{label}. </Text>{value || '-'}
        </Text>
      ))}
    </Box>
  );
}

/** O alto da página de combate, na largura toda. */
export function CombatTop({ m, t, f }) {
  return (
    <>
      <Header h={m.header} t={t} showPortrait={f.portrait} />
      <AbilityRow abilities={m.abilities} t={t} />
      <StatStrip c={m.combat} t={t} />
      {f.tableBoxes ? <TableBoxes t={t} /> : null}
    </>
  );
}

/** A coluna direita da página de combate, sem as notas. */
export function CombatRight({ m, t, f }) {
  return (
    <>
      {f.attacks ? <AttackTable rows={m.attacks} t={t} /> : null}
      {m.resources.length ? <Resources rows={m.resources} t={t} /> : null}
      {f.proficiencies ? <Proficiencies p={m.proficiencies} t={t} /> : null}
    </>
  );
}

/** A página de combate; as notas levam as linhas que sobram. */
export function CombatSection({ m, t, opts, contentHeight }) {
  const f = opts.fields;
  const above = m.fit ? m.fit.top + m.fit.right : (f.tableBoxes ? 320 : 266) + rightColumnHeight(m, f);
  const notesLines = Math.min(24, Math.floor((contentHeight - above - NOTES_FRAME) / 13));
  return (
    <>
      <CombatTop m={m} t={t} f={f} />
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: '36%', marginRight: 6 }}>
          {f.skills ? <SkillList skills={m.skills} t={t} /> : null}
          <Senses c={m.combat} t={t} />
        </View>
        <View style={{ flex: 1 }}>
          <CombatRight m={m} t={t} f={f} />
          {f.tableBoxes && notesLines >= 3 ? <TextBox label="NOTES" t={t} lines={notesLines} /> : null}
        </View>
      </View>
    </>
  );
}

/** O primeiro bloco cabe preso ao título? */
const keepFirst = (blocks) => (blocks?.[0]?.type === 'p' && blocksText(blocks.slice(0, 1)).length <= KEEP_FIRST_CHARS ? 1 : 0);

/** Uma feature com o texto completo; `lead` é o título do grupo, preso à primeira. */
function FeatureItem({ item, t, lead = null }) {
  const blocks = item.blocks ?? [];
  const first = keepFirst(blocks);
  return (
    <View wrap={isLong(item.blocks) || item.options.length > 0} style={{ marginBottom: 5 }}>
      <View minPresenceAhead={48} wrap={false}>
        {lead}
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={{ flex: 1, fontFamily: FONTS.title, fontWeight: 700, fontSize: 9, color: t.ink, letterSpacing: 0.3 }}>{item.name}</Text>
          {item.tag ? <Text style={{ ...body(t, 7.5), color: t.muted, fontStyle: 'italic' }}>{item.tag}</Text> : null}
        </View>
        {item.notes.length ? (
          <Text style={{ ...body(t, 8.5), color: t.red, fontStyle: 'italic', marginBottom: 1.5 }}>Chosen: {item.notes.join('; ')}</Text>
        ) : null}
        <Blocks blocks={blocks.slice(0, first)} t={t} justify />
      </View>
      <Blocks blocks={blocks.slice(first)} t={t} justify />
      {item.options.map((o) => {
        const kept = keepFirst(o.blocks);
        return (
          <View key={o.name} wrap={isLong(o.blocks)} style={{ marginLeft: 8, borderLeftWidth: 1, borderLeftColor: t.rule, paddingLeft: 5, marginBottom: 2 }}>
            <View wrap={false}>
              <Text style={{ ...body(t, 8.5), fontWeight: 700, fontStyle: 'italic' }}>{o.name}</Text>
              <Blocks blocks={(o.blocks ?? []).slice(0, kept)} t={t} size={8.5} justify />
            </View>
            <Blocks blocks={(o.blocks ?? []).slice(kept)} t={t} size={8.5} justify />
          </View>
        );
      })}
    </View>
  );
}

/** A lista em pares, para as linhas de dois. */
const pairs = (list) => list.reduce((acc, c, i) => (i % 2 ? acc[acc.length - 1].push(c) : acc.push([c]), acc), []);

/** Só os títulos, em duas colunas; `lead` fica preso à primeira linha. */
function TitleGrid({ items, t, lead = null }) {
  const cell = (it, i) => (
    <View key={i} style={{ width: '50%', paddingRight: 8, paddingVertical: 1.5, flexDirection: 'row' }}>
      <Text style={{ ...body(t, 7.5), color: t.muted, width: 22 }}>{it.level ? `Lv ${it.level}` : ''}</Text>
      <Text style={{ ...body(t, 8.8), flex: 1 }}>
        <Text style={{ fontWeight: 700 }}>{it.name}</Text>
        {it.notes.length ? <Text style={{ fontStyle: 'italic', color: t.red }}> ({it.notes.join('; ')})</Text> : null}
        {!it.level && it.tag ? <Text style={{ fontStyle: 'italic', color: t.muted }}>{`  ${it.tag}`}</Text> : null}
      </Text>
    </View>
  );
  return pairs(items).map((row, i) => (
    <View key={i} wrap={false}>
      {i ? null : lead}
      <View style={{ flexDirection: 'row' }}>{row.map(cell)}</View>
    </View>
  ));
}

/** Um grupo de features (classe, subclasse, espécie, talentos). */
function FeatureGroup({ g, t }) {
  const title = <GroupTitle t={t} title={g.title} subtitle={g.subtitle} ahead={0} />;
  const items = (lead) => (g.detail === 'full'
    ? g.items.map((it, i) => <FeatureItem key={i} item={it} t={t} lead={i ? null : lead} />)
    : <TitleGrid items={g.items} t={t} lead={lead} />);
  if (!g.flavor?.length) return items(title);
  const panel = { backgroundColor: t.panel, paddingHorizontal: 5 };
  const whole = !isLong(g.flavor) || g.flavor.length < 2;
  const kept = whole ? g.flavor : g.flavor.slice(0, 1);
  return (
    <>
      <View wrap={false}>
        {title}
        <View style={{ ...panel, paddingTop: 5, borderTopLeftRadius: 3, borderTopRightRadius: 3, ...(whole ? { paddingBottom: 5, marginBottom: 5, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 } : {}) }}>
          <Blocks blocks={kept} t={t} size={8.5} justify muted />
        </View>
      </View>
      {whole ? null : (
        <View style={{ ...panel, paddingBottom: 5, marginBottom: 5, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }}>
          <Blocks blocks={g.flavor.slice(1)} t={t} size={8.5} justify muted />
        </View>
      )}
      {items(null)}
    </>
  );
}

/** As features, grupo por grupo. */
export function FeaturesSection({ groups, t, w, start }) {
  if (!groups.length) return null;
  return (
    <>
      <SectionTitle t={t} width={w} start={start}>Features & Traits</SectionTitle>
      {groups.map((g) => <FeatureGroup key={g.id} g={g} t={t} />)}
    </>
  );
}

const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** O destino de um nome dentro do arquivo. */
const anchor = (kind, name) => `${kind}-${String(name).replace(/[^A-Za-z0-9]+/g, '-')}`;
const cardId = (name) => anchor('card', name);

/** Os slots para marcar à mão, com o pacto à parte. */
function SlotTracker({ slots, pact, t }) {
  if (!slots.length && !pact) return null;
  return (
    <Box t={t} style={{ marginBottom: 6 }}>
      <Label t={t} color={t.red}>SPELL SLOTS</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 3 }}>
        {slots.map((s) => (
          <View key={s.level} style={{ width: '20%', flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
            <Text style={{ ...body(t, 8.5), fontWeight: 700, width: 22 }}>{ORD[s.level]}</Text>
            <Pips t={t} n={s.total} size={7} gap={2.5} />
          </View>
        ))}
        {pact ? (
          <View style={{ width: '40%', flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
            <Text style={{ ...body(t, 8.5), fontWeight: 700, marginRight: 4 }}>Pact ({ORD[pact.level]})</Text>
            <Pips t={t} n={pact.total} size={7} gap={2.5} shape="diamond" />
          </View>
        ) : null}
      </View>
    </Box>
  );
}

/** O bloco de uma origem de conjuração: atributo, DC, ataque e a tabela. */
function SpellTable({ o, t, hasCard, rowId }) {
  const col = [{ width: 14 }, { width: 16, textAlign: 'center' }, { flex: 2.4 }, { width: 34 }, { flex: 1.1 }, { width: 34, textAlign: 'center' }, { flex: 1.6 }];
  const prep = (p) => (p === 'always' ? 2 : p === 'yes' ? 1 : 0);
  const row = (r, i) => (
    <View key={i} wrap={false} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 1.5, backgroundColor: i % 2 ? 'transparent' : t.stripe }}>
      <View style={col[0]}>{r.prepared ? <Pips t={t} n={1} shape="diamond" size={6} filled={prep(r.prepared) ? 1 : 0} /> : null}</View>
      <Text style={{ ...body(t, 8.5), ...col[1] }}>{r.level}</Text>
      {hasCard(r.name)
        ? <Link id={rowId(r.name)} src={`#${cardId(r.name)}`} style={{ ...body(t, 8.5), fontWeight: 700, textDecoration: 'none', ...col[2] }}>{r.name}</Link>
        : <Text style={{ ...body(t, 8.5), fontWeight: 700, ...col[2] }}>{r.name}</Text>}
      <Text style={{ ...body(t, 8), ...col[3] }}>{r.time}</Text>
      <Text style={{ ...body(t, 8), ...col[4] }}>{r.range}</Text>
      <Text style={{ ...body(t, 8), ...col[5] }}>{[r.c ? 'C' : '-', r.r ? 'R' : '-', r.m ? 'M' : '-'].join(' ')}</Text>
      <Text style={{ ...body(t, 7.5), color: t.muted, ...col[6] }}>{[r.prepared === 'always' ? 'Always' : null, r.notes].filter(Boolean).join(', ')}</Text>
    </View>
  );
  return (
    <View style={{ marginBottom: 8 }}>
      <View wrap={false}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: t.red, paddingBottom: 1.5, marginBottom: 2 }}>
          <Text style={{ flex: 1, fontFamily: FONTS.title, fontWeight: 700, fontSize: 11, color: t.red }}>{o.title}</Text>
          {o.ability ? (
            <Text style={{ ...body(t, 8.5) }}>
              {o.ability} <Text style={{ fontWeight: 700 }}>{o.mod}</Text>   ·   Save DC <Text style={{ fontWeight: 700 }}>{o.dc}</Text>   ·   Attack <Text style={{ fontWeight: 700 }}>{o.attack}</Text>
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', paddingBottom: 1 }}>
          {['', 'Lv', 'Name', 'Time', 'Range', 'C R M', 'Notes'].map((h, i) => (
            <Text key={i} style={{ ...body(t, 7), color: t.muted, fontWeight: 700, ...col[i] }}>{h}</Text>
          ))}
        </View>
        {o.rows.slice(0, 2).map(row)}
      </View>
      {o.rows.slice(2).map((r, i) => row(r, i + 2))}
    </View>
  );
}

/** O cartão de uma magia, com o texto completo; o nome volta à tabela. */
export function SpellCard({ card, t, back = false }) {
  const meta = [['Casting Time', card.time], ['Range', card.range], ['Components', card.components], ['Duration', card.duration]];
  const name = { fontFamily: FONTS.title, fontWeight: 700, fontSize: 9, color: t.red };
  return (
    <View id={back ? cardId(card.name) : undefined} style={{ marginBottom: 6, borderWidth: 0.8, borderColor: t.rule, borderRadius: 4, backgroundColor: t.box }}>
      <View wrap={false} style={{ backgroundColor: t.redSoft, borderTopLeftRadius: 4, borderTopRightRadius: 4, paddingHorizontal: 5, paddingVertical: 2.5, borderBottomWidth: 0.8, borderBottomColor: t.red }}>
        {back ? <Link src={`#${anchor('row', card.name)}`} style={{ ...name, textDecoration: 'none' }}>{card.name}</Link> : <Text style={name}>{card.name}</Text>}
        <Text style={{ ...body(t, 7.5), fontStyle: 'italic', color: t.muted }}>{card.levelLine}</Text>
      </View>
      <View style={{ padding: 5 }}>
        {meta.map(([label, value]) => (
          <Text key={label} style={{ ...body(t, 7.5) }}>
            <Text style={{ fontWeight: 700 }}>{label}: </Text>{value}
          </Text>
        ))}
        <View style={{ borderTopWidth: 0.5, borderTopColor: t.rule, marginVertical: 3 }} />
        <Blocks blocks={card.blocks} t={t} size={7.8} />
        {card.higher ? <Blocks blocks={card.higher} t={t} size={7.8} /> : null}
      </View>
    </View>
  );
}

/** As folhas de cartões em duas colunas. `lead(n)` é o título de cada folha, e `start` como começa a primeira. */
function CardPages({ pages, start, lead, card }) {
  return pages.map((p, n) => {
    const at = n ? { break: true } : { break: start?.break, style: { marginTop: start?.gap ?? 0 } };
    if (p.wide) return <View key={n} {...at}>{lead(n)}{card(p.wide)}</View>;
    return (
      <View key={n} wrap={false} {...at}>
        {lead(n)}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          {p.cols.map((col, i) => <View key={i} style={{ width: '49%' }}>{col.map(card)}</View>)}
        </View>
      </View>
    );
  });
}

/** O alto da conjuração: slots, tabelas por origem e a legenda. */
export function SpellTop({ sc, t }) {
  const named = new Set((sc.cards ?? []).map((c) => c.name));
  const seen = new Set();
  const rowId = (name) => (seen.has(name) ? undefined : (seen.add(name), anchor('row', name)));
  return (
    <>
      <SlotTracker slots={sc.slots} pact={sc.pact} t={t} />
      {sc.origins.map((o) => <SpellTable key={o.id} o={o} t={t} hasCard={(n) => named.has(n)} rowId={rowId} />)}
      <Text style={{ ...body(t, 7.5), color: t.muted, fontStyle: 'italic', marginBottom: 6 }}>
        C: concentration. R: ritual. M: material component. A filled diamond marks a prepared spell.
      </Text>
    </>
  );
}

/** A conjuração: slots, origens e cartões. */
export function SpellsSection({ sc, t, w, start, fit, contentHeight }) {
  if (!sc.origins.length) return null;
  const room = contentHeight - CARDS_TITLE;
  const left = fit ? room - (fit.spells + SECTION_TITLE) : 0;
  const pages = sc.cards?.length ? packCards(sc.cards, { height: room, first: left > 150 ? left : room, heightOf: (c) => fit?.spellCards[c.key] ?? estimateCard(c) }) : [];
  return (
    <>
      <SectionTitle t={t} width={w} start={start}>Spellcasting</SectionTitle>
      <SpellTop sc={sc} t={t} />
      <CardPages
        pages={pages}
        start={{ break: pages[0]?.fresh || !!pages[0]?.wide }}
        lead={(n) => <GroupTitle t={t} title={n ? 'Spell cards, continued' : 'Spell cards'} subtitle="In the order of the table" ahead={0} />}
        card={(c) => <SpellCard key={c.key} card={c} t={t} back />}
      />
    </>
  );
}

/** O cartão de uma criatura (summon, companheiro, forma do Wild Shape). */
export function CreatureCard({ card, t }) {
  const meta = [['Armor Class', card.ac], ['Hit Points', card.hp], ['Speed', card.speed]];
  return (
    <View style={{ marginBottom: 6, borderWidth: 0.8, borderColor: t.rule, borderRadius: 4, backgroundColor: t.box }}>
      <View wrap={false} style={{ backgroundColor: t.redSoft, borderTopLeftRadius: 4, borderTopRightRadius: 4, paddingHorizontal: 5, paddingVertical: 2.5, borderBottomWidth: 0.8, borderBottomColor: t.red }}>
        <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 9, color: t.red }}>{card.name}</Text>
        <Text style={{ ...body(t, 7.5), fontStyle: 'italic', color: t.muted }}>{card.origin}</Text>
      </View>
      <View style={{ padding: 5 }}>
        {meta.map(([label, value]) => (
          <Text key={label} style={{ ...body(t, 7.5) }}>
            <Text style={{ fontWeight: 700 }}>{label}: </Text>{String(value ?? '')}
          </Text>
        ))}
        <Text style={{ ...body(t, 7) }}>{card.stats}</Text>
        {card.forms ? <Text style={{ ...body(t, 7), fontStyle: 'italic' }}>{card.forms}</Text> : null}
        <View style={{ borderTopWidth: 0.5, borderTopColor: t.rule, marginVertical: 3 }} />
        {card.traits.length ? <Blocks blocks={card.traits} t={t} size={7.5} /> : null}
        <Blocks blocks={card.actions} t={t} size={7.5} />
      </View>
    </View>
  );
}

/** Os summons e as formas, encaixados em duas colunas. */
export function CreaturesSection({ cards, t, w, start, fit, contentHeight }) {
  if (!cards.length) return null;
  const pages = packCards(cards, { height: contentHeight - SECTION_TITLE, heightOf: (c) => fit?.creatureCards[c.key] ?? estimateCard(c) });
  return (
    <CardPages
      pages={pages}
      start={start}
      lead={(n) => (n
        ? <GroupTitle t={t} title="Summons & Forms, continued" ahead={0} />
        : <SectionTitle t={t} width={w}>Summons & Forms</SectionTitle>)}
      card={(c) => <CreatureCard key={c.key} card={c} t={t} />}
    />
  );
}

/** A tabela de um grupo de itens. */
function ItemTable({ g, t }) {
  const col = [{ flex: 3 }, { width: 28, textAlign: 'center' }, { width: 46, textAlign: 'right' }, { flex: 2, paddingLeft: 8 }];
  const long = (it) => blocksText(it.blocks).length + blocksText(it.flavor).length > LONG_ITEM_CHARS;
  const row = (it, i) => (
    <View
      key={it.uid ?? i}
      wrap={long(it)}
      style={{ marginBottom: i === g.items.length - 1 ? 6 : 0 }}
    >
      <View wrap={false} minPresenceAhead={it.blocks || it.flavor ? 30 : 0}>
        {i ? null : <GroupTitle t={t} title={g.title} ahead={0} />}
        <View style={{ flexDirection: 'row', backgroundColor: i % 2 ? 'transparent' : t.stripe, paddingVertical: 1.5 }}>
        <Text style={{ ...body(t, 8.8), fontWeight: 700, ...col[0] }}>{it.name}</Text>
          <Text style={{ ...body(t, 8.5), ...col[1] }}>{it.quantity > 1 ? `x${it.quantity}` : ''}</Text>
          <Text style={{ ...body(t, 8), color: t.muted, ...col[2] }}>{it.weight}</Text>
          <Text style={{ ...body(t, 7.5), color: t.red, fontStyle: 'italic', ...col[3] }}>{it.tags.join(', ')}</Text>
        </View>
      </View>
      {it.blocks || it.flavor ? (
        <View style={{ backgroundColor: i % 2 ? 'transparent' : t.stripe, paddingLeft: 10, paddingRight: 4, paddingVertical: 1.5 }}>
          {it.flavor ? <Blocks blocks={it.flavor} t={t} size={8} muted justify /> : null}
          {it.blocks ? <Blocks blocks={it.blocks} t={t} size={8.2} justify /> : null}
        </View>
      ) : null}
    </View>
  );
  if (!g.items.length) return <GroupTitle t={t} title={g.title} ahead={0} />;
  return g.items.map(row);
}

/** Moedas, peso e sintonia. */
function Coins({ inv, t }) {
  const coins = ['pp', 'gp', 'ep', 'sp', 'cp'];
  return (
    <View wrap={false} style={{ flexDirection: 'row', marginBottom: 6 }}>
      {coins.map((c) => (
        <Box key={c} t={t} style={{ width: 46, marginRight: 5, alignItems: 'center', paddingVertical: 3 }}>
          <Label t={t}>{c.toUpperCase()}</Label>
          <Text style={{ fontFamily: FONTS.title, fontWeight: 700, fontSize: 12, color: t.ink }}>{inv.coins?.[c] || ''}</Text>
        </Box>
      ))}
      <Box t={t} style={{ flex: 1, marginRight: 5, paddingVertical: 3 }}>
        <Label t={t} align="left">CARRIED WEIGHT</Label>
        <Text style={{ ...body(t, 10), fontWeight: 700, marginTop: 2 }}>
          {inv.totalWeight != null ? `${+inv.totalWeight.toFixed(1)} lb` : ''}
          {inv.capacity ? <Text style={{ fontWeight: 400, color: t.muted }}> / {inv.capacity} lb</Text> : null}
        </Text>
      </Box>
      <Box t={t} style={{ flex: 1.4, paddingVertical: 3 }}>
        <Label t={t} align="left">ATTUNEMENT</Label>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1.5 }}>
            <Pips t={t} n={1} shape="diamond" size={5.5} filled={inv.attuned[i] ? 1 : 0} />
            <Text style={{ ...body(t, 8), marginLeft: 3 }}>{inv.attuned[i] ?? ''}</Text>
          </View>
        ))}
      </Box>
    </View>
  );
}

/** O inventário. */
export function InventorySection({ inv, t, w, start }) {
  return (
    <>
      <SectionTitle t={t} width={w} start={start}>Equipment</SectionTitle>
      <Coins inv={inv} t={t} />
      {inv.groups.map((g) => <ItemTable key={g.id} g={g} t={t} />)}
    </>
  );
}

/** Um quadro de texto livre, ou linhas para escrever quando vazio. */
function TextBox({ label, text, t, lines = 3, style }) {
  return (
    <Box t={t} wrap={String(text ?? '').length > SHORT_CHARS} style={{ marginBottom: 6, ...style }}>
      <View wrap={false} minPresenceAhead={30}>
        <Label t={t} color={t.red} align="left">{label}</Label>
      </View>
      {text ? (
        String(text).split(/\n{2,}/).map((p, i) => (
          <Text key={i} style={{ ...body(t, 9), lineHeight: 1.35, marginTop: 2, textAlign: 'justify' }}>{p}</Text>
        ))
      ) : Array.from({ length: lines }).map((_, i) => (
        <View key={i} style={{ height: 13, borderBottomWidth: 0.4, borderBottomColor: t.rule }} />
      ))}
    </Box>
  );
}

/** Dois quadros lado a lado; o texto longo põe um embaixo do outro. */
function TextPair({ boxes, t }) {
  if (boxes.some(([, text]) => String(text ?? '').length > SHORT_CHARS)) return boxes.map(([label, text]) => <TextBox key={label} label={label} text={text} t={t} />);
  return (
    <View wrap={false} style={{ flexDirection: 'row' }}>
      {boxes.map(([label, text], i) => <TextBox key={label} label={label} text={text} t={t} style={{ flex: 1, marginLeft: i ? 5 : 0 }} />)}
    </View>
  );
}

/** A história do personagem. */
export function BiographySection({ b, t, w, portrait, start }) {
  const longLooks = String(b.appearance ?? '').length > SHORT_CHARS;
  const picture = portrait ? (
    <View style={{ width: 150, marginRight: 6, borderWidth: 1.5, borderColor: t.red, borderRadius: 4, padding: 3, backgroundColor: t.box }}>
      <Image src={portrait} style={{ width: '100%', maxHeight: 200, objectFit: 'contain' }} />
    </View>
  ) : null;
  return (
    <>
      <SectionTitle t={t} width={w} start={start}>Biography</SectionTitle>
      {b.details.length ? (
        <View wrap={false} style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
          {b.details.map((d) => (
            <Text key={d.label} style={{ ...body(t, 8.8), marginRight: 14 }}>
              <Text style={{ fontWeight: 700, color: t.red }}>{d.label}: </Text>{d.value}
            </Text>
          ))}
        </View>
      ) : null}
      {picture ? (
        <View wrap={false} style={{ flexDirection: 'row', marginBottom: 6 }}>
          {picture}
          {longLooks ? null : <TextBox label="APPEARANCE" text={b.appearance} t={t} lines={9} style={{ flex: 1, marginBottom: 0 }} />}
        </View>
      ) : null}
      {picture && !longLooks ? null : <TextBox label="APPEARANCE" text={b.appearance} t={t} />}
      <TextPair t={t} boxes={[['PERSONALITY', b.personality], ['IDEALS', b.ideals]]} />
      <TextPair t={t} boxes={[['BONDS', b.bonds], ['FLAWS', b.flaws]]} />
      <TextBox label="BACKSTORY" text={b.backstory} t={t} lines={10} />
    </>
  );
}

/** As notas do jogador, quando ele as pediu. */
export function NotesSection({ notes, t, w, start }) {
  return (
    <>
      <SectionTitle t={t} width={w} start={start}>Notes</SectionTitle>
      {notes.map((n, i) => <TextBox key={i} label={n.day.toUpperCase()} text={n.text} t={t} />)}
    </>
  );
}
