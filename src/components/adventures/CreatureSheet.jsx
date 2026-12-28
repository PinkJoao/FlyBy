// =============================================================================
// CreatureSheet: a ficha de play mode de um monstro ou NPC (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A ficha da criatura, o bloco lido pelo núcleo (creatureStats), no arranjo, com as peças do CreatureParts:
//   - o retrato em cena com a vida dele (LivePortrait, PortraitLife), o nome e a linha do bloco; num grupo, os membros em chips (o escolhido recebe o PV, as condições e os gastos);
//   - os cartões do personagem: PV, CA, deslocamento e iniciativa, e os seis atributos que viram e mostram Check e Save;
//   - as lendárias em pips, "+ Condition" e "+ Effect"; os cards de condições e efeitos só quando há algum;
//   - as perícias, e o resto do bloco numa frase;
//   - as abas: Actions (por custo, com o texto na linha, e os traços no fim), Spells quando conjura e Notes quando há notas.
//     Com uma aba só não há barra.
//   Desde a M4 a ficha é CONTROLADA: o estado vem do documento de jogo (engine/sceneState) e cada
//   toque grava um evento (`play.record`), com desfazer no log.
//
// FUNÇÕES
//   CreatureSheet({ group, play, actions, identity, initialMember, layout, used, menu, onMember }): a ficha; `identity.onImage` é o toque na
//     imagem; `layout` "turn" é a ficha do centro da página de combate. Por dentro: target, roll, changeHp,
//     recordHurt, recordHeal, mark, setExhaustion,
//     addCustomEffect, pickEffectSource, linkConcentration, startConcentration, askConcentrationSave, saveOf, move(dash);
//     as janelas dos números: legendaryLine, resistLine.
//     Os botões do turno: pickTurn(slot) abre a lista do gasto e faz a linha escolhida; castFromTurn(row), takeBasic(name).
//   ActionRow(props): uma ação do bloco, com as rolagens.
//   SpellRow(props), TraitRow(props), levelLabel(level): uma magia de um grupo de conjuração, um traço, o círculo.
//   Por dentro da ficha também: spellLeft(use) (quantos usos sobram de uma magia) e spendTrait(trait, i).
//   signed(n), clean(name), saveLabel(save), costOf(section): textos.
//
// DECISÕES E ARMADILHAS
//   - Conditions e Effects são o cartão do jogador (StatusCard). Vazio, ele some: 88% dos monstros cabem numa tela
//     sem ele.
//   - O histórico não é aba nem o último evento é um card: está na barra do pé e na coluna, e o "Roll damage" e o "Apply to"
//     vêm no cartão do resultado (RollResult). Sobra na ficha só o teste de concentração que um dano pediu fora do combate.
//   - O texto da ação fica na linha: sem ele o mestre abria uma janela por ação. O bloco inteiro está no menu ("Full stat block").
//   - Fora de uma cena (as abas NPCs e Monsters da aventura) o documento vive só na memória: o mestre
//     testa o monstro; dentro da cena ele fica salvo com ela (useScenePlay).
//   - Os efeitos têm mecânica: o "Add effect" põe o efeito curado da magia (sourceModifier) ou abre o efeito
//     próprio do jogador (askModifier), e o membro guarda o modificador; a CA, o deslocamento e as defesas do Hurt vêm do
//     memberEffective, as rolagens os somam, e a Exhaustion tem nível (o stepper do card). Uma magia que pede escolha
//     (spellEffectChoice) vai ao efeito próprio, preenchido com o nome.
//   - As magias vêm do creatureSpells: um painel por grupo com o custo, a CD, o ataque, o pool do dia em
//     pips e a recarga; cada magia com Attack e o dano quando a mecânica do play mode os acha, e Cast, que gasta o uso
//     e começa a concentração (castSpellEvent). O traço com usos por dia (Legendary Resistance) ganha pips e "Use", e
//     a Legendary Resistance também fica ao lado das ações lendárias.
//   - A concentração é a linha da ConditionsList do jogador: "Concentration" no seletor de condições pergunta
//     no quê, o card tem o save (pergunta a CD) e o fim. Um efeito posto depois com o MESMO nome da magia em que algum
//     membro da cena se concentra fica ligado a ela (linkConcentration; com vários, pergunta de quem) e acaba com ela.
//   - O arranjo de turno (`layout="turn"`, o centro da página de combate) é a MESMA ficha, nunca uma
//     cópia: o nome do MEMBRO, os botões do turno (TurnHud) à direita com o `menu`, ou flutuando no celular, sem o
//     seletor de membro (cada membro tem a vez dele e a página escolhe pela lista ou pela faixa), e as abas sem `stick dock` (a
//     barra presa é a da página). A ordem é a mesma nos dois arranjos.
//   - O Move do tile é o do jogador: em combate o valor é o que sobra na vez, e Move e Dash abrem o MovePanel
//     (askMove); o card (creatureMoveEvent) guarda os pés no membro, e a vez seguinte dele os devolve.
//   - As seções da aba Actions (Actions, Reactions, In combat) e os grupos de magia ficam com o espaço da página
//     entre elas (`.panel` em coluna): coladas, a borda de uma sumia sob o cabeçalho da outra (o Giant Boar).
//   - Os botões do turno são o mesmo gesto da ficha do jogador e tomaram o lugar das marcas de gasto; `used` é o que já foi gasto na
//     rodada. Nada trava: o gasto usado avisa. A ação lendária é gravada antes da rolagem que ela manda fazer.
//   - O último card no arranjo de turno: fora no desktop largo (a coluna do histórico está ao lado) e quando é
//     do turno ("Combat starts", a vez de outro): no celular fica, com os botões dele ("Roll damage", "Apply to").
//   - As reações: em combate, a seção Reactions leva a Tag "Reaction used" depois do gasto, cada linha dela gasta
//     a reação (o Attack pelo `reaction` do rollTest, o Use, que aparece mesmo sem usos por dia, pelo spendEvent), e a
//     linha "Opportunity attack" da seção In combat, com o primeiro ataque corpo a corpo do bloco (`melee`), gasta a reação também. Usar com a
//     reação gasta continua possível: a Tag avisa, não trava.
//   - Num grupo em combate, "Own initiative" separa o membro escolhido (rola a iniciativa dele, turno próprio) e "Back
//     to the group" o devolve (actions.split / rejoin, M10) os dois ficam DENTRO do tile de iniciativa
//     aberto, ao lado do Roll (que rola um teste e não muda a ordem). `initialMember` abre a ficha nele.
//   - Em combate, "Leave combat" é uma linha da seção In combat da aba Actions (`CombatSection`, a mesma do jogador)
//     e tira da ordem a unidade da ficha (o grupo, ou o membro separado); "Join combat" põe o grupo que está fora (reforços,
//     a fase seguinte), na cabeça.
//   - Toda rolagem passa pelo diálogo do jogador e anima os dados (actions.rollTest e onDamage); Shift rola
//     direto. As condições mudam a rolagem pelas CONDITIONS do play mode: Poisoned dá desvantagem no ataque e no
//     teste, Paralyzed falha a salvaguarda de FOR e DES; no diálogo cada uma é uma caixa que o mestre pode desligar.
//   - O ataque grava a chave "membro|seção:i" (`attackKey`): o "Roll damage" do card rola o dano da
//     mesma ação, e o "Apply to" do dano tira os PV dos alvos (useSceneActions).
//   - "Use" numa ação com recarga a gasta; no começo da vez do membro a recarga rola sozinha
//     (nextTurnEvent), e "Roll recharge" fica para rolar fora do combate.
//   - O Multiattack: a linha dele ganha "Roll attacks" quando o multiattackPlan sabe ler o texto: rola cada
//     ataque da forma escolhida (actions.rollMultiattack), um card por ataque; sem plano, a linha fica só com o texto.
//   - O PV de um membro não passa do máximo nem fica abaixo de 0: o evento já sai preso (hurtEvent).
// -----------------------------------------------------------------------------

