// =============================================================================
// SpellbookTab: a aba de magias do personagem
// =============================================================================
// O QUE FAZ
//   Espelha o InventoryTab de propósito, e a ordem da página segue a do resto do
//   app: no topo a faixa de números tocáveis (StatStrip: CD, ataque, espaços e os
//   contadores, cada um explicado ao toque), sub-abas de ORIGEM (classe conjuradora, racial,
//   talento e o balde de carga; ocultas com uma origem só), busca com "Prepare spell", Filtrar (o círculo),
//   Agrupar e Ordenar (ListControls), e a lista. Cada linha abre o DetailView da magia na moldura
//   comum de preview (PreviewLayer), com a origem na nota do rodapé.
//
//   Dois cards, um por tipo de informação. RECURSOS: slots ou pacto, arcanum e os
//   usos por dia ou descanso (qualquer magia concedida com `castType`). NÚMEROS:
//   DC, ataque e os contadores de cantrips, preparadas e grimório. Crescem para
//   preencher a largura no desktop; no mobile cada um é uma faixa.
//
//   Preparar abre o SelectorPanel direto, com os filtros de Class e Level já
//   marcados na classe da origem e nos círculos onde ainda cabe magia. São filtros
//   comuns, desmarcáveis (o mestre liberou outra lista). O `exclude` só esconde o
//   que JÁ está nesta origem; o que foge do padrão pede confirmação ao adicionar.
//
// FUNÇÕES
//   signed(n), cap(s): formatação de número com sinal e de capitalização.
//   spellsOf(origin): todas as magias da origem, com a flag `granted`.
//   sectionOf(entry, groupBy), sectionRank(entry, groupBy): seção e ordem dela.
//   groupRows(list, groupBy): agrupa uma lista já ordenada em seções.
//   SpellbookTab(props): a aba. Dentro dela:
//     selectOrigin, selectCategory, toggleSection: navegação da página.
//     addSpell(raw): adiciona (ou troca) uma magia, com as confirmações.
//     togglePrepared(entry): prepara ou desprepara uma magia do repertório; a do
//       grimório de graça sem ref ganha um ao ser preparada.
//     assignSpell(entry), discardSpell(entry): dão destino à carga.
//     startReplace(entry), closePicker(), removeSpell(entry): o fluxo de troca.
//     openPrepare(), undoSessionPick(name): o "Prepare spell" em modo múltiplo.
//     inClassList(raw), excludeFromPicker(raw): os recortes do seletor.
//   GroupSlots(props): os espaços de um círculo, em gemas, no cabeçalho do grupo; com as
//     duas espécies de espaço, o rótulo do pacto é curto (`short`). Exportada para a aba
//     Spells do jogo: lá `left` diz o que sobra e `onClick` abre o ajuste à mão.
//   PreparedRibbon(props): a fita de preparar. rollLabel(raw), shortRange(raw): o que se rola contra a magia e o alcance, curtos.
//   SpellThumb(props): arte do fluff, senão o glyph da escola.
//   SpellRow(props): uma linha da lista. Exportada para a aba Spells do play mode
//     (components/play/SpellsTab), que passa `onCast` (o botão de lançar),
//     `usesLeft` (os usos grátis que sobram), `costTags` (os gastos, em forma e cor) e `spent` (sem espaço), e não passa preparar nem trocar.
//
// DECISÕES E ARMADILHAS
//   - A linha é baixa: o nome, o alcance, o que se rola e só as marcas que mudam a decisão (spellMarks); o tempo só quando não é
//     uma ação, o círculo só quando a lista não está agrupada por ele. As marcas são UM botão, que explica todas: 40 px de toque numa lista densa.
//   - A fita de preparar é de quem troca as preparadas no descanso (`origin.changesDaily`). O feiticeiro e o bardo, que só trocam ao subir de
//     nível, a veem apenas numa magia que está fora das preparadas (a ficha importada, a que passou do limite).
//   - Os espaços moram no cabeçalho do grupo de cada círculo (gemas, como no jogo) e na
//     janela do Slots; agrupada por outra coisa, a lista não os mostra (os grupos não são
//     círculos). O círculo com espaço e sem magia aparece vazio, com uma linha. Os usos
//     das concedidas já são a etiqueta da linha de cada magia.
//   - Sem opção "None" no Group: a lista sempre tem seções. Com um círculo
//     escolhido, "Level" sai (daria uma seção só) e o padrão é a escola (LEVEL_GROUP_OPTIONS).
//   - A magia "Free" (o Savant do mago, `entry.free` de resolve.spellbookGrants) está no
//     grimório de graça: fica fora do "Known", prepara e desprepara como as outras, e não
//     se troca nem se remove (quem a dá é a escolha da subclasse).
//   - "Prepare spell" abre o seletor em modo MÚLTIPLO: segue aberto enquanto
//     houver vaga livre (truques mais preparadas) e fecha quando acabam. A faixa
//     mostra só o que foi adicionado NESTA abertura (`session`), não o repertório
//     inteiro. Passar do limite continua possível, reabrindo (liberdade com
//     aviso). A troca de uma magia (`replacing`) segue sendo uma escolha só.
//   Origens e limites
//   - Magia CONCEDIDA (subclasse, linhagem, talento) é "Always Prepared": não sai
//     e não conta nos limites. Só o que o jogador escolheu conta.
//   - Só origem de CLASSE prepara; racial e talento são tudo concedido.
//   - Magia no repertório mas não preparada aparece com o toggle apagado (o
//     grimório do Mago). Só magia de CÍRCULO escolhida tem esse estado: cantrip
//     está sempre disponível, arcanum não gasta espaço, concedida é sempre
//     preparada.
//   - Over-limit nunca é escondido, só acende em vermelho: também com
//     limite 0 e picks órfãos (a classe deixou de conjurar). O grimório é um PISO,
//     não um teto.
//   - Preparadas cheias não bloqueiam: a magia nova entra no repertório sem estar
//     preparada. Por isso nem o botão nem o aviso olham as preparadas; o botão só
//     desabilita quando não há ONDE encaixar (cantrips cheios e nada a crescer).
//   - WARLOCK: a Pact Magic trava no 5º círculo; do 11 em diante o Mystic Arcanum
//     dá uma magia de 6º a 9º, 1 por descanso longo cada. Elas não contam contra
//     as preparadas e só ocupam um arcanum livre do seu círculo.
//   - "3/Day" vindo de um modificador diz no tooltip de onde veio o número; "No
//     Spell Slot" é quando o dado não registra a frequência.
//
//   Listas
//   - A lista da classe inclui o que a subclasse ou a prosa ALARGA
//     (Expanded Spell List, Divine Soul, Magical Secrets). Conta como on-list,
//     sem aviso e sem sumir do filtro de Class, com badge da fonte.
//   - Magia já conhecida por OUTRA origem ganha badge, um filtro
//     "Already Prepared" pré-marcado e confirmação. É legal (um multiclasse pode
//     querer nas duas), só avisa de onde ela já vem.
//   - "All" agrupa por nível; dentro de um círculo isso seria uma seção só, então
//     cai para "sem agrupamento". Escola e save/ataque não têm ordem natural e
//     saem em ordem alfabética.
//
//   Troca e carga
//   - A troca ("Change") é ATÔMICA: remove e prepara no mesmo update. Cancelar o
//     painel mantém a original. Durante a troca, o balde da magia trocada conta
//     como livre, senão o seletor abriria como se não houvesse espaço.
//   - O balde de CARGA (`unassignedSpells`): magias de um ator
//     importado que nenhuma classe da ficha conjura. É uma sub-aba própria, só
//     quando tem conteúdo, e continua sendo CARGA: sem DC, slots, limites ou
//     contadores ("Prepared 2/0" em vermelho mentiria sobre a ficha). Ela se
//     explica com uma nota; sem classe conjuradora, a nota diz isso em vez de um
//     botão morto.
//   - Só origem de CLASSE recebe magia da carga (é a única com decisões do
//     jogador). O diálogo oferece todas as classes e avisa com a lista DA CLASSE
//     ESCOLHIDA. Se a classe já tem a magia, avisa: senão o clique vira no-op
//     silencioso (a derivação dedupa). Descartar diz o que se perde: ela para de
//     voltar ao Foundry no re-export.
//   - Na linha, o botão de carga fica desabilitado, não escondido, quando não há
//     classe conjuradora; o title diz por quê.
//
//   React
//   - `?? []` cria array novo a cada render; a lista de origens é memoizada para
//     os useMemo seguintes não recalcularem sempre. Os hooks vêm antes de
//     qualquer return.
//   - Sem chip "Ritual" duplicado quando o `castType` do grant já o diz (Wild
//     Heart Animal Speaker).
// -----------------------------------------------------------------------------

