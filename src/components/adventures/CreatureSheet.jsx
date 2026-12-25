// =============================================================================
// CreatureSheet: a ficha de play mode de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A ficha da criatura (DM-DESIGN-PROPOSAL §4.4), o bloco lido pelo núcleo da criatura
//   (creatureStats) e mostrado como a ficha do play mode do jogador:
//   - a identidade (nome, tamanho e tipo, ND com o XP, fonte; o PB só no card Proficiencies, DDL-0416) e, num grupo, os membros em chips
//     (o escolhido recebe o PV, as condições, os efeitos e os gastos);
//   - os tiles PV (Hurt e Heal, os painéis do jogador), CA, deslocamento e iniciativa (tocar rola);
//   - o último card do log logo abaixo, com os botões dele ("Roll damage", "Apply to");
//   - as ações lendárias em pips; os seis atributos com Check e Save;
//   - Proficiencies; Conditions e Effects (os seletores do play mode);
//   - as abas Actions (por custo, com Attack, o dano e Use; recarga e usos por dia), Features (os traços, com os
//     usos por dia), Spells (cada grupo de conjuração com as magias, DDL-0379), Lore e Log.
//   Desde a M4 a ficha é CONTROLADA: o estado vem do documento de jogo (engine/sceneState) e cada
//   toque grava um evento (`play.record`), com desfazer no log.
//
// FUNÇÕES
//   CreatureSheet({ group, play, actions, history, top, identity, initialMember, layout, used, menu }): a ficha; `identity` vai para o
//     IdentityBlock (a imagem e o nome editável do NPC); `layout` "turn" é a ficha do centro da página de combate (DDL-0388, DDL-0407). Por dentro: target, roll, hurt, heal, mark, setExhaustion,
//     addCustomEffect, pickEffectSource, linkConcentration, startConcentration, askConcentrationSave, saveOf, move(dash).
//     Os botões do turno (DDL-0453): pickTurn(slot) abre a lista do gasto e faz a linha escolhida; castFromTurn(row), takeBasic(name).
//   ActionRow(props): uma ação do bloco, com as rolagens.
//   SpellRow(props), TraitRow(props), levelLabel(level): uma magia de um grupo de conjuração, um traço, o círculo.
//   Por dentro da ficha também: spellLeft(use) (quantos usos sobram de uma magia) e spendTrait(trait, i).
//   profsOf(stats, saveOf): o `derived` do ProficienciesCard montado do bloco.
//   signed(n), clean(name), plain(s), numberOf(val), costOf(section): textos.
//
// DECISÕES E ARMADILHAS
//   - Proficiencies, Conditions e Effects são os cards do jogador (DDL-0373): o ProficienciesCard com o `derived` do
//     bloco (a perícia com o dobro do PB vira Expertise; tocar rola), o ConditionsCard sem níveis (a cena guarda a
//     condição pelo nome) e o EffectsCard sem o efeito próprio. Uma ação é a linha da aba Features do jogador (as
//     classes do SpellbookTab): nome e Tags, o texto na prévia (showFeatureText), os botões e os usos por dia ao lado.
//   - A identidade é o IdentityBlock da ficha do personagem (DDL-0372); os membros de um grupo vêm logo abaixo.
//   - Os tiles são os do jogador (ExpandTile, RollTile, ActButton do PlayTiles, com o CSS da ficha) e os atributos o
//     AbilityCards do jogador (o card abre Check e Save; o Check da criatura rola o teste puro, sem a escolha de perícia).
//   - Fora de uma cena (as abas NPCs e Monsters da aventura) o documento vive só na memória: o mestre
//     testa o monstro; dentro da cena ele fica salvo com ela (useScenePlay).
//   - Os efeitos têm mecânica (DDL-0376): o "Add effect" põe o efeito curado da magia (sourceModifier) ou abre o efeito
//     próprio do jogador (askModifier), e o membro guarda o modificador; a CA, o deslocamento e as defesas do Hurt vêm do
//     memberEffective, as rolagens os somam, e a Exhaustion tem nível (o stepper do card). Uma magia que pede escolha
//     (spellEffectChoice) vai ao efeito próprio, preenchido com o nome.
//   - As magias (DDL-0379) vêm do creatureSpells: um painel por grupo com o custo, a CD, o ataque, o pool do dia em
//     pips e a recarga; cada magia com Attack e o dano quando a mecânica do play mode os acha, e Cast, que gasta o uso
//     e começa a concentração (castSpellEvent). O traço com usos por dia (Legendary Resistance) ganha pips e "Use", e
//     a Legendary Resistance também fica ao lado das ações lendárias.
//   - A concentração (DDL-0378) é a linha do ConditionsCard do jogador: "Concentration" no seletor de condições pergunta
//     no quê, o card tem o save (pergunta a CD) e o fim. Um efeito posto depois com o MESMO nome da magia em que algum
//     membro da cena se concentra fica ligado a ela (linkConcentration; com vários, pergunta de quem) e acaba com ela.
//   - O arranjo de turno (`layout="turn"`, o centro da página de combate, DDL-0388 e DDL-0407) é a MESMA ficha, nunca uma
//     cópia: a cabeça numa linha (o nome do MEMBRO com a fonte do bloco ao lado, a `SourceTag`, e a linha do bloco, sem o
//     IdentityBlock grande; os botões do turno, TurnHud, à direita com o `menu`, ou flutuando no celular, DDL-0453; DDL-0415 a DDL-0418), sem o seletor
//     de membro (cada membro tem a vez dele e a página escolhe pela lista ou pela faixa), e as abas sem History (que é da
//     cena) e sem `stick dock` (a barra presa é a da página). Desde
//     o DDL-0414 a ordem é a da ficha do jogador nos dois arranjos (o pedido do dono): os tiles, as lendárias, os atributos,
//     as proficiências, Conditions e Effects, e só então as abas; antes, no turno, esses vinham depois das ações, dobrados.
//   - O Move do tile (DDL-0414) é o do jogador: em combate o valor é o que sobra na vez, e Move e Dash abrem o MovePanel
//     (askMove); o card (creatureMoveEvent) guarda os pés no membro, e a vez seguinte dele os devolve.
//   - As seções da aba Actions (Actions, Reactions, In combat) e os grupos de magia ficam com o espaço da página
//     entre elas (`.panel` em coluna): coladas, a borda de uma sumia sob o cabeçalho da outra (o Giant Boar, DDL-0414).
//   - Os botões do turno (DDL-0453) são o mesmo gesto da ficha do jogador e tomaram o lugar das marcas de gasto; `used` é o que já foi gasto na
//     rodada. Nada trava: o gasto usado avisa. A ação lendária é gravada antes da rolagem que ela manda fazer.
//   - O último card no arranjo de turno (DDL-0392): fora no desktop largo (a coluna do histórico está ao lado) e quando é
//     do turno ("Combat starts", a vez de outro): no celular fica, com os botões dele ("Roll damage", "Apply to").
//   - As reações (DDL-0391): em combate, a seção Reactions leva a Tag "Reaction used" depois do gasto, cada linha dela gasta
//     a reação (o Attack pelo `reaction` do rollTest, o Use, que aparece mesmo sem usos por dia, pelo spendEvent), e a
//     linha "Opportunity attack" da seção In combat, com o primeiro ataque corpo a corpo do bloco (`melee`), gasta a reação também. Usar com a
//     reação gasta continua possível: a Tag avisa, não trava.
//   - Num grupo em combate, "Own initiative" separa o membro escolhido (rola a iniciativa dele, turno próprio) e "Back
//     to the group" o devolve (actions.split / rejoin, M10); desde o DDL-0416 os dois ficam DENTRO do tile de iniciativa
//     aberto, ao lado do Roll (que rola um teste e não muda a ordem). `initialMember` abre a ficha nele.
//   - Em combate, "Leave combat" é uma linha da seção In combat da aba Actions (`CombatSection`, a mesma do jogador; DDL-0416)
//     e tira da ordem a unidade da ficha (o grupo, ou o membro separado); "Join combat" põe o grupo que está fora (reforços,
//     a fase seguinte; DDL-0384), na cabeça.
//   - Toda rolagem passa pelo diálogo do jogador e anima os dados (actions.rollTest e onDamage, DDL-0375); Shift rola
//     direto. As condições mudam a rolagem pelas CONDITIONS do play mode: Poisoned dá desvantagem no ataque e no
//     teste, Paralyzed falha a salvaguarda de FOR e DES; no diálogo cada uma é uma caixa que o mestre pode desligar.
//   - O ataque grava a chave "membro|seção:i" (`attackKey`): o "Roll damage" do card rola o dano da
//     mesma ação, e o "Apply to" do dano tira os PV dos alvos (useSceneActions).
//   - "Use" numa ação com recarga a gasta; no começo da vez do membro a recarga rola sozinha
//     (nextTurnEvent), e "Roll recharge" fica para rolar fora do combate.
//   - O Multiattack (DDL-0383): a linha dele ganha "Roll attacks" quando o multiattackPlan sabe ler o texto: rola cada
//     ataque da forma escolhida (actions.rollMultiattack), um card por ataque; sem plano, a linha fica só com o texto.
//   - O PV de um membro não passa do máximo nem fica abaixo de 0: o evento já sai preso (hurtEvent).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../common/Button';
import AbilityCards from '../play/AbilityCards';
import ConditionsCard from '../play/ConditionsCard';
import EffectsCard from '../play/EffectsCard';
import ProficienciesCard from '../builder/ProficienciesCard';
import { ActButton, ExpandTile, RollTile } from '../play/PlayTiles';
import { showFeatureText } from '../play/featureText';
import { showDetailPopup } from '../common/detailPopup';
import { ABILITY_FULL, SKILL_LABEL } from '../builder/labels';
import sheet from '../builder/StatsHeader.module.css';
import tiles from '../play/PlayTiles.module.css';
import rows from '../builder/SpellbookTab.module.css';
import IdentityBlock from '../builder/IdentityBlock';
import Token from '../common/Token';
import useArtViewer from '../../hooks/useArtViewer';
import SourceTag from '../common/SourceTag';
import CombatSection from './CombatSection';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import HpBar from '../common/HpBar';
import Pips from '../common/Pips';
import TabBar from '../common/TabBar';
import useTabSwipe from '../../hooks/useTabSwipe';
import Tag from '../common/Tag';
import PlayHistory from '../play/PlayHistory';
import useMediaQuery from '../../hooks/useMediaQuery';
import { PHONE_QUERY, WIDE_QUERY } from '../../breakpoints';
import { turnChoices } from '../../engine/creatureTurn';
import { TurnHud } from '../play/CombatControls';
import { askTurn } from './sceneDialogs';
import { askHeal, askHurt, askModifier, askMove } from '../play/playDialogs';
import SelectorPanel from '../../selector/SelectorPanel';
import conditionEntity from '../../selector/entities/condition';
import effectSourceEntity from '../../selector/entities/effectSource';
import { statBlockEntries, traitList } from '../../selector/entities/creature';
import spellEntity from '../../selector/entities/spell';
import { creatureSpells } from '../../engine/creatureSpells';
import { parseAction } from '../../engine/creature';
import { multiattackPlan } from '../../engine/multiattack';
import { creatureXp } from '../../engine/encounterXp';
import { SKILL_NAME_TO_CODE } from '../../engine/classData';
import { SKILL_ABILITY } from '../../engine/proficiency';
import { conditionId, featureModifier, sourceModifier, spellEffectChoice } from '../../engine/playEffects';
import { roundsOf, withRounds } from '../../engine/playCombat';
import {
  castSpellEvent, concentratingOn, concentrationEvent, creatureMoveEvent, exhaustionEvent, healEvent, hurtEvent, legendaryEvent, markEvent, memberEffective,
  memberMoveLeft, memberPlayState, memberView, rechargeEvent, spendEvent,
  sideOf,
} from '../../engine/sceneState';
import { ask } from '../common/dialog';
import { useData } from '../../data/dataContext';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import card from '../builder/ProficienciesCard.module.css';
import styles from './CreatureSheet.module.css';
import page from '../../pages/Adventure.module.css';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SPEEDS = ['walk', 'fly', 'swim', 'climb', 'burrow'];
const TABS = ['Actions', 'Features', 'Spells', 'Lore', 'History'];
const TURN_LABEL = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction', legendary: 'Legendary Actions' };
const TURN_TABS = ['Actions', 'Features', 'Spells', 'Lore'];