import { abilityName } from '../../engine/abilityNames';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '../common/Button';
import StatusCard from '../play/StatusCard';
import { showFeatureText } from '../play/featureText';
import { bodyActs } from '../play/bodyActs';
import { showDetailPopup } from '../common/detailPopup';
import { ABILITY_FULL, SKILL_LABEL } from '../builder/labels';
import AbilityCards from '../play/AbilityCards';
import { AcCard, HpCard, MoveCard } from '../play/PlayTiles';
import ActButton from '../common/ActButton';
import { StatCard, StatGrid, StatTop } from '../common/StatCard';
import PortraitLife from '../common/PortraitLife';
import FoldedSheet from '../common/FoldedSheet';
import { pageTop } from '../common/pageTop';
import { flareOf } from '../common/flareOf';
import { creatureHue } from './creatureHue';
import { Claws, CreatureHead, FactLine, LineRow, LineSection, SkillRow, RechargeDie } from './CreatureParts';
import { factsOf, numberOf, skillsOf } from './creatureFacts';
import useArtViewer from '../../hooks/useArtViewer';
import CombatSection from './CombatSection';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import Pips from '../common/Pips';
import TabBar from '../common/TabBar';
import useTabSwipe from '../../hooks/useTabSwipe';
import Tag from '../common/Tag';
import useMediaQuery from '../../hooks/useMediaQuery';
import { PHONE_QUERY } from '../../breakpoints';
import { turnChoices } from '../../engine/creatureTurn';
import { TurnHud } from '../play/CombatControls';
import { askTurn } from './sceneDialogs';
import { askNumber } from '../common/numberDialog';
import { askHeal, askHp, askHurt, askModifier, askMove, askUntil } from '../play/playDialogs';
import SelectorPanel from '../../selector/SelectorPanel';
import conditionEntity from '../../selector/entities/condition';
import effectSourceEntity from '../../selector/entities/effectSource';
import spellEntity from '../../selector/entities/spell';
import { creatureSpells } from '../../engine/creatureSpells';
import { creatureWho } from '../../engine/spellReading';
import { parseAction } from '../../engine/creature';
import { multiattackPlan } from '../../engine/multiattack';
import { creatureXp } from '../../engine/encounterXp';
import { SKILL_ABILITY } from '../../engine/proficiency';
import { conditionId, featureModifier, sourceModifier, spellEffectChoice } from '../../engine/playEffects';
import { roundsOf, standFeet, withRounds } from '../../engine/playCombat';
import { jumpReach, moveText, moveWays } from '../../engine/playMove';
import { damageText } from '../../engine/strikes';
import { burnEvent, chokeEvent, putOutEvent } from '../../engine/trials';
import { untilText } from '../../engine/until';
import { grappleDc } from '../../engine/unarmed';
import { HIDE_DC, hiddenModifier } from '../../engine/hiding';
import {
  castSpellEvent, concentratingOn, concentrationEvent, creatureMoveEvent, creatureStandEvent, exhaustionEvent, healEvent, hurtEvent, legendaryEvent, legendaryOps, markEvent, memberEffective,
  memberLabel, memberMoveLeft, memberPlayState, memberView, rechargeEvent, spendEvent,
  sideOf,
} from '../../engine/sceneState';
import { ask } from '../common/dialog';
import { useData } from '../../data/dataContext';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import { strikeTotal, turnMarks } from '../../engine/turnMarks';
import { spaceOf } from '../../engine/creatureSize';
import { askSize } from './sizeDialog';
import parts from './CreatureParts.module.css';
import styles from './CreatureSheet.module.css';
import page from '../../pages/Adventure.module.css';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const TURN_LABEL = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction', legendary: 'Legendary Actions' };