import { showSpellSlots, showSpellStat } from './spellStatDialog';
import { slotSummary, slotsAt, spellLimits, spellNumbers } from '../../engine/spellStats';
import Pips from '../common/Pips';
import StatStrip from '../common/StatStrip';
import ListControls from '../common/ListControls';
import TabBar from '../common/TabBar';
import SearchField from '../common/SearchField';
import { useMemo, useState, useRef } from 'react';
import { useFlash } from '../../hooks/useWave';
import DetailView from '../common/DetailView';
import SelectorPanel from '../../selector/SelectorPanel';
import { confirm, ask } from '../common/dialog';
import { imgUrl } from '../common/media';
import spellEntity, { makeSpellEntity } from '../../selector/entities/spell';
import { TUT } from '../../tutorial/anchors';
import { castTypeLabel } from '../../engine/grantedSpells';
import { preparedElsewhere } from '../../engine/spellcasting';
import { spellWho } from '../../engine/spellReading';
import {
  resolveSpellObj,
  classSpellList,
  schoolName,
  spellLevelLabel,
  castingTimeLabel,
  castingTimeRank,
  rangeLabel,
  rangeRank,
  saveOrAttack,
} from '../../engine/spells';
import styles from './SpellbookTab.module.css';
import { spellTint } from '../common/damageTint';
import Icon from '../common/Icon';
import Tag from '../common/Tag';
import CostMark from '../common/CostMark';
import { showSpellMarks, spellMarks } from './spellMarks';
import { originIcon } from './originIcon';
import Collapse from '../common/Collapse';
import { NAME_SORT } from '../../sorting';
import Button from '../common/Button';
import PreviewLayer from '../common/PreviewLayer';
import TabPanel from '../common/TabPanel';

const CARGO_KEY = 'unassigned';

const SCHOOL_GLYPHS = {
  A: 'schoolAbjuration',
  C: 'schoolConjuration',
  D: 'schoolDivination',
  E: 'schoolEnchantment',
  V: 'schoolEvocation',
  I: 'schoolIllusion',
  N: 'schoolNecromancy',
  T: 'schoolTransmutation',
  P: 'schoolPsionic',
};