/** "+3" ou "-1". */
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
/** O nome sem as marcas do 5etools ("Poison Breath {@recharge 5}" vira "Poison Breath"). */
const clean = (name) => String(name ?? '').replace(/\s*[{]@recharge[^}]*[}]/g, '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').trim();
/** Um número do bloco ("+5") como número. */
const numberOf = (val) => Number(String(val).replace(/[^-\d]/g, '')) || 0;
/** Sem as marcas do 5etools num texto solto ("darkvision 60 ft." fica, "{@sense blindsight}" vira "blindsight"). */
const plain = (s) => String(s ?? '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1');

/** O `derived` que o ProficienciesCard do jogador lê, montado do bloco (DDL-0373). */
function profsOf(stats, saveOf) {
  const skills = {};
  for (const [name, val] of Object.entries(stats.skills ?? {})) {
    const code = SKILL_NAME_TO_CODE[name.toLowerCase()];
    if (!code) continue;
    const bonus = numberOf(val);
    const pb = stats.pb ?? 0;
    skills[code] = { bonus, proficiency: pb > 0 && bonus - stats.mods[SKILL_ABILITY[code]] >= 2 * pb ? 2 : 1 };
  }
  const d = stats.defenses;
  const each = (key) => (d[key] ?? []).map((x) => traitList([x], key)).filter(Boolean);
  return {
    proficiencyBonus: stats.pb ?? 0,
    proficientSaves: Object.keys(stats.saves ?? {}).filter((a) => ABILITIES.includes(a)),
    saves: Object.fromEntries(ABILITIES.map((a) => [a, saveOf(a)])),
    skills,
    languages: stats.languages.map(plain),
    senseNotes: [
      ...stats.senses.map((s) => plain(s).replace(/^./, (c) => c.toUpperCase())),
      ...(stats.passive != null ? [`Passive Perception ${stats.passive}`] : []),
    ],
    damageTraits: { resist: each('resist'), immune: each('immune'), vulnerable: each('vulnerable') },
    conditionImmunities: each('conditionImmune'),
  };
}
/** A Tag do custo de cada seção. */
const costOf = (section) => ({ actions: ['Action', 'action'], bonus: ['Bonus Action', 'bonus'], reactions: ['Reaction', 'reaction'], legendary: ['Legendary', 'accent'] })[section];