/** "+3" ou "-1". */
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
/** O nome sem as marcas do 5etools ("Poison Breath {@recharge 5}" vira "Poison Breath"). */
const clean = (name) => String(name ?? '').replace(/\s*[{]@recharge[^}]*[}]/g, '').replace(/[{]@\w+ ([^|}]+)[^}]*[}]/g, '$1').trim();
/** "DC 15 Constitution save". */
const saveLabel = (save) => `DC ${save.dc ?? '?'} ${abilityName(save.ability)} save`;

/** Uma ação do bloco: o texto, e os botões do que ela rola ou gasta. */
function ActionRow({ action, section, sectionLabel, source, spent, used, onAttack, onDamage, onSaves, onUse, onRecharge, onMulti, out = false, claws = null, die = null }) {
  const name = clean(action.name);
  const blocked = out || (action.recharge && spent) || (action.perDay && used >= action.perDay);
  const damage = damageText(action.damage);
  const saves = onSaves && action.save?.dc && !action.damage.length && !action.attack;
  const buttons = [
    ...(onMulti ? [{ key: 'multi', label: 'Roll attacks', run: onMulti, primary: true, title: 'Roll every attack of the Multiattack' }] : []),
    ...(action.attack && action.attack.bonus != null ? [{ key: 'attack', label: `Attack ${signed(action.attack.bonus)}`, run: onAttack, primary: true }] : []),
    ...(action.damage.length ? [{ key: 'damage', label: damage, run: onDamage, title: `Roll ${damage}` }] : []),
    ...(saves ? [{ key: 'saves', label: saveLabel(action.save), run: onSaves, disabled: blocked, primary: true, title: 'Choose who makes the saving throw' }] : []),
    ...(!saves && (action.recharge || (action.perDay && !(action.damage.length && !action.attack)) || section === 'legendary' || (section === 'reactions' && !action.attack)) ? [{ key: 'use', label: 'Use', run: onUse, disabled: blocked, primary: !action.attack }] : []),
    ...(action.recharge && spent ? [{ key: 'recharge', label: 'Roll recharge', run: onRecharge }] : []),
  ];
  const preview = () => showFeatureText(
    { name, section: sectionLabel, source, entries: action.text },
    null,
    buttons.filter((b) => !b.disabled).map((b) => ({ label: b.label, run: b.run })),
  );
  return (
    <LineRow
      name={name}
      onName={preview}
      entries={action.text}
      acts={buttons}
      pips={action.perDay > 0 ? <Pips shape="gem" left={Math.max(0, action.perDay - (used ?? 0))} max={action.perDay} label={`${name}: uses per day`} /> : null}
      tags={(
        <>
          {claws}
          {action.recharge && <><Pips shape="gem" left={spent ? 0 : 1} max={1} label={spent ? 'Spent until it recharges' : 'Ready'} /><RechargeDie roll={die} /></>}
          {action.recharge && <Tag tone={spent ? 'danger' : undefined}>{spent ? 'Spent' : action.recharge === 6 ? 'Recharge 6' : `Recharge ${action.recharge}-6`}</Tag>}
          {action.save && !saves && <Tag>{saveLabel(action.save)}</Tag>}
        </>
      )}
    />
  );
}

/** O custo de um grupo de conjuração. */
const COST_TAG = { action: ['Action', 'action'], bonus: ['Bonus Action', 'bonus'], reaction: ['Reaction', 'reaction'], legendary: ['Legendary', 'accent'] };
/** O rótulo do círculo de uma magia ("Cantrip", "Level 3"). */
const levelLabel = (level) => (level === 0 ? 'Cantrip' : level != null ? `Level ${level}` : null);

/** Uma magia de um grupo de conjuração, na linha das ações: nome e Tags, a magia na prévia, Attack, o dano e Cast. */
function SpellRow({ row, group, stats, db, left, onCast, onAttack, onDamage }) {
  const action = row.action;
  const blocked = left === 0;
  const damage = damageText(action?.damage);
  const buttons = [
    ...(action?.attack ? [{ key: 'attack', label: `Attack ${signed(action.attack.bonus)}`, run: onAttack }] : []),
    ...(damage ? [{ key: 'damage', label: damage, run: onDamage, title: `Roll ${damage}` }] : []),
    { key: 'cast', label: 'Cast', run: onCast, disabled: blocked, primary: true },
  ];
  const preview = () => {
    const acts = buttons.filter((b) => !b.disabled).map((b) => ({ label: b.label, value: b.key, tone: b.primary ? 'primary' : undefined }));
    const open = row.raw
      ? showDetailPopup({ entity: spellEntity, raw: row.raw, db, who: creatureWho(stats, group, row.version ?? row.raw.level), status: row.version ? `${stats.name}, cast at level ${row.version}` : stats.name, actions: acts })
      : showFeatureText({ name: row.name, section: group.name, entries: [row.tag] }, null, buttons.filter((b) => !b.disabled));
    if (row.raw) open.then((v) => buttons.find((b) => b.key === v)?.run?.());
  };
  return (
    <LineRow
      name={`${row.name}${row.version ? ` (level ${row.version})` : ''}`}
      nameTitle={`About ${row.name}`}
      onName={preview}
      acts={buttons}
      pips={row.use?.max && !row.use.pool ? <Pips shape="gem" left={Math.max(0, left ?? row.use.max)} max={row.use.max} label={`${row.name}: uses per day`} /> : null}
      tags={(
        <>
          {levelLabel(row.level) && <Tag>{levelLabel(row.level)}</Tag>}
          {!row.use && <Tag tone="info">At will</Tag>}
          {row.concentration && <Tag>Concentration</Tag>}
          {action?.save && <Tag>{saveLabel(action.save)}</Tag>}
        </>
      )}
    />
  );
}