const SORT_OPTIONS = [
  NAME_SORT,
  { value: 'level', label: 'Level', defaultDir: 'asc' },
  { value: 'time', label: 'Casting Time', defaultDir: 'asc', dirLabels: ['Fastest first', 'Slowest first'] },
  { value: 'range', label: 'Range', defaultDir: 'asc', dirLabels: ['Shortest first', 'Longest first'] },
];

const GROUP_BY_OPTIONS = [
  { value: 'level', label: 'Level' },
  { value: 'school', label: 'School' },
  { value: 'saveAttack', label: 'Roll' },
  { value: 'time', label: 'Time' },
];

const LEVEL_GROUP_OPTIONS = GROUP_BY_OPTIONS.filter((o) => o.value !== 'level');

const NUMBER_LABEL = { dc: 'Save DC', atk: 'Attack' };
const LIMIT_LABEL = { cantrips: 'Cantrips', prepared: 'Prepared', known: 'Book', arcana: 'Arcanum' };
const NO_SLOT_NOTE = 'Cast without expending a spell slot. See the feature text for how often.';
const ORDINAL_SHORT = ['Cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

function signed(n) {
  return n >= 0 ? `+${n}` : `${n}`;
}

/** Todas as magias da origem, com a flag `granted` (sempre preparadas). */
function spellsOf(origin) {
  return [
    ...origin.cantrips.map((s) => ({ ...s, granted: false })),
    ...origin.prepared.map((s) => ({ ...s, granted: false })),
    ...(origin.unprepared ?? []).map((s) => ({ ...s, granted: false })),
    ...(origin.arcanumSpells ?? []).map((s) => ({ ...s, granted: false })),
    ...origin.alwaysPrepared,
  ].filter((s) => s.raw);
}

/** Chave da seção de uma magia no agrupamento ativo. */
function sectionOf(entry, groupBy) {
  const raw = entry.raw;
  switch (groupBy) {
    case 'level':
      return spellLevelLabel(raw.level);
    case 'school':
      return schoolName(raw.school);
    case 'time':
      return castingTimeLabel(raw) || 'Other';
    case 'saveAttack': {
      const sa = saveOrAttack(raw);
      if (sa.kind === 'attack') return `${sa.detail} Attack`;
      if (sa.kind === 'save') return `${sa.detail} Save`;
      return 'No Roll';
    }
    default:
      return null;
  }
}

/** Ordem da seção entre as outras. */
function sectionRank(entry, groupBy) {
  const raw = entry.raw;
  if (groupBy === 'level') return raw.level;
  if (groupBy === 'time') return castingTimeRank(raw);
  return 0;
}

const ALPHA_SECTIONS = new Set(['school', 'saveAttack']);

/** Agrupa uma lista já ordenada em seções. */
function groupRows(list, groupBy) {
  if (groupBy === 'none') return [[null, list]];
  const order = [];
  const map = new Map();
  for (const entry of list) {
    const key = sectionOf(entry, groupBy) || 'Other';
    if (!map.has(key)) {
      map.set(key, []);
      order.push(key);
    }
    map.get(key).push(entry);
  }
  if (ALPHA_SECTIONS.has(groupBy)) order.sort((a, b) => a.localeCompare(b));
  return order.map((key) => [key, map.get(key)]);
}

export default function SpellbookTab({
  character, db, derived, onChangeSpells, onAssignUnassigned, onDiscardUnassigned,
}) {
  const realOrigins = useMemo(() => derived.spellcasting?.origins ?? [], [derived]);
  const cargoOrigin = useMemo(() => {
    const refs = character.unassignedSpells ?? [];
    if (refs.length === 0) return null;
    // ATENÇÃO: a mesma magia pode estar duas vezes no balde; opere pelo cargoIndex.
    const resolved = refs
      .map((ref, i) => ({ ...ref, cargoIndex: i, raw: resolveSpellObj(db, ref.id ?? ref.name, ref.source) }))
      .filter((s) => s.raw);
    if (resolved.length === 0) return null;
    return {
      key: CARGO_KEY,
      kind: CARGO_KEY,
      label: 'Unassigned',
      uid: null,
      ability: null,
      cantrips: [],
      prepared: resolved,
      alwaysPrepared: [],
      cantripLimit: 0,
      prepareLimit: 0,
      maxPrepareLevel: 0,
    };
  }, [character.unassignedSpells, db]);

  const origins = useMemo(
    () => (cargoOrigin ? [...realOrigins, cargoOrigin] : realOrigins),
    [realOrigins, cargoOrigin],
  );
  const [originKey, setOriginKey] = useState(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [groupBy, setGroupBy] = useState('level');
  const [infoKey, setInfoKey] = useState(null);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [prepareOpen, setPrepareOpen] = useState(false);
  const [session, setSession] = useState([]);
  const [replacing, setReplacing] = useState(null);

  const origin = origins.find((o) => o.key === originKey) ?? origins[0];
  const isCargo = origin?.kind === CARGO_KEY;
  const assignTargets = useMemo(
    () => realOrigins.filter((o) => o.kind === 'class' && o.uid),
    [realOrigins],
  );

  const listClass = origin?.spellListClass ?? null;
  const expandedSpells = origin?.expandedSpells ?? null;
  const listNames = useMemo(() => {
    const base = listClass ? classSpellList(db, listClass) : new Set();
    if (!expandedSpells?.size) return base;
    return new Set([...base, ...expandedSpells]);
  }, [db, listClass, expandedSpells]);
  const elsewhere = useMemo(() => preparedElsewhere(derived.spellcasting?.origins, origin?.key), [derived, origin]);
  const who = useMemo(() => (origin?.kind === CARGO_KEY ? null : spellWho(origin, derived.spellcasting, { level: derived.level, prof: derived.proficiencyBonus })), [origin, derived]);
  const pickerEntity = useMemo(
    () =>
      makeSpellEntity(db, {
        preparedElsewhere: elsewhere,
        addedToList: origin?.expandedFrom ?? null,
        addedListClass: listClass,
        who,
      }),
    [db, elsewhere, origin, listClass, who],
  );

  if (origins.length === 0) {
    return (
      <div className={styles.tab}>
        <p className={styles.empty}>
          This character has no spellcasting. Pick a caster class, a lineage or a feat that grants spells.
        </p>
      </div>
    );
  }

  const selectOrigin = (key) => {
    setOriginKey(key);
    setCategory('all');
    setGroupBy('level');
    setInfoKey(null);
  };

  const selectCategory = (cat) => {
    setCategory(cat);
    setGroupBy(cat === 'all' ? 'level' : 'school');
  };

  const all = spellsOf(origin);
  const infoEntry = infoKey ? all.find((s) => s.raw.name === infoKey) : null;

  const levels = [...new Set(all.map((s) => s.raw.level))].sort((a, b) => a - b);

  let visible = category === 'all' ? all : all.filter((s) => s.raw.level === category);
  const q = query.trim().toLowerCase();
  if (q) visible = visible.filter((s) => s.raw.name.toLowerCase().includes(q));

  const sorted = [...visible].sort((a, b) => {
    const s = sectionRank(a, groupBy) - sectionRank(b, groupBy);
    if (s !== 0) return s;
    const sign = sortDir === 'desc' ? -1 : 1;
    if (sortBy === 'level') {
      const l = (a.raw.level - b.raw.level) * sign;
      if (l !== 0) return l;
    } else if (sortBy === 'time') {
      const t = (castingTimeRank(a.raw) - castingTimeRank(b.raw)) * sign;
      if (t !== 0) return t;
    } else if (sortBy === 'range') {
      const r = (rangeRank(a.raw) - rangeRank(b.raw)) * sign;
      if (r !== 0) return r;
    } else {
      return a.raw.name.localeCompare(b.raw.name) * sign;
    }
    return a.raw.name.localeCompare(b.raw.name);
  });

  const byLevel = groupBy === 'level' && !isCargo;
  const rows = groupRows(sorted, groupBy).map(([label, list]) => ({ label, list, level: byLevel ? list[0].raw.level : null }));
  if (byLevel && category === 'all' && !q) {
    const { levels: slotLevels, pact, arcana: secrets } = slotSummary(origin);
    const open = new Set([...slotLevels.map((l) => l.level), ...secrets.map((a) => a.level), ...(pact ? [pact.level] : [])]);
    for (const r of rows) open.delete(r.level);
    for (const level of open) rows.push({ label: spellLevelLabel(level), list: [], level });
    rows.sort((a, b) => a.level - b.level);
  }

  const sectionKey = (label) => `${origin.key}|${category}|${groupBy}|${label}`;
  const toggleSection = (label) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      const key = sectionKey(label);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const cantripCount = origin.cantrips.length;
  const preparedCount = origin.prepared.length;
  const cantripsFull = cantripCount >= origin.cantripLimit;
  const arcana = origin.arcana ?? [];
  const freeArcanumLevels = new Set(arcana.filter((a) => !a.spell).map((a) => a.level));
  const canPrepare = origin.kind === 'class' && (origin.cantripLimit > 0 || origin.prepareLimit > 0);
  const prepareDisabled = cantripsFull && origin.prepareLimit === 0 && freeArcanumLevels.size === 0;

  const replRaw = replacing?.raw ?? null;
  const replIsCantrip = replRaw?.level === 0;
  const replIsArcanum = !!replRaw && replRaw.level > origin.maxPrepareLevel;
  const replIsPrepared = !!replRaw && !replIsCantrip && !replIsArcanum;
  const freeCantripsFull = cantripCount - (replIsCantrip ? 1 : 0) >= origin.cantripLimit;
  const freePreparedFull = preparedCount - (replIsPrepared ? 1 : 0) >= origin.prepareLimit;
  const freeSlots = Math.max(0, origin.cantripLimit - cantripCount) + Math.max(0, origin.prepareLimit - preparedCount);
  const freeArcanumForPick = replIsArcanum ? new Set([...freeArcanumLevels, replRaw.level]) : freeArcanumLevels;

  const about = (stat) => () => showSpellStat({ stat, origin, character, db });
  const casting = derived.spellcasting;
  const slots = slotSummary(origin, casting);
  const bothSlots = slots.total > 0 && !!slots.pact;
  const cells = isCargo ? [] : spellNumbers(origin, derived.proficiencyBonus).map((n) => ({
    key: n.key,
    value: n.key === 'atk' ? signed(n.value) : n.value,
    label: NUMBER_LABEL[n.key],
    title: `What ${NUMBER_LABEL[n.key]} means`,
    onClick: about(n),
  }));
  if (!isCargo && (slots.total > 0 || slots.pact)) {
    cells.push({
      key: 'slots',
      icon: <span className={styles.slotGem} aria-hidden="true" />,
      value: bothSlots ? `${slots.total} + ${slots.pact.count}` : slots.pact ? slots.pact.count : slots.total,
      label: bothSlots ? 'Slots + pact' : slots.pact ? `Pact, ${ORDINAL_SHORT[slots.pact.level]}` : 'Slots',
      title: 'Your spell slots',
      onClick: () => showSpellSlots({ origin, all: casting, character, db }),
    });
  }
  const bars = isCargo ? [] : spellLimits(origin).map((l) => ({
    key: l.key,
    value: `${l.have}/${l.max}`,
    label: LIMIT_LABEL[l.key],
    pct: l.max ? (l.have / l.max) * 100 : 100,
    tone: l.over ? 'danger' : l.missing ? 'warning' : undefined,
    title: `What ${LIMIT_LABEL[l.key]} means`,
    onClick: about(l),
  }));

  const classEntry = origin.uid ? character.classes.find((c) => c.uid === origin.uid) : null;
  const ownedNames = new Set(all.map((s) => s.raw.name.toLowerCase()));
  const inClassList = (raw) => listNames.has(raw.name.toLowerCase());

  const setSpells = (spells) => onChangeSpells?.(origin.uid, spells);

  const addSpell = async (raw) => {
    if (!classEntry) return;
    const warnings = [];
    if (!inClassList(raw)) {
      warnings.push(`${raw.name} is not on the ${origin.spellListClass} spell list.`);
    }
    const from = elsewhere.get(raw.name.toLowerCase());
    if (from) {
      warnings.push(`You already have ${raw.name} from ${from}.`);
    }
    const asUnprepared = raw.level > 0 && raw.level <= origin.maxPrepareLevel && freePreparedFull;
    if (raw.level === 0) {
      if (freeCantripsFull) warnings.push(`You have no free cantrip slots (${cantripCount}/${origin.cantripLimit}).`);
    } else if (raw.level > origin.maxPrepareLevel) {
      if (!freeArcanumForPick.has(raw.level)) {
        warnings.push(`You have no spell slots (or free Mystic Arcanum) of the ${spellLevelLabel(raw.level).toLowerCase()}.`);
      }
    }
    if (warnings.length > 0) {
      const ok = await confirm({
        title: replacing ? 'Prepare this spell instead?' : 'Prepare this spell?',
        message: `${warnings.join(' ')} Prepare it anyway?`,
        confirmLabel: 'Prepare anyway',
      });
      if (!ok) return;
    }
    // ATENÇÃO: a troca é atômica; remover antes de escolher perde a magia ao cancelar.
    const base = (classEntry.spells ?? []).filter(
      (s) => !replacing || String(s.id ?? s.name).toLowerCase() !== replacing.raw.name.toLowerCase(),
    );
    const ref = { id: raw.name, source: raw.source };
    if (asUnprepared) ref.prepared = false;
    setSpells([...base, ref]);
    if (replacing) {
      closePicker();
      return;
    }
    const usesSlot = raw.level === 0 ? !freeCantripsFull : raw.level <= origin.maxPrepareLevel && !freePreparedFull;
    setSession((names) => [...names, raw.name]);
    if (freeSlots - (usesSlot ? 1 : 0) <= 0) closePicker();
  };

  /** Abre o seletor para preparar, em modo múltiplo até as vagas livres acabarem. */
  const openPrepare = () => {
    setSession([]);
    setPrepareOpen(true);
  };

  /** Desfaz, pela faixa do seletor, uma magia adicionada nesta abertura. */
  const undoSessionPick = (name) => {
    const key = name.toLowerCase();
    setSpells((classEntry?.spells ?? []).filter((s) => String(s.id ?? s.name).toLowerCase() !== key));
    setSession((names) => names.filter((n) => n !== name));
  };

  /** Alterna a preparação de uma magia do repertório. */
  const togglePrepared = (entry) => {
    if (!classEntry || entry.granted) return;
    const name = entry.raw.name.toLowerCase();
    const list = classEntry.spells ?? [];
    if (!list.some((s) => String(s.id ?? s.name).toLowerCase() === name)) {
      setSpells([...list, { id: entry.raw.name, source: entry.raw.source }]);
      return;
    }
    setSpells(list.map((s) => (
      String(s.id ?? s.name).toLowerCase() === name
        ? { ...s, prepared: s.prepared === false }
        : s
    )));
  };

  /** Dá origem a uma magia da carga, avisando sem esconder opções. */
  const assignSpell = async (entry) => {
    if (assignTargets.length === 0) return;
    let uid = assignTargets[0].uid;
    if (assignTargets.length > 1) {
      const { action, values } = await ask({
        title: `Assign ${entry.raw.name}`,
        message: 'Which class casts it? It becomes a normal choice of that class, counting against its limits.',
        fields: [{
          type: 'select',
          name: 'uid',
          label: 'Origin',
          options: assignTargets.map((o) => ({ label: o.label, value: o.uid })),
          default: uid,
        }],
        actions: [
          { label: 'Cancel', value: false },
          { label: 'Assign', value: true, tone: 'primary', autoFocus: true },
        ],
      });
      if (!action) return;
      uid = values.uid;
    }
    const target = assignTargets.find((o) => o.uid === uid);
    const name = entry.raw.name.toLowerCase();
    const warnings = [];
    const owned = spellsOf(target).find((s) => s.raw?.name.toLowerCase() === name);
    if (owned) {
      warnings.push(
        owned.granted
          ? `${target.label} already grants ${entry.raw.name}, so assigning it here changes nothing.`
          : `${entry.raw.name} is already among ${target.label}'s spells.`,
      );
    }
    const targetList = classSpellList(db, target.spellListClass);
    const onList = targetList.has(name) || (target.expandedSpells?.has?.(name) ?? false);
    if (!onList) {
      warnings.push(`${entry.raw.name} is not on the ${target.spellListClass} spell list.`);
    }
    if (warnings.length > 0) {
      const ok = await confirm({
        title: 'Assign this spell?',
        message: `${warnings.join(' ')} Assign it anyway?`,
        confirmLabel: 'Assign anyway',
      });
      if (!ok) return;
    }
    onAssignUnassigned?.(uid, entry.cargoIndex);
    setInfoKey(null);
  };

  /** Descarta uma magia da carga, com confirmação. */
  const discardSpell = async (entry) => {
    const ok = await confirm({
      title: `Discard ${entry.raw.name}?`,
      message: 'It will no longer be exported back to Foundry. This cannot be undone.',
      confirmLabel: 'Discard',
      tone: 'danger',
    });
    if (!ok) return;
    onDiscardUnassigned?.(entry.cargoIndex);
    setInfoKey(null);
  };

  /** Fecha o seletor e encerra a troca em andamento. */
  const closePicker = () => {
    setPrepareOpen(false);
    setReplacing(null);
  };

  /** Abre o seletor para escolher a substituta desta magia. */
  const startReplace = (entry) => {
    if (!classEntry || entry.granted) return;
    setReplacing(entry);
    setInfoKey(null);
    setPrepareOpen(true);
  };

  const removeSpell = (entry) => {
    if (!classEntry || entry.granted || entry.free) return;
    const name = entry.raw.name.toLowerCase();
    setSpells((classEntry.spells ?? []).filter((s) => String(s.id ?? s.name).toLowerCase() !== name));
    setInfoKey(null);
  };

  const excludeFromPicker = (raw) => ownedNames.has(raw.name.toLowerCase());

  const pickerLevels = [];
  if (origin.cantripLimit > 0 && !freeCantripsFull) pickerLevels.push('Cantrip');
  if (origin.prepareLimit > 0) {
    for (let l = 1; l <= origin.maxPrepareLevel; l++) pickerLevels.push(String(l));
  }
  for (const l of freeArcanumForPick) pickerLevels.push(String(l));
  const pickerFilterState = {
    class: { [origin.spellListClass]: 'include' },
    level: Object.fromEntries(pickerLevels.map((v) => [v, 'include'])),
    ...(elsewhere.size > 0 ? { owned: { yes: 'exclude' } } : {}),
  };

  return (
    <div className={styles.tab}>
      {origins.length > 1 && (
        <TabBar
          variant="sub"
          fill
          items={origins.map((o) => ({ id: o.key, label: o.label, icon: originIcon(o) }))}
          active={origin.key}
          onChange={selectOrigin}
          ariaLabel="Spell origins"
          data-tour={TUT.TAB_SPELL_ORIGINS}
        />
      )}

      <TabPanel active={origin.key} order={origins.map((o) => o.key)}>
        {cells.length + bars.length > 0 && <StatStrip dataTour={TUT.TAB_SPELL_CARDS} cells={cells} bars={bars} />}

        {isCargo && (
          <p className={styles.cargoNote}>
            These spells came with an imported actor and no class on this sheet can cast them. They are
            kept and exported back to Foundry, but they have no origin, so they count against no limit.
            {assignTargets.length > 0
              ? ' Assign one to a spellcasting class to make it a normal spell of that class.'
              : ' Add a spellcasting class to be able to assign them.'}
          </p>
        )}

        <div className={styles.controls} data-tour={TUT.TAB_SPELL_CONTROLS}>
          <SearchField placeholder="Search spells…" value={query} onChange={setQuery} />
          {canPrepare && (
            <Button
              variant="primary"
              onPage
              className={styles.prepareBtn}
              onClick={openPrepare}
              disabled={prepareDisabled}
              title={prepareDisabled ? 'Remove a spell to prepare another one.' : undefined}
            >
              <Icon name="plus" /> Prepare spell
            </Button>
          )}
        </div>

        <ListControls
          dataTour={TUT.TAB_SPELL_LIST}
          filterOptions={[{ value: 'all', label: 'All spells' }, ...levels.map((lvl) => ({ value: lvl, label: spellLevelLabel(lvl) }))]}
          filter={category}
          onFilter={selectCategory}
          groupOptions={category === 'all' ? GROUP_BY_OPTIONS : LEVEL_GROUP_OPTIONS}
          groupBy={groupBy}
          onGroup={setGroupBy}
          sortOptions={SORT_OPTIONS}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={(value, dir) => {
            setSortBy(value);
            setSortDir(dir);
          }}
        />

        {all.length === 0 ? (
          <p className={styles.empty}>No spells yet.</p>
        ) : sorted.length === 0 ? (
          <p className={styles.empty}>No spells match your search.</p>
        ) : (
          rows.map(({ label, list, level }) => {
            const isCollapsed = label != null && collapsed.has(sectionKey(label));
            return (
              <section key={label ?? 'flat'} className={styles.panel}>
                {label && (
                  <button
                    type="button"
                    className={styles.panelHead}
                    onClick={() => toggleSection(label)}
                    aria-expanded={!isCollapsed}
                  >
                    <span className={styles.panelTitle}>{label}</span>
                    {level != null && slotsAt(origin, level, casting).map((p) => <GroupSlots key={p.kind} pool={p} short={bothSlots} />)}
                    <span
                      className={isCollapsed ? `${styles.panelChevron} ${styles.panelChevronClosed}` : styles.panelChevron}
                      aria-hidden="true"
                    >
                      <Icon name="chevron" />
                    </span>
                  </button>
                )}
                <Collapse open={!isCollapsed}>
                  {list.length === 0 && (
                    <p className={styles.emptyGroup}>
                      {slotsAt(origin, level).some((p) => p.kind === 'arcanum')
                        ? 'Your Mystic Arcanum of this level has no spell yet.'
                        : level > origin.maxPrepareLevel
                          ? 'You cannot prepare spells of this level here. These slots cast lower ones, often stronger.'
                          : 'No spell of this level yet. These slots can also cast a lower one, often stronger.'}
                    </p>
                  )}
                  <ul className={styles.list}>
                    {list.map((entry, i) => {
                      const isArc = !entry.granted && (origin.arcanumLevels ?? []).includes(entry.raw.level);
                      const canPrepareThis = !!classEntry && !entry.granted && !isArc && entry.raw.level > 0 && (origin.changesDaily !== false || entry.prepared === false);
                      return (
                        <SpellRow
                          // ATENÇÃO: a key leva o índice porque a mesma magia pode repetir.
                          key={`${origin.key}|${entry.cargoIndex ?? i}|${entry.raw.name}|${entry.castMode ?? 'pick'}`}
                          entry={entry}
                          origin={origin}
                          showLevel={level == null}
                          arcanum={isArc}
                          thumb={imgUrl(spellEntity.fluff(entry.raw, db)?.images?.[0]?.href)}
                          onInfo={() => setInfoKey(entry.raw.name)}
                          onReplace={classEntry && !entry.granted && !entry.free ? () => startReplace(entry) : null}
                          onTogglePrepared={canPrepareThis ? () => togglePrepared(entry) : null}
                          onAssign={isCargo ? () => assignSpell(entry) : null}
                          assignDisabled={isCargo && assignTargets.length === 0}
                        />
                      );
                    })}
                  </ul>
                </Collapse>
              </section>
            );
          })
        )}
      </TabPanel>

      {infoEntry && (
        <PreviewLayer
          onClose={() => setInfoKey(null)}
          source={infoEntry.raw.source}
          title={infoEntry.raw.name}
          maxWidth={860}
          footer={
            isCargo ? (
              <>
                <Button variant="danger" onClick={() => discardSpell(infoEntry)}>Discard</Button>
                <Button
                  variant="primary"
                  onClick={() => assignSpell(infoEntry)}
                  disabled={assignTargets.length === 0}
                  title={assignTargets.length === 0 ? 'This sheet has no spellcasting class.' : undefined}
                >
                  Assign…
                </Button>
              </>
            ) : !infoEntry.free && !infoEntry.granted && classEntry ? (
              <>
                <Button variant="danger" onClick={() => removeSpell(infoEntry)}>Remove</Button>
                <Button variant="primary" onClick={() => startReplace(infoEntry)}>Change</Button>
              </>
            ) : null
          }
        >
          <DetailView
            entity={spellEntity}
            raw={infoEntry.raw}
            db={db}
            hideHeader
            who={who}
            status={
              isCargo ? (
                assignTargets.length > 0
                  ? 'No origin yet. Assign it to a class to start using it.'
                  : 'No origin, and no spellcasting class to assign it to.'
              ) : infoEntry.free ? (
                <>
                  <Tag tone="accent">Free</Tag>
                  {typeof infoEntry.free === 'string' ? infoEntry.free : origin.label} added it to your spellbook for free. It does not count against your known spells; prepare it like the others.
                </>
              ) : infoEntry.granted ? (
                <>
                  <Tag tone="accent">Always Prepared</Tag>
                  Granted by {origin.label}. It does not count against your prepared spells.
                </>
              ) : classEntry ? (
                `Prepared for ${origin.label}.`
              ) : null
            }
          />
        </PreviewLayer>
      )}

      {prepareOpen && (
        <SelectorPanel
          entity={pickerEntity}
          db={db}
          currentId={null}
          exclude={excludeFromPicker}
          initialFilterState={pickerFilterState}
          heading={replacing ? `Replace ${replacing.raw.name}` : undefined}
          hint={replacing ? 'The spell you pick takes its place. Close to keep the current one.' : undefined}
          onSelect={addSpell}
          onClose={closePicker}
          multi={
            replacing
              ? undefined
              : {
                  total: session.length + freeSlots,
                  chosen: session.map((n) => ({ key: n, label: n })),
                  onRemove: undoSessionPick,
                }
          }
        />
      )}
    </div>
  );
}

/** A fita de preparar: cai sobre a linha quando a magia está preparada. */
function PreparedRibbon({ prepared, onClick, name }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={prepared}
      aria-label={prepared ? `Unprepare ${name}` : `Prepare ${name}`}
      className={prepared ? `${styles.ribbon} ${styles.ribbonOn}` : styles.ribbon}
      onClick={onClick}
      title={prepared ? `Prepared - tap to unprepare ${name}` : `Not prepared - tap to prepare ${name}`}
    >
      <span aria-hidden="true" />
    </button>
  );
}

/** Os espaços de um círculo no cabeçalho do grupo, em gemas; com `onClick`, um botão. */
export function GroupSlots({ pool, short, left = pool.count, onClick = null, title }) {
  const tip = title ?? (pool.kind === 'pact' ? `Pact slots, cast at level ${pool.level}` : undefined);
  const body = (
    <>
      {pool.kind === 'pact' && <span className={styles.groupSlotsLabel}>{short ? 'Pact' : `Pact ${ORDINAL_SHORT[pool.level]}`}</span>}
      {pool.kind === 'arcanum' && <span className={styles.groupSlotsLabel}>Arcanum</span>}
      <Pips left={left} max={pool.count} shape="gem" label={left === pool.count ? `${pool.count} ${pool.kind === 'pact' ? 'pact slots' : pool.kind === 'arcanum' ? 'use per Long Rest' : 'slots'}` : undefined} />
    </>
  );
  if (!onClick) return <span className={styles.groupSlots} title={tip}>{body}</span>;
  return (
    <button
      type="button"
      className={`${styles.groupSlots} ${styles.groupSlotsTap}`}
      title={tip}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {body}
    </button>
  );
}

/** Thumbnail da magia: arte do fluff ou o glyph da escola. */
function SpellThumb({ src, school, tint = null, alt }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return <img className={styles.thumb} src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} />;
  }
  return (
    <span className={tint ? `${styles.thumbGlyph} ${styles.thumbTinted}` : styles.thumbGlyph} style={tint ? { color: tint } : undefined} aria-hidden="true">
      <Icon name={SCHOOL_GLYPHS[school] ?? 'sparkles'} />
    </span>
  );
}