/** Uma ação do bloco na linha da aba Features do jogador: nome e Tags, o texto na prévia, os botões ao lado. */
function ActionRow({ action, section, sectionLabel, source, spent, used, onAttack, onDamage, onSaves, onUse, onRecharge, onMulti }) {
  const [label, tone] = costOf(section);
  const name = clean(action.name);
  const blocked = (action.recharge && spent) || (action.perDay && used >= action.perDay);
  const damage = action.damage.map((d) => `${d.formula}${d.type ? ` ${d.type}` : ''}`).join(' + ');
  const saves = onSaves && action.save?.dc && !action.damage.length && !action.attack;
  const buttons = [
    ...(onMulti ? [{ key: 'multi', label: 'Roll attacks', run: onMulti, primary: true, title: 'Roll every attack of the Multiattack' }] : []),
    ...(action.attack && action.attack.bonus != null ? [{ key: 'attack', label: `Attack ${signed(action.attack.bonus)}`, run: onAttack, primary: true }] : []),
    ...(action.damage.length ? [{ key: 'damage', label: damage, run: onDamage, title: `Roll ${damage}` }] : []),
    ...(saves ? [{ key: 'saves', label: 'Ask for the save', run: onSaves, disabled: blocked, primary: true }] : []),
    ...(!saves && (action.recharge || (action.perDay && !(action.damage.length && !action.attack)) || (section === 'reactions' && !action.attack)) ? [{ key: 'use', label: 'Use', run: onUse, disabled: blocked, primary: !action.attack }] : []),
    ...(action.recharge && spent ? [{ key: 'recharge', label: 'Roll recharge', run: onRecharge }] : []),
  ];
  const preview = () => showFeatureText(
    { name, section: sectionLabel, source, entries: action.text },
    null,
    buttons.filter((b) => !b.disabled).map((b) => ({ label: b.label, run: b.run })),
  );
  return (
    <li className={rows.row}>
      <button type="button" className={rows.rowHit} onClick={preview} title={`About ${name}`}>
        <span className={rows.rowText}>
          <span className={rows.rowName}>{name}</span>
          <span className={rows.rowSub}>
            <Tag tone={tone}>{label}</Tag>
            {action.recharge && <Tag tone={spent ? 'danger' : undefined}>{spent ? 'Spent' : action.recharge === 6 ? 'Recharge 6' : `Recharge ${action.recharge}-6`}</Tag>}
            {action.save && <Tag>{`DC ${action.save.dc ?? '?'} ${action.save.ability.toUpperCase()} save`}</Tag>}
          </span>
        </span>
      </button>
      <div className={rows.rowSide}>
        {action.perDay > 0 && <Pips left={Math.max(0, action.perDay - (used ?? 0))} max={action.perDay} label={`${name}: uses per day`} />}
        {buttons.map((b) => (
          <Button key={b.key} size="sm" variant={b.primary ? 'primary' : 'default'} onClick={b.run} disabled={b.disabled} title={b.title}>
            {b.label}
          </Button>
        ))}
      </div>
    </li>
  );
}

/** O rótulo do círculo de uma magia ("Cantrip", "Level 3"). */
const levelLabel = (level) => (level === 0 ? 'Cantrip' : level != null ? `Level ${level}` : null);