/** Um traço do bloco, com os usos por dia. */
function TraitRow({ trait, source, used, onUse }) {
  const name = clean(trait.name);
  const perDay = parseAction(trait).perDay ?? 0;
  const acts = perDay ? [{ key: 'use', label: 'Use', run: onUse, primary: true, disabled: used >= perDay }] : [];
  return (
    <LineRow
      name={name}
      onName={() => showFeatureText({ name, section: 'Trait', source, entries: trait.entries }, null, acts.filter((a) => !a.disabled))}
      entries={trait.entries}
      acts={acts}
      pips={perDay ? <Pips shape="gem" left={Math.max(0, perDay - used)} max={perDay} label={`${name}: uses per day`} /> : null}
    />
  );
}

/**
 * A ficha de play mode de uma criatura (ou de um grupo delas).
 * @param {{ group: object, play: object, actions: object, identity?: object, initialMember?: number, layout?: 'page'|'turn', used?: object|null, menu?: any, onMember?: (member: string) => void, fold?: { slot: Element|null, head: Function }|null }} props
 */
export default function CreatureSheet({ group: own, play, actions, identity = {}, initialMember = 0, layout = 'page', used = null, menu = null, onMember = null, fold = null }) {
  const turnLayout = layout === 'turn';
  const phone = useMediaQuery(PHONE_QUERY);
  const { db } = useData();
  const [memberIdx, setMemberIdx] = useState(Math.max(0, initialMember));
  const member = own.members[Math.min(memberIdx, own.members.length - 1)];
  const group = actions.blockOf(member) ?? own;
  const { stats, raw } = group;
  const [tab, setTab] = useState('Actions');
  const spellGroups = creatureSpells(stats, db);
  const tabs = ['Actions', ...(spellGroups.some((g) => g.of == null) ? ['Spells'] : []), ...(group.notes ? ['Notes'] : [])];
  const shown = tabs.includes(tab) ? tab : 'Actions';
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(tabs, shown, setTab, { swipe: !turnLayout && tabs.length > 1 });
  const [picker, setPicker] = useState(null);
  const showArt = useArtViewer();
  useEffect(() => {
    if (turnLayout) return undefined;
    const t = setTimeout(() => maybeStartTutorial('creature-play'), 400);
    return () => clearTimeout(t);
  }, [turnLayout]);
  const state = play.state;
  const v = memberView(state, member, group.max);
  const many = group.members.length > 1;
  const who = memberLabel(group, member);
  const plan = multiattackPlan(stats);

  const xp = creatureXp(raw);
  const line = [
    stats.cr != null && `CR ${stats.cr} (${xp.toLocaleString('en-US')} XP)`,
    stats.pb != null && `PB ${signed(stats.pb)}`,
  ].filter(Boolean);
  const kind = [stats.size.join(' or '), stats.type ? String(stats.type).replace(/^./, (c) => c.toUpperCase()) : ''].filter(Boolean).join(' ');
  const hue = creatureHue(stats.type);
  const openSize = spaceOf(stats.size) ? () => askSize({ sizes: stats.size, name: group.name, art: group.art, hue }) : null;

  const target = () => ({ member, name: who, max: group.max, defenses: group.defenses });
  const roll = (kind, label, bonus, extra = {}, quick = false) => actions.rollTest({ title: `${who}: ${label}`, label: `${who}: ${label}`, bonus, kind, view: v, quick, ...extra, payload: { member, ...(extra.payload ?? {}) } });
  const eff = memberEffective(stats, v);
  const combatNow = state.combat.on ? state.combat : null;
  const recordHurt = (r) => play.record(hurtEvent({ state, targets: [target()], amount: r.amount, type: r.type, save: r.save, affectMax: r.affectMax, fell: r.fell ?? 0, mercy: !!r.mercy }));
  const recordHeal = (r) => play.record(healEvent({ state, member, name: who, max: group.max, kind: r.kind, amount: r.amount, replace: r.replace }));
  /** Os PV: um número num toque, ou o painel completo de Hurt e de Heal. */
  const changeHp = async ({ top = false } = {}) => {
    const r = await askHp({ vitals: v, defenses: eff.defenses, dice: false, status: medals.map((m) => m.label), ac: eff.ac ?? acBase, top });
    if (r?.open === 'top') return pageTop();
    if (r?.kind === 'hurt') return recordHurt(r);
    if (r?.kind === 'heal') return recordHeal(r);
    if (r?.open === 'hurt') {
      const res = await askHurt({ title: `Hurt ${who}`, vitals: v, defenses: eff.defenses, mercy: true });
      if (res) recordHurt(res);
    } else if (r?.open === 'heal') {
      const res = await askHeal({ title: `Heal ${who}`, vitals: v, maxNote: 'Raises the maximum for this scene.' });
      if (res) recordHeal(res);
    }
    return null;
  };
  const mark = (what, name, on, modifier = null, until = null) => play.record(markEvent({ state, member, name: who, what, mark: name, on, modifier, until }));
  /** Põe uma condição, com o prazo dela num combate. */
  const addCondition = async (name) => {
    const { turnMember, clock } = actions;
    const time = await askUntil({ name, target: { key: member, name: who }, source: turnMember ? { key: turnMember, name: actions.nameOf(turnMember) } : null, clock });
    if (time) mark('condition', name, true, null, time.until);
  };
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
  const standCost = standFeet(walk);
  const reach = jumpReach(stats);
  const proneMark = v.conditions.find((c) => conditionId(c) === 'prone') ?? null;
  const standUp = () => play.record(creatureStandEvent({ state, member, name: who, mark: proneMark, feet: standCost, speed: walk }));
  /** O Move e o Dash do tile, pelo painel do jogador. */
  const move = async (dash) => {
    const ways = moveWays({ speeds: eff.speeds, reach, prone: !!proneMark, standFeet: standCost });
    const r = await askMove({ dash, ways, leftOf: (speed) => memberMoveLeft(v, speed), moved: v.spent.move ?? 0, prone: !!proneMark, cost: dash ? 'action' : null });
    if (!r) return;
    if (r.way.pose === 'stand') standUp();
    else if (r.way.pose === 'drop') mark('condition', 'Prone', true);
    else play.record(creatureMoveEvent({ state, member, name: who, feet: r.cost, speed: r.way.speed, text: moveText(r.way, r.feet, r.cost), dash }));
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
  const marks = combatNow ? turnMarks(doc, member, group.id) : { strikes: 0, recharges: {} };
  const last = doc && doc.cursor > 0 ? doc.events[doc.cursor - 1] : null;
  /** A concentração que o último dano pôs em dúvida: fora do combate não há a faixa de lembretes. */
  const due = !turnLayout && last ? actions.actionsOf(last).filter((a) => a.label.startsWith('Concentration')) : [];
  const skills = skillsOf(stats);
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

  const rows = turnChoices({ stats, view: v, plan, spells: spellGroups });
  const choices = turnLayout ? rows : null;
  /** Conjura uma magia: o gasto, os alvos e o que ela rola, num gesto só. */
  const castFromTurn = async ({ group: g, row, index }) => {
    const attackKey = `${member}|spell-${g.index}:${index}`;
    const event = () => castSpellEvent({ state, member, name: who, group: g, row, index });
    if (row.action?.save && !row.action.damage?.length && !row.action.attack) return actions.callSaves(attackKey, event);
    play.record(event());
    if (row.action?.attack) return roll('attack', row.name, row.action.attack.bonus, { payload: { attackKey, name: row.name, economy: g.cost } });
    if (row.action?.damage?.length) return actions.onDamage(attackKey);
    return null;
  };
  /** O Hide que chegou a 15 esconde. */
  const hide = (event) => {
    if (event.rolls.total < HIDE_DC) return event;
    const { ops, payload } = markEvent({ state, member, name: who, what: 'effect', mark: 'Hidden', on: true, modifier: hiddenModifier(event.rolls.total) });
    return { ...event, ops: [...event.ops, ...ops], payload: { ...event.payload, lines: [...(event.payload.lines ?? []), ...(payload.lines ?? [])] } };
  };
  /** Uma ação básica (Dash, Disengage, Dodge, Hide, Help). */
  const takeBasic = (name) => {
    if (name === 'Dash') return move(true);
    if (name === 'Hide') return roll('check', 'Hide (Stealth check)', skills.find((k) => k.code === 'ste')?.bonus ?? stats.mods.dex, { ability: 'dex', payload: { economy: 'action' }, also: hide });
    if (name === 'Dodge') {
      const event = markEvent({ state, member, name: who, what: 'effect', mark: 'Dodge', on: true, modifier: withRounds(featureModifier({ key: 'action:dodge' }), { combat: combatNow }, 1) });
      return play.record({ ...event, payload: { ...event.payload, member, economy: 'action' } });
    }
    return play.record(spendEvent({ member, name: who, action: { name }, section: 'actions', index: 'basic' }));
  };
  /** Escapar de quem agarra: a melhor entre Athletics e Acrobatics contra a CD do golpe. */
  const escapeGrapple = () => {
    const dc = grappleDc(doc, member);
    const best = ['ath', 'acr'].map((code) => ({ code, bonus: skills.find((k) => k.code === code)?.bonus ?? stats.mods[SKILL_ABILITY[code]] })).reduce((a, b) => (b.bonus > a.bonus ? b : a));
    const held = v.conditions.find((c) => conditionId(c) === 'grappled');
    roll('check', `Escape a Grapple (${SKILL_LABEL[best.code]} check)`, best.bonus, {
      ability: SKILL_ABILITY[best.code],
      payload: combatNow ? { economy: 'action' } : {},
      also: (event) => {
        if (!dc) return event;
        const free = event.rolls.total >= dc;
        const line = `${event.rolls.total} against DC ${dc}: ${free ? 'free' : 'still held'}`;
        return { ...event, ops: [...event.ops, ...(free ? [{ op: 'condition', member, name: held, on: false }] : [])], payload: { ...event.payload, lines: [...(event.payload.lines ?? []), line] } };
      },
    });
  };
  /** Um botão do turno: a lista daquele gasto, e o que a linha escolhida faz. */
  const pickTurn = async (slot) => {
    const label = TURN_LABEL[slot];
    const row = await askTurn({ title: `${who}: ${label}`, slotLabel: label, rows: choices[slot], used: !!used?.[slot], markable: slot !== 'legendary' });
    if (!row) return null;
    if (row !== 'mark') return takeRow(row, slot);
    return play.record(spendEvent({ member, name: who, action: { name: `${label} used` }, section: slot === 'action' ? 'actions' : slot, index: 'mark', reaction: slot === 'reaction' }));
  };
  /** Faz o que uma linha do turno diz: o gasto sai com a rolagem ou com o pedido de salvaguarda. */
  const takeRow = async (row, slot) => {
    if (row.kind === 'multi') return actions.rollMultiattack({ member, name: who, stats, plan, view: v });
    if (row.kind === 'basic') return takeBasic(row.name);
    if (row.kind === 'spell') return castFromTurn(row);
    if (row.cast) return castFromTurn(row.cast);
    const paid = row.cost ? legendaryOps(member, row.cost, row.once) : [];
    const [section, index] = row.follow != null ? ['actions', row.follow] : [row.section, row.index];
    const a = stats[section][index];
    const attackKey = `${member}|${section}:${index}`;
    const name = clean(a.name);
    if (a.attack?.bonus != null) {
      const key = a.recharge ? `recharge:${section}:${index}` : a.perDay ? `day:${section}:${index}` : null;
      return roll('attack', row.opportunity ? `Opportunity attack: ${name}` : row.cost && row.name !== name ? `${row.name}: ${name}` : name, a.attack.bonus, {
        payload: { attackKey, name, ...(row.cost ? { economy: 'legendary' } : {}) },
        ...(slot === 'reaction' ? { reaction: member } : {}),
        spend: [...(key ? [{ op: 'spend', member, key }] : []), ...paid],
      });
    }
    if (a.damage.length) return actions.onDamage(attackKey, { spend: paid });
    if (a.save?.dc) return actions.callSaves(attackKey, null, paid);
    return play.record(row.cost ? legendaryEvent({ member, name: who, mode: 'spend', action: row.name, cost: row.cost, once: row.once }) : spendEvent({ member, name: who, action: { ...a, name }, section, index, reaction: slot === 'reaction' }));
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
          <Chip key={m} active={i === memberIdx} struck={mv.down} onClick={() => { setMemberIdx(i); onMember?.(m); }}>
            {String(m).match(/#(\d+)$/)?.[1] ?? i + 1} · {mv.down ? 'down' : `${mv.current}/${mv.max}`}
          </Chip>
        );
      })}
    </div>
  );
  const joinButton = state.combat.on && !unit
    ? <Button size="sm" variant="primary" onClick={() => actions.joinCombat(group)} title={`Put ${group.name} in the initiative order`}>Join combat</Button>
    : null;
  const rollInitiative = (quick) => roll('initiative', 'initiative', stats.initiative, {}, quick);

  const acFrom = effects.filter((m) => Number(m.ac) || Number(m.acMin));
  const warded = acFrom.some((m) => Number(m.ac) > 0);
  const acText = String(stats.ac.text ?? '');
  const acRows = [
    [acText.match(/[(](.+)[)]/)?.[1]?.replace(/^./, (c) => c.toUpperCase()) ?? 'Stat block', acBase ?? '-'],
    ...acFrom.map((m) => [m.label, Number(m.ac) ? signed(Number(m.ac)) : `at least ${m.acMin}`, true]),
  ];
  const legendaryLine = async () => {
    const r = await askNumber(`${legendaryLeft} of ${stats.legendaryActions} legendary actions left`, {
      note: 'They come back at the start of its turn.',
      acts: [
        { value: 'spend', icon: 'sparkles', label: 'Spend one', disabled: legendaryLeft === 0 },
        { value: 'refill', icon: 'undo', label: 'Refill', disabled: legendaryLeft === stats.legendaryActions },
      ],
    });
    if (r) play.record(legendaryEvent({ member, name: who, mode: r }));
  };
  const resistLine = async () => {
    const left = Math.max(0, resist.max - resist.used);
    const r = await askNumber(`${left} of ${resist.max} legendary resistances left`, {
      note: 'Turns a failed saving throw into a success.',
      acts: [{ value: 'use', icon: 'sparkles', label: 'Use one', disabled: !left }],
    });
    if (r) spendTrait(resist.trait, resistIndex);
  };
  const ownPlace = unit && many;
  const medals = [
    ...(v.concentration ? [{ id: 'concentration', label: `concentration on ${v.concentration.name}`, onEnd: () => play.record(concentrationEvent({ state, member, name: who })) }] : []),
    ...(v.exhaustion ? [{ id: 'exhaustion', label: 'Exhaustion', onEnd: () => setExhaustion(0) }] : []),
    ...v.conditions.map((name) => ({ id: conditionId(name) ?? name, label: name, onEnd: () => mark('condition', name, false) })),
  ];
  const flare = last && last.payload?.member === member && doc.cursor === doc.events.length ? flareOf(last) : null;
  const hasStatus = v.conditions.length > 0 || v.exhaustion > 0 || !!v.concentration || effects.length > 0;
  const tag = (label, left, max, onClick) => (
    <button type="button" className={styles.pipTap} data-press onClick={onClick} aria-label={`${label}: ${left} of ${max} left`}><span>{label}</span><Pips shape="gem" left={left} max={max} label="" /></button>
  );

  return (
    <div className={styles.sheet}>
      {fold?.slot && createPortal(
        <FoldedSheet
          key={member}
          src={group.art?.src}
          icon={group.art?.icon}
          hue={hue}
          seed={`${raw.name}|${raw.source}`}
          name={who}
          sub={line[0]}
          hp={v}
          live
          onHp={changeHp}
          ac={eff.ac ?? acBase}
          acRows={acRows}
          ward={warded}
          status={medals}
          turn={!!unit && state.combat.turn === unit.id}
        />,
        fold.slot,
      )}
      <CreatureHead
        headRef={fold?.head ?? null}
        art={group.art}
        hue={hue}
        seed={`${raw.name}|${raw.source}`}
        size={turnLayout ? 66 : 88}
        life={<PortraitLife key={member} round hp={v} ward={warded} medals={medals} flare={flare} stamp="Slain" />}
        side={turnLayout ? sideOf(state, group) : null}
        artLabel={turnLayout || group.art?.src ? `View ${who}` : 'Add a picture'}
        onArt={identity.onImage ?? (group.art?.src ? () => showArt(raw, { img: group.img, name: who }) : null)}
        name={turnLayout ? who : group.name}
        source={stats.source}
        sub={<>{openSize ? <button type="button" className={parts.sizeTap} onClick={openSize} title="Its size beside a person">{kind}</button> : kind}{line.map((x) => ` · ${x}`)}</>}
        aside={(!phone && hud) || joinButton || menu ? <>{!phone && hud}{joinButton}{menu}</> : null}
      />
      {phone && hud}
      {!turnLayout && many && memberChips}

      <StatTop>
        <StatGrid key={member} tour={turnLayout ? undefined : TUT.CREATURE_TILES}>
          <HpCard hp={v} note={v.down ? 'Down' : null} onTap={() => changeHp()} />
          <AcCard ac={eff.ac ?? acBase} baseAc={acBase} rows={acRows} />
          <MoveCard combat={!!combatNow} speed={walk} baseSpeed={eff.speeds.walk?.base ?? walk} speeds={eff.speeds} reach={reach} moveLeft={moveLeft} onMove={() => move(false)} onDash={() => move(true)} />
          <StatCard
            value={initiative ?? signed(stats.initiative)}
            small={initiative != null ? ` ${signed(stats.initiative)}` : null}
            label={initiative != null ? 'Initiative' : 'Roll initiative'}
            mark="dice"
            title={ownPlace ? 'Roll it, or give this one a place of its own' : 'Roll initiative'}
            onRoll={rollInitiative}
            body={ownPlace ? (
              <>
                <ActButton icon="dice" label="Roll" value={signed(stats.initiative)} title="An initiative check; the order does not change" onClick={(e) => rollInitiative(e.shiftKey)} />
                {split
                  ? <ActButton icon="undo" label="Rejoin" title={`${who} acts on the initiative of the group again`} onClick={() => actions.rejoin(group, member)} />
                  : <ActButton icon="plus" label="Own turn" title={`A place of its own in the order for ${who}`} onClick={() => actions.split(group, member)} />}
              </>
            ) : null}
          />
        </StatGrid>
        <AbilityCards
          checkRolls
          abilities={abilityRows}
          onCheck={(ab, quick) => roll('check', `${ABILITY_FULL[ab]} check`, stats.mods[ab], { ability: ab }, quick)}
          onSave={(ab, quick) => roll('save', `${ABILITY_FULL[ab]} save`, saveOf(ab), { ability: ab }, quick)}
        />
      </StatTop>

      <div className={styles.marks}>
        {stats.legendaryActions > 0 && tag('Legendary actions', legendaryLeft, stats.legendaryActions, legendaryLine)}
        {resist && tag('Legendary resistance', Math.max(0, resist.max - resist.used), resist.max, resistLine)}
        {due.map((a) => <Button key={a.label} size="sm" variant="primary" onClick={a.onClick}>{a.label}</Button>)}
        {!hasStatus && <Chip add onClick={() => setPicker('condition')} title={`Add a condition to ${who}`}>Condition</Chip>}
        {!hasStatus && <Chip add onClick={() => setPicker('effect')} title={`Add an effect to ${who}`}>Effect</Chip>}
      </div>

      {hasStatus && (
        <StatusCard
          who={many ? who : null}
          conditions={{
            conditions: memberPlayState(v).conditions,
            concentration: v.concentration,
            combat: null,
            onConcentrationSave: askConcentrationSave,
            onConcentrationEnd: () => play.record(concentrationEvent({ state, member, name: who })),
            stand: combatNow ? { feet: standCost, left: moveLeft, onStand: standUp } : null,
            escape: escapeGrapple,
            acts: bodyActs({
              onPutOut: () => play.record(putOutEvent({ member, name: who })),
              onBurn: () => play.record(burnEvent({ state, target: { ...target(), defenses: eff.defenses } })),
              onChoke: () => play.record(chokeEvent({ state, member, name: who })),
            }),
            onAdd: () => setPicker('condition'),
            noteOf: (id) => {
              const time = v.until?.[v.conditions.find((c) => conditionId(c) === id)];
              return time ? untilText(time) : null;
            },
            onSet: (id, level) => {
              if (id === 'exhaustion') return setExhaustion(level);
              const name = v.conditions.find((c) => conditionId(c) === id);
              if (name && !level) mark('condition', name, false);
            },
            onInfo: (id) => {
              const c = conditionEntity.list(db).find((x) => conditionId(x.name) === id);
              if (c) showDetailPopup({ entity: conditionEntity, raw: c, db });
            },
          }}
          effects={{ modifiers: effects, combat: combatNow, onAdd: () => setPicker('effect'), onAddCustom: () => addCustomEffect(), onRemove: (e) => mark('effect', e, false) }}
        />
      )}

      <SkillRow skills={skills} onSkill={(code, quick) => roll('check', `${SKILL_LABEL[code]} check`, skills.find((k) => k.code === code).bonus, { ability: SKILL_ABILITY[code], skill: code }, quick)} />
      <FactLine facts={factsOf(stats)} />

      {tabs.length > 1 && <TabBar items={tabs.map((t) => ({ id: t, label: t }))} active={shown} onChange={openTab} ariaLabel="Creature sections" {...(turnLayout ? {} : { stick: true, dock: true, className: page.tabBar })} />}

      <div ref={tabsRef}>
      <div key={shown} className={`${styles.panel} ${tabSlide}`} data-tour={turnLayout ? undefined : TUT.CREATURE_ACTIONS}>
        {shown === 'Actions' && (
          sections.length ? sections.map(([key, label]) => (
            <LineSection key={key} title={label} aside={key === 'reactions' ? reactionTag : null}>
                {stats[key].map((a, i) => {
                  const attackKey = `${member}|${key}:${i}`;
                  const named = { ...a, name: clean(a.name) };
                  const row = key === 'legendary' ? rows.legendary.find((r) => r.section === key && r.index === i) : null;
                  return (
                    <ActionRow
                      key={`${key}-${a.name}-${i}`}
                      action={a}
                      section={key}
                      sectionLabel={label}
                      source={stats.source}
                      out={!!row?.out}
                      spent={!!v.spent[`recharge:${key}:${i}`]}
                      used={v.spent[`day:${key}:${i}`] ?? 0}
                      onAttack={(e) => roll('attack', named.name, a.attack.bonus, { payload: { attackKey, name: named.name }, ...(key === 'reactions' ? { reaction: member } : {}) }, !!e?.shiftKey)}
                      onDamage={(e) => actions.onDamage(attackKey, { quick: !!e?.shiftKey })}
                      onSaves={() => (row ? takeRow(row, 'legendary') : actions.callSaves(attackKey))}
                      onUse={() => (row ? takeRow(row, 'legendary') : a.damage.length && !a.attack ? actions.onDamage(attackKey) : play.record(spendEvent({ member, name: who, action: named, section: key, index: i, reaction: key === 'reactions' })))}
                      onRecharge={() => play.record(rechargeEvent({ member, name: who, action: named, key: `recharge:${key}:${i}` }))}
                      claws={combatNow && key === 'actions' && plan?.index === i ? <Claws made={marks.strikes} total={strikeTotal(plan, marks.strikes)} /> : null}
                      die={marks.recharges[`recharge:${key}:${i}`]}
                      onMulti={key === 'actions' && plan?.index === i ? (e) => actions.rollMultiattack({ member, name: who, stats, plan, view: v, quick: !!e?.shiftKey }) : null}
                    />
                  );
                })}
            </LineSection>
          )) : <p className={styles.muted}>This creature has no actions.</p>
        )}
        {shown === 'Actions' && stats.traits.length > 0 && (
          <LineSection title="Traits">
            {stats.traits.map((t, i) => <TraitRow key={`${t.name}-${i}`} trait={t} source={stats.source} used={v.spent[`day:traits:${i}`] ?? 0} onUse={() => spendTrait(t, i)} />)}
          </LineSection>
        )}
        {shown === 'Actions' && unit && (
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
        {shown === 'Spells' && (
          spellGroups.filter((g) => g.of == null).map((g) => {
            const [costLabel, tone] = COST_TAG[g.cost];
            const poolLeft = g.pool ? Math.max(0, g.pool.max - (v.spent[g.pool.key] ?? 0)) : null;
            const rechargeSpent = g.recharge && !!v.spent[g.recharge.key];
            return (
              <LineSection
                key={g.index}
                title={g.name}
                aside={(
                  <>
                  <Tag tone={tone}>{g.legendary ? `${costLabel} ${g.legendary}` : costLabel}</Tag>
                  {g.dc != null && <Tag>{`DC ${g.dc}`}</Tag>}
                  {g.attack != null && <Tag>{`${signed(g.attack)} to hit`}</Tag>}
                  {g.pool && <Pips shape="gem" left={poolLeft} max={g.pool.max} label={`${g.name}: uses${g.pool.rest ? ' per long rest' : ' per day'}`} />}
                  {g.recharge && <><Pips shape="gem" left={rechargeSpent ? 0 : 1} max={1} label={rechargeSpent ? 'Spent until it recharges' : 'Ready'} /><RechargeDie roll={marks.recharges[g.recharge.key]} /></>}
                  {g.recharge && <Tag tone={rechargeSpent ? 'danger' : undefined}>{rechargeSpent ? 'Spent' : g.recharge.value === 6 ? 'Recharge 6' : `Recharge ${g.recharge.value}-6`}</Tag>}
                  {rechargeSpent && (
                    <Button size="xs" onClick={() => play.record(rechargeEvent({ member, name: who, action: { name: g.name, recharge: g.recharge.value }, key: g.recharge.key }))}>Roll recharge</Button>
                  )}
                  </>
                )}
              >
                {g.rows.length ? g.rows.map((row, si) => {
                      const attackKey = `${member}|spell-${g.index}:${si}`;
                      return (
                        <SpellRow
                          key={`${row.name}-${si}`}
                          row={row}
                          group={g}
                          stats={stats}
                          db={db}
                          left={spellLeft(row.use)}
                          onCast={() => castFromTurn({ group: g, row, index: si })}
                          onAttack={(e) => roll('attack', row.name, row.action.attack.bonus, { payload: { attackKey, name: row.name, ...(['action', 'bonus', 'reaction'].includes(g.cost) ? { economy: g.cost } : {}) } }, !!e?.shiftKey)}
                          onDamage={(e) => actions.onDamage(attackKey, { quick: !!e?.shiftKey })}
                        />
                      );
                    }) : <li className={styles.spellText}><EntryContent entries={g.header} /></li>}
              </LineSection>
            );
          })
        )}
        {shown === 'Notes' && <p className={styles.notes}>{group.notes}</p>}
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
            else addCondition(c.name);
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