/** O alcance, curto: "60 ft", "15-ft cone". */
const shortRange = (raw) => rangeLabel(raw).replace(/^Self \((.*)\)$/, '$1').replace(/-foot/g, '-ft').replace(/ feet$/, ' ft');

/** O que se rola contra a magia, curto: "Dexterity save", "Ranged attack". */
function rollLabel(raw) {
  const roll = saveOrAttack(raw);
  if (roll.kind === 'attack') return roll.detail === 'Attack' ? 'Attack roll' : `${roll.detail} attack`;
  return roll.kind === 'save' ? `${roll.detail} save` : null;
}

export function SpellRow({ entry, arcanum, thumb, onInfo, onReplace, onTogglePrepared, onAssign, assignDisabled, onCast, castLabel = 'Cast', castDisabled = false, spent = false, usesLeft = null, costTags = null, flash = null, origin = null, showLevel = true }) {
  const raw = entry.raw;
  const ref = useRef(null);
  useFlash(ref, flash, spellTint(raw) ?? 'var(--accent)');
  const time = castingTimeLabel(raw);
  const meta = [!costTags && time !== '1 Action' ? time : null, shortRange(raw), rollLabel(raw)].filter(Boolean);
  const cast = castTypeLabel(entry);
  const marks = spellMarks(entry, { origin });
  const unprepared = !!onTogglePrepared && entry.prepared === false;
  const rowClass = [styles.row, (entry.granted || arcanum) && styles.rowGranted, unprepared && styles.rowUnprepared, spent && styles.rowSpent]
    .filter(Boolean)
    .join(' ');
  return (
    <li ref={ref} className={rowClass}>
      <button type="button" className={styles.rowHit} onClick={onInfo} title={`About ${raw.name}`}>
        <SpellThumb src={thumb} school={raw.school} tint={spellTint(raw)} alt="" />
        <span className={styles.rowText}>
          <span className={styles.rowName}>{raw.name}</span>
          <span className={styles.rowSub}>
            {(costTags ?? []).map((t) => <CostMark key={t.key} cost={t.tone} label={t.label} title={t.title} />)}
            <span className={styles.rowMetaLine}>
              {meta.map((part, i) => (
                <span key={part}>
                  {i > 0 && <span className={styles.metaDot} aria-hidden="true"> • </span>}
                  {part}
                </span>
              ))}
            </span>
            {entry.free && <Tag tone="accent">Free</Tag>}
            {arcanum && <Tag>1/Long Rest</Tag>}
            {cast && cast !== 'Ritual' && <Tag title={entry.usesNote ?? (cast === 'No Spell Slot' ? NO_SLOT_NOTE : undefined)}>{cast}</Tag>}
            {usesLeft && <Tag title="Free uses left">{usesLeft} left</Tag>}
          </span>
        </span>
      </button>
      <div className={styles.rowSide}>
        {marks.length > 0 && (
          <button type="button" className={styles.marks} onClick={() => showSpellMarks(entry, { origin, costs: costTags ?? [] })} title={marks.map((m) => m.name).join(', ')} aria-label={`${raw.name}: ${marks.map((m) => m.name).join(', ')}`}>
            {marks.map((m) => <span key={m.key} className={m.letter ? styles.mark : `${styles.mark} ${styles.markAlways}`} aria-hidden="true">{m.letter ?? <Icon name="check" />}</span>)}
          </button>
        )}
        {showLevel && <span className={styles.rowLevel}>{ORDINAL_SHORT[raw.level] ?? raw.level}</span>}
        {onReplace && (
          <Button icon size="sm" onClick={onReplace} title={`Replace ${raw.name}`} aria-label={`Replace ${raw.name}`}>
            <Icon name="swap" />
          </Button>
        )}
        {onTogglePrepared && <PreparedRibbon prepared={!unprepared} name={raw.name} onClick={onTogglePrepared} />}
        {onCast && (
          <Button size="sm" variant="primary" onClick={onCast} disabled={castDisabled} title={`${castLabel} ${raw.name}`}>
            {castLabel}
          </Button>
        )}
        {onAssign && (
          <Button
            icon
            size="sm"
            variant="primary"
            onClick={onAssign}
            disabled={assignDisabled}
            title={assignDisabled ? 'This sheet has no spellcasting class.' : `Assign ${raw.name} to a class`}
            aria-label={`Assign ${raw.name} to a class`}
          >
            <Icon name="plus" />
          </Button>
        )}
      </div>
    </li>
  );
}