/** Uma magia de um grupo de conjuração, na linha das ações: nome e Tags, a magia na prévia, Attack, o dano e Cast. */
function SpellRow({ row, group, db, left, onCast, onAttack, onDamage }) {
  const action = row.action;
  const blocked = left === 0;
  const damage = (action?.damage ?? []).map((d) => `${d.formula}${d.type ? ` ${d.type}` : ''}`).join(' + ');
  const buttons = [
    ...(action?.attack ? [{ key: 'attack', label: `Attack ${signed(action.attack.bonus)}`, run: onAttack }] : []),
    ...(damage ? [{ key: 'damage', label: damage, run: onDamage, title: `Roll ${damage}` }] : []),
    { key: 'cast', label: 'Cast', run: onCast, disabled: blocked, primary: true },
  ];
  const preview = () => {
    const acts = buttons.filter((b) => !b.disabled).map((b) => ({ label: b.label, value: b.key, tone: b.primary ? 'primary' : undefined }));
    const open = row.raw
      ? showDetailPopup({ entity: spellEntity, raw: row.raw, db, actions: acts })
      : showFeatureText({ name: row.name, section: group.name, entries: [row.tag] }, null, buttons.filter((b) => !b.disabled));
    if (row.raw) open.then((v) => buttons.find((b) => b.key === v)?.run?.());
  };
  return (
    <li className={rows.row}>
      <button type="button" className={rows.rowHit} onClick={preview} title={`About ${row.name}`}>
        <span className={rows.rowText}>
          <span className={rows.rowName}>{row.name}{row.version ? ` (level ${row.version})` : ''}</span>
          <span className={rows.rowSub}>
            {levelLabel(row.level) && <Tag>{levelLabel(row.level)}</Tag>}
            {!row.use && <Tag tone="info">At will</Tag>}
            {row.concentration && <Tag>Concentration</Tag>}
            {action?.save && <Tag>{`DC ${action.save.dc} ${action.save.ability.toUpperCase()} save`}</Tag>}
          </span>
        </span>
      </button>
      <div className={rows.rowSide}>
        {row.use?.max && !row.use.pool && <Pips left={Math.max(0, left ?? row.use.max)} max={row.use.max} label={`${row.name}: uses per day`} />}
        {buttons.map((b) => (
          <Button key={b.key} size="sm" variant={b.primary ? 'primary' : 'default'} onClick={b.run} disabled={b.disabled} title={b.title}>
            {b.label}
          </Button>
        ))}
      </div>
    </li>
  );
}

/** Um traço do bloco na linha das ações: o texto na prévia e, com usos por dia, os pips e "Use". */
function TraitRow({ trait, source, used, onUse }) {
  const name = clean(trait.name);
  const perDay = parseAction(trait).perDay ?? 0;
  const blocked = perDay > 0 && used >= perDay;
  const preview = () => showFeatureText({ name, section: 'Trait', source, entries: trait.entries }, null, perDay && !blocked ? [{ label: 'Use', run: onUse }] : []);
  return (
    <li className={rows.row}>
      <button type="button" className={rows.rowHit} onClick={preview} title={`About ${name}`}>
        <span className={rows.rowText}>
          <span className={rows.rowName}>{name}</span>
          {perDay > 0 && <span className={rows.rowSub}><Tag>{`${perDay}/Day`}</Tag></span>}
        </span>
      </button>
      {perDay > 0 && (
        <div className={rows.rowSide}>
          <Pips left={Math.max(0, perDay - used)} max={perDay} label={`${name}: uses per day`} />
          <Button size="sm" variant="primary" onClick={onUse} disabled={blocked}>Use</Button>
        </div>
      )}
    </li>
  );
}

/**
 * A ficha de play mode de uma criatura (ou de um grupo delas).
 * @param {{ group: object, play: object, actions: object, history: any, top?: any, menu?: any }} props
 */
export default function CreatureSheet({ group, play, actions, history, top = null, identity = {}, initialMember = 0, layout = 'page', used = null, menu = null }) {
  const turnLayout = layout === 'turn';
  const wide = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  const { db } = useData();
  const { stats, raw } = group;
  const [memberIdx, setMemberIdx] = useState(Math.max(0, initialMember));
  const [tab, setTab] = useState('Actions');
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(turnLayout ? TURN_TABS : TABS, tab, setTab, { swipe: !turnLayout });
  const [picker, setPicker] = useState(null);
  const showArt = useArtViewer();
  useEffect(() => {
    if (turnLayout) return undefined;
    const t = setTimeout(() => maybeStartTutorial('creature-play'), 400);
    return () => clearTimeout(t);
  }, [turnLayout]);
  const member = group.members[Math.min(memberIdx, group.members.length - 1)];
  const state = play.state;
  const v = memberView(state, member, group.max);
  const many = group.members.length > 1;
  const who = many ? `${group.name} ${memberIdx + 1}` : group.name;
  const plan = multiattackPlan(stats);

  const xp = creatureXp(raw);
  const line = [
    [stats.size.join(' or '), stats.type ? String(stats.type).replace(/^./, (c) => c.toUpperCase()) : ''].filter(Boolean).join(' '),
    stats.cr != null && `CR ${stats.cr} (${xp.toLocaleString('en-US')} XP)`,
    !turnLayout && stats.source,
  ].filter(Boolean).join(' · ');

  const target = () => ({ member, name: who, max: group.max, defenses: group.defenses });
  const roll = (kind, label, bonus, extra = {}, quick = false) => actions.rollTest({ title: `${who}: ${label}`, label: `${who}: ${label}`, bonus, kind, view: v, quick, ...extra, payload: { member, ...(extra.payload ?? {}) } });
  const eff = memberEffective(stats, v);
  const combatNow = state.combat.on ? state.combat : null;
  const hurt = async () => {
    const res = await askHurt({ title: `Hurt ${who}`, vitals: v, defenses: eff.defenses });
    if (res) play.record(hurtEvent({ state, targets: [target()], amount: res.amount, type: res.type, save: res.save, affectMax: res.affectMax }));
  };
  const heal = async () => {
    const res = await askHeal({ title: `Heal ${who}`, vitals: v, maxNote: 'Raises the maximum for this scene.' });
    if (res) play.record(healEvent({ state, member, name: who, max: group.max, kind: res.kind, amount: res.amount, replace: res.replace }));
  };
  const mark = (what, name, on, modifier = null) => play.record(markEvent({ state, member, name: who, what, mark: name, on, modifier }));
  const setExhaustion = (level) => play.record(exhaustionEvent({ state, member, name: who, level }));
  /** Liga o efeito à concentração de quem se concentra numa magia com o mesmo nome (pergunta quem, se forem vários). */
  const linkConcentration = async (label, modifier) => {
    const casters = concentratingOn(state, label);
    if (!casters.length) return modifier;
    const caster = casters.length === 1 ? casters[0] : await ask({
      title: `Whose ${label}?`,
      message: 'More than one creature is concentrating on it. The effect ends with the concentration of the one you pick.',
      actions: [{ label: 'None', value: null }, ...casters.map((c) => ({ label: actions.nameOf(c), value: c, tone: 'primary' }))],
    });
    if (!caster) return modifier;
    return { ...modifier, concentrationOf: caster, notes: [...(modifier.notes ?? []), `Ends with ${actions.nameOf(caster)}'s concentration`] };
  };
  /** O efeito próprio (o do mestre), já preenchido quando vem de um causador sem efeito curado. */
  const addCustomEffect = async (initial = {}) => {
    const modifier = await askModifier({ rollData: {}, inCombat: !!combatNow, ...initial });
    if (modifier) mark('effect', modifier.label, true, await linkConcentration(modifier.label, withRounds(modifier, { combat: combatNow }, modifier.rounds)));
  };
  /** O causador escolhido no Add effect: a magia com efeito curado entra sozinha, o resto vai ao efeito próprio. */
  const pickEffectSource = async (source) => {
    setPicker(null);
    const rounds = source.kind === 'entity' ? roundsOf(source.raw?.duration) : null;
    const spell = source.categoryLabel === 'Spell';
    const curated = spell && !spellEffectChoice({ name: source.name }) ? sourceModifier(source.name) : null;
    if (curated) mark('effect', source.name, true, await linkConcentration(source.name, withRounds(curated, { combat: combatNow }, rounds)));
    else addCustomEffect({ initialLabel: source.name, initialRounds: rounds });
  };
  /** Começa a concentração no que o mestre digitar (a nova termina a antiga). */
  const startConcentration = async () => {
    const r = await ask({
      title: `${who}: concentrate`,
      message: v.concentration ? `Starting a new one ends ${v.concentration.name} and the effects that depend on it.` : 'What is it concentrating on? Effects with the same name, added later to any creature of the scene, end with it.',
      fields: [{ type: 'text', name: 'spell', label: 'Spell or effect', placeholder: 'e.g. Hold Person' }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Start', value: true, tone: 'primary' }],
    });
    const spell = String(r?.values?.spell ?? '').trim();
    if (r?.action && spell) play.record(concentrationEvent({ state, member, name: who, spell }));
  };
  /** O save de concentração pedido pelo card: pergunta a CD (10 por padrão). */
  const askConcentrationSave = async () => {
    const r = await ask({
      title: `${who}: concentration save`,
      message: 'The DC is 10 or half the damage taken, whichever is higher (up to 30).',
      fields: [{ type: 'text', name: 'dc', label: 'DC', default: '10' }],
      actions: [{ label: 'Cancel', value: false }, { label: 'Roll', value: true, tone: 'primary' }],
    });
    const dc = Number.parseInt(r?.values?.dc, 10);
    if (r?.action && Number.isFinite(dc)) actions.concentrationSave(member, dc);
  };
  const effects = v.effects.map((name) => ({ ...(v.modifiers.find((m) => m.label === name) ?? {}), id: name, label: name }));
  const split = state.combat.on && many && state.initiative[member] != null;
  const unit = state.combat.on ? actions.order.find((u) => u.id === (split ? member : group.id)) ?? null : null;
  const ownInitiative = state.combat.on ? (state.initiative[member] ?? state.initiative[group.id] ?? null) : null;
  const walk = eff.speeds.walk?.feet ?? stats.speed.walk?.number ?? stats.speed.walk ?? 0;
  const moveLeft = memberMoveLeft(v, walk);
  /** O Move e o Dash do tile, pelo painel do jogador. */
  const move = async (dash) => {
    const r = await askMove({ dash, speed: walk, left: moveLeft, cost: dash ? 'action' : null });
    if (r) play.record(creatureMoveEvent({ state, member, name: who, feet: r.feet, speed: walk, dash }));
  };
  const acBase = stats.ac.value ?? null;
  const saveOf = (ab) => (stats.saves?.[ab] != null ? numberOf(stats.saves[ab]) : stats.mods[ab]);
  const abilityRows = ABILITIES.map((ab) => ({ ability: ab, score: stats.scores[ab], mod: stats.mods[ab], save: saveOf(ab), saveProf: stats.saves?.[ab] != null }));

  const meleeIndex = stats.actions.findIndex((a) => a.attack?.kind?.includes('melee'));
  const melee = meleeIndex >= 0 ? { action: stats.actions[meleeIndex], index: meleeIndex } : null;
  const reactionTag = state.combat.on && v.spent.reaction ? <Tag tone="danger">Reaction used</Tag> : null;
  const sections = [['actions', 'Actions'], ['bonus', 'Bonus Actions'], ['reactions', 'Reactions'], ['legendary', 'Legendary Actions']]
    .filter(([k]) => stats[k]?.length);
  const doc = play.doc;
  const last = doc && doc.cursor > 0 ? doc.events[doc.cursor - 1] : null;
  const latest = last && !(turnLayout && (wide || last.kind === 'combat')) ? { ...doc, events: [last], cursor: 1 } : null;
  const profs = profsOf(stats, saveOf);
  const spellGroups = creatureSpells(stats, db);
  /** Quantos usos sobram de uma magia (null à vontade): o pool, a magia, a recarga ou as ações lendárias. */
  const spellLeft = (use) => {
    if (!use) return null;
    if (use.legendary) return legendaryLeft >= use.legendary ? 1 : 0;
    if (use.recharge) return v.spent[use.key] ? 0 : 1;
    return Math.max(0, use.max - (v.spent[use.key] ?? 0));
  };
  const spendTrait = (trait, i) => play.record(spendEvent({ member, name: who, action: { name: clean(trait.name), perDay: parseAction(trait).perDay }, section: 'traits', index: i }));
  const resistIndex = stats.traits.findIndex((t) => /^Legendary Resistance/i.test(t.name) && parseAction(t).perDay);
  const resist = resistIndex >= 0 ? { trait: stats.traits[resistIndex], max: parseAction(stats.traits[resistIndex]).perDay, used: v.spent[`day:traits:${resistIndex}`] ?? 0 } : null;
  const legendaryLeft = Math.max(0, stats.legendaryActions - (v.spent.legendary ?? 0));
  const initiative = ownInitiative;

  const choices = turnLayout ? turnChoices({ stats, view: v, plan, spells: spellGroups }) : null;
  /** Conjura uma magia pelos botões do turno: o gasto, e o que ela rola. */
  const castFromTurn = async ({ group: g, row, index }) => {
    const attackKey = `${member}|spell-${g.index}:${index}`;
    const event = () => castSpellEvent({ state, member, name: who, group: g, row, index });
    if (row.action?.save && !row.action.damage?.length && !row.action.attack) return actions.callSaves(attackKey, event);
    play.record(event());
    if (row.action?.attack) return roll('attack', row.name, row.action.attack.bonus, { payload: { attackKey, name: row.name, economy: g.cost } });
    if (row.action?.damage?.length) return actions.onDamage(attackKey);
    return null;
  };
  /** Uma ação básica (Dash, Disengage, Dodge, Hide, Help). */
  const takeBasic = (name) => {
    if (name === 'Dash') return move(true);
    if (name === 'Hide') return roll('check', 'Hide (Stealth check)', profs.skills.ste?.bonus ?? stats.mods.dex, { ability: 'dex', payload: { economy: 'action' } });
    if (name === 'Dodge') {
      const event = markEvent({ state, member, name: who, what: 'effect', mark: 'Dodge', on: true, modifier: withRounds(featureModifier({ key: 'action:dodge' }), { combat: combatNow }, 1) });
      return play.record({ ...event, payload: { ...event.payload, member, economy: 'action' } });
    }
    return play.record(spendEvent({ member, name: who, action: { name }, section: 'actions', index: 'basic' }));
  };
  /** Um botão do turno: a lista daquele gasto, e o que a linha escolhida faz. */
  const pickTurn = async (slot) => {
    const label = TURN_LABEL[slot];
    const row = await askTurn({ title: `${who}: ${label}`, slotLabel: label, rows: choices[slot], used: !!used?.[slot], markable: slot !== 'legendary' });
    if (!row) return null;
    if (row === 'mark') return play.record(spendEvent({ member, name: who, action: { name: `${label} used` }, section: slot === 'action' ? 'actions' : slot, index: 'mark', reaction: slot === 'reaction' }));
    if (row.kind === 'multi') return actions.rollMultiattack({ member, name: who, stats, plan, view: v });
    if (row.kind === 'basic') return takeBasic(row.name);
    if (row.kind === 'spell') return castFromTurn(row);
    if (row.cost) play.record(legendaryEvent({ member, name: who, mode: 'spend', action: row.name, cost: row.cost }));
    const [section, index] = row.follow != null ? ['actions', row.follow] : [row.section, row.index];
    const a = stats[section][index];
    const attackKey = `${member}|${section}:${index}`;
    const name = clean(a.name);
    if (a.attack?.bonus != null) {
      const key = a.recharge ? `recharge:${section}:${index}` : a.perDay ? `day:${section}:${index}` : null;
      return roll('attack', row.opportunity ? `Opportunity attack: ${name}` : row.cost && row.name !== name ? `${row.name}: ${name}` : name, a.attack.bonus, {
        payload: { attackKey, name, ...(row.cost ? { economy: 'legendary' } : {}) },
        ...(slot === 'reaction' ? { reaction: member } : {}),
        spend: key ? [{ op: 'spend', member, key }] : [],
      });
    }
    if (a.damage.length) return actions.onDamage(attackKey);
    if (a.save?.dc) return actions.callSaves(attackKey);
    return row.cost ? null : play.record(spendEvent({ member, name: who, action: { ...a, name }, section, index, reaction: slot === 'reaction' }));
  };
  const hud = choices && unit ? (
    <TurnHud
      float={phone}
      onPick={pickTurn}
      slots={[
        ...['action', 'bonus', 'reaction'].map((slot) => ({ slot, used: !!used?.[slot], none: !choices[slot].length })),
        ...(stats.legendaryActions > 0 ? [{ slot: 'legendary', used: legendaryLeft === 0, none: !choices.legendary.length, left: legendaryLeft }] : []),
      ]}
    />
  ) : null;

  const memberChips = (
    <div className={styles.chips} role="group" aria-label="Members">
      {group.members.map((m, i) => {
        const mv = memberView(state, m, group.max);
        return (
          <Chip key={m} active={i === memberIdx} struck={mv.down} onClick={() => setMemberIdx(i)}>
            {i + 1} · {mv.down ? 'down' : `${mv.current}/${mv.max}`}
          </Chip>
        );
      })}
    </div>
  );
  const splitButton = split
    ? <ActButton icon="group" label="Back to the group" onClick={() => actions.rejoin(group, member)} title={`${who} acts on the group's initiative again`} />
    : <ActButton icon="dice" label="Own initiative" onClick={() => actions.split(group, member)} title={`Roll an initiative for ${who} alone, a place of its own in the order`} />;
  const joinButton = state.combat.on && !unit
    ? <Button size="sm" variant="primary" onClick={() => actions.joinCombat(group)} title={`Put ${group.name} in the initiative order`}>Join combat</Button>
    : null;
  const rollInitiative = (quick) => roll('initiative', 'initiative', stats.initiative, {}, quick);

  return (
    <div className={turnLayout ? `${styles.sheet} ${styles.turnSheet}` : styles.sheet}>
      {top}
      {turnLayout ? (
        <div className={styles.turnHead}>
          <Token art={group.art} size={56} side={sideOf(state, group)} onClick={group.art?.src ? () => showArt(raw, { img: group.img, name: who }) : null} label={`View ${who}`} />
          <div className={styles.turnTitle}>
            <span className={styles.turnName}>
              <span>{who}<SourceTag className={styles.turnSource} source={stats.source} /></span>
            </span>
            <span className={styles.turnSub}>{line}</span>
          </div>
          {phone && hud}
          {((hud && !phone) || joinButton || menu) && <span className={styles.turnActs}>{!phone && hud}{joinButton}{menu}</span>}
        </div>
      ) : <IdentityBlock {...identity} name={identity.name ?? group.name} sub={line} />}
      {!turnLayout && many && <div className={styles.identity}>{memberChips}</div>}
      {!turnLayout && joinButton && <div className={styles.identity}>{joinButton}</div>}

      <div className={`${sheet.tiles} ${tiles.playTiles}`} data-tour={turnLayout ? undefined : TUT.CREATURE_TILES}>
        <ExpandTile
          value={<>{v.current}<span className={tiles.max}>/{v.max}</span></>}
          label="Hit Points"
          note={v.temp > 0 ? `+${v.temp} temporary` : v.down ? 'Down' : null}
          bar={v.max > 0 ? <HpBar key={member} v={v} className={tiles.hpBar} /> : null}
          title="Heal or hurt"
        >
          <div className={tiles.acts}>
            <ActButton icon="heal" tone="heal" label="Heal" onClick={heal} title="Heal, temporary hit points or a higher maximum" />
            <ActButton icon="hurt" tone="hurt" label="Hurt" onClick={hurt} title="Damage taken" />
          </div>
        </ExpandTile>
        <ExpandTile value={eff.ac ?? acBase ?? '-'} label="Armor Class" note={eff.ac != null && acBase != null && eff.ac !== acBase ? `${acBase} in the stat block` : null}>
          {(stats.ac.text && stats.ac.text !== String(stats.ac.value)) ? (
            <div className={sheet.breakRow}><span className={sheet.bName}>{stats.ac.text}</span></div>
          ) : <p className={sheet.emptyNote}>From the stat block.</p>}
          {effects.filter((m) => Number(m.ac) || Number(m.acMin)).map((m) => (
            <div className={sheet.breakRow} key={m.id}>
              <span className={sheet.bName}>{m.label}</span>
              <span className={sheet.bVal}>{Number(m.ac) ? signed(Number(m.ac)) : `at least ${m.acMin}`}</span>
            </div>
          ))}
        </ExpandTile>
        <ExpandTile
          value={`${combatNow ? moveLeft : walk} ft`}
          label={combatNow ? 'Left this turn' : 'Move'}
          note={eff.speeds.walk && eff.speeds.walk.feet !== eff.speeds.walk.base ? `${eff.speeds.walk.base} ft in the stat block` : null}
          title="The speeds, and the movement this turn in combat"
        >
          {SPEEDS.filter((k) => eff.speeds[k] != null).map((k) => (
            <div className={sheet.breakRow} key={k}>
              <span className={sheet.bName}>{k.replace(/^./, (c) => c.toUpperCase())}</span>
              <span className={sheet.bVal}>{eff.speeds[k].feet} ft</span>
            </div>
          ))}
          <div className={tiles.acts}>
            <ActButton icon="move" label="Move" value={combatNow ? `${moveLeft} ft` : null} onClick={() => move(false)} disabled={!combatNow} title={combatNow ? 'Move this turn (any speed)' : 'In combat (roll initiative first)'} />
            <ActButton icon="dash" label="Dash" value={combatNow && walk ? `+${walk}` : null} onClick={() => move(true)} disabled={!combatNow} title={combatNow ? 'Dash: one more move this turn (uses the action)' : 'In combat (roll initiative first)'} />
          </div>
        </ExpandTile>
        {unit ? (
          <ExpandTile value={initiative ?? signed(stats.initiative)} label={`Initiative · ${signed(stats.initiative)}`} title="The initiative: roll it, or give this one a place of its own">
            <div className={tiles.acts}>
              <ActButton icon="dice" label="Roll" value={signed(stats.initiative)} onClick={(e) => rollInitiative(!!e?.shiftKey)} title="Roll an initiative check (the order does not change)" />
              {many && splitButton}
            </div>
          </ExpandTile>
        ) : (
          <RollTile
            value={initiative ?? signed(stats.initiative)}
            label={initiative != null ? `Initiative · ${signed(stats.initiative)}` : 'Roll initiative'}
            title="Roll the initiative of this creature"
            onRoll={rollInitiative}
          />
        )}
      </div>

      {latest && (
        <div aria-live="polite">
          <PlayHistory doc={latest} onDamage={actions.onDamage} live={{ actionsOf: actions.actionsOf }} days={false} />
        </div>
      )}

      {stats.legendaryActions > 0 && (
        <div className={styles.legendary}>
          <span className={styles.tileLabel}>Legendary actions</span>
          <Pips left={legendaryLeft} max={stats.legendaryActions} />
          <Button size="sm" disabled={legendaryLeft === 0} onClick={() => play.record(legendaryEvent({ member, name: who, mode: 'spend' }))}>Spend</Button>
          <Button size="sm" disabled={legendaryLeft === stats.legendaryActions} onClick={() => play.record(legendaryEvent({ member, name: who, mode: 'refill' }))}>Refill</Button>
        </div>
      )}
      {resist && (
        <div className={styles.legendary}>
          <span className={styles.tileLabel}>Legendary resistance</span>
          <Pips left={Math.max(0, resist.max - resist.used)} max={resist.max} />
          <Button size="sm" disabled={resist.used >= resist.max} onClick={() => spendTrait(resist.trait, resistIndex)} title="Turn a failed saving throw into a success">Use</Button>
        </div>
      )}

      <AbilityCards abilities={abilityRows} onCheck={(ab) => roll('check', `${ABILITY_FULL[ab]} check`, stats.mods[ab], { ability: ab })} onSave={(ab, quick) => roll('save', `${ABILITY_FULL[ab]} save`, saveOf(ab), { ability: ab }, quick)} />

      <ProficienciesCard
        derived={profs}
        onSave={(ab) => roll('save', `${ABILITY_FULL[ab]} save`, saveOf(ab), { ability: ab })}
        onSkill={(code) => roll('check', `${SKILL_LABEL[code]} check`, profs.skills[code].bonus, { ability: SKILL_ABILITY[code] })}
        empty="The stat block lists no proficiencies."
      />

      <div className={`${styles.pair} ${card.side}`}>
        <ConditionsCard
          title={many ? `Conditions · ${who}` : 'Conditions'}
          conditions={memberPlayState(v).conditions}
          concentration={v.concentration}
          combat={null}
          onConcentrationSave={askConcentrationSave}
          onConcentrationEnd={() => play.record(concentrationEvent({ state, member, name: who }))}
          onAdd={() => setPicker('condition')}
          onSet={(id, level) => {
            if (id === 'exhaustion') return setExhaustion(level);
            const name = v.conditions.find((c) => conditionId(c) === id);
            if (name && !level) mark('condition', name, false);
          }}
          onInfo={(id) => {
            const c = conditionEntity.list(db).find((x) => conditionId(x.name) === id);
            if (c) showDetailPopup({ entity: conditionEntity, raw: c, db });
          }}
        />
        <EffectsCard
          title={many ? `Effects · ${who}` : 'Effects'}
          modifiers={effects}
          combat={combatNow}
          onAdd={() => setPicker('effect')}
          onAddCustom={() => addCustomEffect()}
          onRemove={(e) => mark('effect', e, false)}
        />
      </div>

      {turnLayout
        ? <TabBar items={TURN_TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Creature sections" />
        : <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Creature sections" stick dock className={page.tabBar} />}

      <div ref={tabsRef}>
      <div key={tab} className={`${styles.panel} ${tabSlide}`} data-tour={turnLayout ? undefined : TUT.CREATURE_ACTIONS}>
        {tab === 'Actions' && (
          sections.length ? sections.map(([key, label]) => (
            <section key={key} className={rows.panel}>
              <div className={rows.panelHead}>
                <span className={rows.panelTitle}>{label}</span>
                {key === 'reactions' && reactionTag}
              </div>
              <ul className={rows.list}>
                {stats[key].map((a, i) => {
                  const attackKey = `${member}|${key}:${i}`;
                  const named = { ...a, name: clean(a.name) };
                  return (
                    <ActionRow
                      key={`${key}-${a.name}-${i}`}
                      action={a}
                      section={key}
                      sectionLabel={label}
                      source={stats.source}
                      spent={!!v.spent[`recharge:${key}:${i}`]}
                      used={v.spent[`day:${key}:${i}`] ?? 0}
                      onAttack={(e) => roll('attack', named.name, a.attack.bonus, { payload: { attackKey, name: named.name }, ...(key === 'reactions' ? { reaction: member } : {}) }, !!e?.shiftKey)}
                      onDamage={(e) => actions.onDamage(attackKey, { quick: !!e?.shiftKey })}
                      onSaves={() => actions.callSaves(attackKey)}
                      onUse={() => play.record(spendEvent({ member, name: who, action: named, section: key, index: i, reaction: key === 'reactions' }))}
                      onRecharge={() => play.record(rechargeEvent({ member, name: who, action: named, key: `recharge:${key}:${i}` }))}
                      onMulti={key === 'actions' && plan?.index === i ? (e) => actions.rollMultiattack({ member, name: who, stats, plan, view: v, quick: !!e?.shiftKey }) : null}
                    />
                  );
                })}
              </ul>
            </section>
          )) : <p className={styles.muted}>This creature has no actions.</p>
        )}
        {tab === 'Actions' && unit && (
          <CombatSection name={unit.name} onLeave={() => actions.leaveCombat(unit)} aside={melee ? reactionTag : null}>
            {melee && (
              <ActionRow
                action={{ ...melee.action, name: `Opportunity attack: ${clean(melee.action.name)}` }}
                section="reactions"
                sectionLabel="Reaction"
                source={stats.source}
                spent={false}
                used={0}
                onAttack={(e) => roll('attack', `Opportunity attack: ${clean(melee.action.name)}`, melee.action.attack.bonus, { payload: { attackKey: `${member}|actions:${melee.index}`, name: clean(melee.action.name) }, reaction: member }, !!e?.shiftKey)}
                onDamage={(e) => actions.onDamage(`${member}|actions:${melee.index}`, { quick: !!e?.shiftKey })}
                onUse={() => {}}
                onRecharge={() => {}}
                onMulti={null}
              />
            )}
          </CombatSection>
        )}
        {tab === 'Features' && (
          stats.traits.length ? (
            <section className={rows.panel}>
              <ul className={rows.list}>
                {stats.traits.map((t, i) => (
                  <TraitRow key={`${t.name}-${i}`} trait={t} source={stats.source} used={v.spent[`day:traits:${i}`] ?? 0} onUse={() => spendTrait(t, i)} />
                ))}
              </ul>
            </section>
          ) : <p className={styles.muted}>No traits.</p>
        )}
        {tab === 'Spells' && (
          spellGroups.length ? spellGroups.map((g) => {
            const [costLabel, tone] = costOf(g.cost === 'action' ? 'actions' : g.cost === 'reaction' ? 'reactions' : g.cost);
            const poolLeft = g.pool ? Math.max(0, g.pool.max - (v.spent[g.pool.key] ?? 0)) : null;
            const rechargeSpent = g.recharge && !!v.spent[g.recharge.key];
            return (
              <section key={g.index} className={rows.panel}>
                <div className={`${rows.panelHead} ${styles.spellHead}`}>
                  <span className={rows.panelTitle}>{g.name}</span>
                  <Tag tone={tone}>{g.legendary ? `${costLabel} ${g.legendary}` : costLabel}</Tag>
                  {g.dc != null && <Tag>{`DC ${g.dc}`}</Tag>}
                  {g.attack != null && <Tag>{`${signed(g.attack)} to hit`}</Tag>}
                  {g.pool && <Pips left={poolLeft} max={g.pool.max} label={`${g.name}: uses${g.pool.rest ? ' per long rest' : ' per day'}`} />}
                  {g.recharge && <Tag tone={rechargeSpent ? 'danger' : undefined}>{rechargeSpent ? 'Spent' : g.recharge.value === 6 ? 'Recharge 6' : `Recharge ${g.recharge.value}-6`}</Tag>}
                  {rechargeSpent && (
                    <Button size="xs" onClick={() => play.record(rechargeEvent({ member, name: who, action: { name: g.name, recharge: g.recharge.value }, key: g.recharge.key }))}>Roll recharge</Button>
                  )}
                </div>
                {g.rows.length ? (
                  <ul className={rows.list}>
                    {g.rows.map((row, si) => {
                      const attackKey = `${member}|spell-${g.index}:${si}`;
                      return (
                        <SpellRow
                          key={`${row.name}-${si}`}
                          row={row}
                          group={g}
                          db={db}
                          left={spellLeft(row.use)}
                          onCast={() => play.record(castSpellEvent({ state, member, name: who, group: g, row, index: si }))}
                          onAttack={(e) => roll('attack', row.name, row.action.attack.bonus, { payload: { attackKey, name: row.name, ...(['action', 'bonus', 'reaction'].includes(g.cost) ? { economy: g.cost } : {}) } }, !!e?.shiftKey)}
                          onDamage={(e) => actions.onDamage(attackKey, { quick: !!e?.shiftKey })}
                        />
                      );
                    })}
                  </ul>
                ) : <div className={styles.spellText}><EntryContent entries={g.header} /></div>}
              </section>
            );
          }) : <p className={styles.muted}>This creature casts no spells.</p>
        )}
        {tab === 'Lore' && <EntryContent entries={statBlockEntries(raw, { vitals: true })} />}
        {tab === 'History' && history}
      </div>
      </div>

      {picker === 'condition' && (
        <SelectorPanel
          entity={conditionEntity}
          db={db}
          currentId={null}
          heading={`Add a condition to ${who}`}
          exclude={(c) => v.conditions.includes(c.name)}
          onSelect={(c) => {
            setPicker(null);
            if (conditionId(c.name) === 'exhaustion') setExhaustion(Math.max(1, v.exhaustion));
            else if (conditionId(c.name) === 'concentration') startConcentration();
            else mark('condition', c.name, true);
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'effect' && (
        <SelectorPanel
          entity={effectSourceEntity}
          db={db}
          currentId={null}
          heading={`What caused the effect on ${who}?`}
          onSelect={pickEffectSource}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}
