// =============================================================================
// PlayerActs: o que um jogador acabou de fazer, pronto para o mestre aplicar
// =============================================================================
// O QUE FAZ
//   No centro da tela, sobre as telas da cena, um cartão por ação que chegou da ficha de um jogador (CardStage): o ataque contra a CA
//   do alvo (Hit ou Miss), o dano já com a conta de cada alvo (Apply), a salvaguarda que os alvos rolam antes, ou a cura. E um por golpe de
//   monstro com alvo (engine/strikes): o resultado contra a CA com "Roll damage", e o dano com "Apply".
//
// FUNÇÕES
//   PlayerActs(props): `actions` (useSceneActions) e `sceneId`. As ações em fila, a mais antiga primeiro.
//   actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run, callHits }): o cartão, com o rascunho do turno (draftOf) e as salvaguardas já roladas.
//   castingCard(casting, unit, stoppers, foes): a magia que um jogador começou a lançar e um monstro pode parar (useFoeReactions).
//   Swing({ swing }): por dentro, o golpe que a CA decide: responde uma vez, assim que chega.
//   strikeCard({ item, unit, actions, marks }): o ataque de um monstro; o que errou some sozinho, com "It hits instead".
//   marksOf(id, act, member, name): por dentro, a salvaguarda que segue o golpe (a garra do ghoul, o Topple), num chip ligado, ou as
//     condições que o texto cita, em chips desligados. baseOf(name): o nome sem o número.
//   lateCard({ card, item, act, chosen, change }): por dentro, o que muda no cartão de um combate que acabou. awayCard(save, unit, actions): a salvaguarda de quem está fora.
//   spellOf(db, act): a magia, ou a feature curada (Turn Undead), da lista de fontes, para as condições e os efeitos dela virem junto; null para o resto.
//   capital(text): com a primeira letra maiúscula. coverOf(act): a cobertura ao lado da CA (" +2 half cover").
//
// DECISÕES E ARMADILHAS
//   - Nada muda sem o toque do mestre (N7). "Change" abre a janela por etapas do turno já preenchida: cobertura, outro alvo, outro número.
//   - A CA conhecida decide o golpe do jogador sozinha: o acerto só aparece ao mestre com o dano, com "It misses instead" ao lado, e o erro
//     já fica gravado. Os PV continuam a mudar só no Apply. Espera o Hit ou Miss dele o golpe de CA desconhecida, o que uma reação
//     muda, o que chegou tarde, o desfeito (`held`) e todos, com "I call each hit" ligado.
//   - Uma rolagem com quanto cada alvo leva (os dardos do Magic Missile) é um cartão só; "Change" a separa, um cartão por alvo.
//   - Hit num ataque só avisa o jogador e o cartão se cala até o dano chegar; Miss já grava o turno.
//   - As salvaguardas roladas moram aqui, não no cartão: guardar com "Later" e voltar não as rola de novo.
//   - A reação de um monstro só aparece quando ele a tem livre e ela serve: a magia que ele pode parar vem num cartão com tempo, antes do cartão dela; o
//     Parry, num chip do ataque, e só se muda o resultado.
//   - Enquanto o jogador rola contra um Counterspell, o que essa magia faz espera.
//   - O pedido para entrar na sessão vem antes, no alto da tela.
//   - O cartão do golpe mostra o prazo de reação do alvo (`about`), e o jogador que agiu sabe que o mestre está com o cartão (`waits`).
//   - Só na cena da sessão: ao espiar outra, o cartão espera.
//   - O que ficou preso numa queda chega com a etiqueta de quando foi: "Round 2", ou "Late", de um combate que acabou, que só se
//     aplica com o toque do mestre, e o jogador lê o que foi feito. Nenhum dos dois gasta a ação do turno de agora.
//   - Quem está fora não segura a mesa: o mestre rola a salvaguarda dele com o bônus que a ficha mandou.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useData } from '../../data/dataContext';
import { actText, ageOf, draftOf, hitOfAct, resultText, handLines } from '../../engine/sessionAct';
import sourceEntity from '../../selector/entities/source';
import useSessionStore, { dropCasting, keepAct, ruleAct, sayResult, splitTargets, takeAct } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { actionDraft, hitOf, logOf, withSource } from '../adventures/composerDraft';
import { conditionsIn, riderOf, startsFire, strikeOutcome } from '../../engine/strikes';
import { masteryRider, riderText } from '../../engine/mastery';
import { namesOf } from '../../engine/targetNames';
import { endsOnDamage, readTime } from '../../engine/until';
import { REACT_MS } from '../../session/beats';
import { coverBonus, coverText } from '../../engine/situation';
import { ABILITY_NAME } from '../../engine/playChecks';
import CardStage from './CardStage';

const coverOf = (act) => (act.cover ? ` ${coverBonus(act.cover) ? `+${coverBonus(act.cover)} ` : ''}${coverText(act.cover)}` : '');
/** O nome do bloco, sem o número do membro ("Ghoul 2"). */
const baseOf = (name) => name.replace(/ \d+$/, '');
const MANY = 8;
const STOPPERS = 3;
const NONE = [];
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** A magia de uma ação, na lista de fontes do turno. */
function spellOf(db, act) {
  const name = act.name.replace(/ \(.*$/, '');
  if (act.key.startsWith('use:')) return sourceEntity.list(db).find((e) => e.kind === 'curated' && name.toLowerCase().endsWith(e.key)) ?? null;
  if (!act.key.startsWith('spell:')) return null;
  const found = sourceEntity.list(db).filter((e) => e.kind === 'spell' && e.name === name);
  return found.find((e) => e.source === 'XPHB') ?? found[0] ?? null;
}

/** O cartão do ataque de um monstro, já julgado pela CA. */
function strikeCard({ item, unit, actions, marks }) {
  const { act } = item;
  const { strikes } = actions;
  const [on] = actions.targets.filter((t) => act.targets.includes(t.key));
  const outcome = strikeOutcome(act, on?.ac);
  const action = strikes.actionOf(act.key);
  const again = action?.save?.dc && `Then a DC ${action.save.dc} ${ABILITY_NAME[action.save.ability.slice(0, 3).toLowerCase()]} save${marks.rider ? ` or ${marks.rider.conditions.join(' and ')}` : ''}`;
  const harms = !!action?.damage?.length;
  const land = () => actions.applyPlayer(unit, logOf({ ...draftOf(actionDraft(null), act, actions.targets), effects: marks.effects, riders: marks.riders }, actions.targets), item);
  const card = {
    about: act.id,
    title: `${unit.name} ${{ miss: 'misses', hit: 'hits', crit: 'hits' }[outcome] ?? 'attacks'} ${on?.name ?? 'someone'}`,
    faces: [unit, on].filter(Boolean),
    word: { miss: 'Miss', hit: 'Hit', crit: 'Critical hit' }[outcome] ?? `${act.total} to hit`,
    tone: { miss: 'bad', hit: 'good', crit: 'good' }[outcome] ?? null,
    strike: outcome,
    lines: [`${act.name}: ${act.total}${on?.ac != null ? ` against AC ${on.ac}${coverOf(act)}` : ', AC not known'}`, act.near && outcome === 'crit' && !act.critical && 'A hit from within 5 feet is critical', outcome && outcome !== 'miss' && again],
    later: true,
  };
  if (!outcome) {
    return { ...card, buttons: [{ label: 'Miss', onClick: () => strikes.drop(item) }, { label: 'Hit', primary: true, onClick: () => strikes.rule(item, 'hit') }], extra: { label: 'Dismiss it', onClick: () => strikes.drop(item) } };
  }
  if (outcome === 'miss') return { ...card, later: false, pass: () => strikes.drop(item), extra: { label: 'It hits instead', onClick: () => strikes.rule(item, 'hit') } };
  const direct = harms ? actions.damageStep(item) : null;
  const roll = (quick) => () => actions.onDamage(act.key, { strike: item, quick });
  return {
    ...card,
    chips: harms ? [] : marks.chips,
    buttons: [direct ? { ...direct, primary: true, onClick: roll(true) } : harms ? { label: 'Roll damage', primary: true, onClick: roll(false) } : { label: 'Apply', primary: true, onClick: land }],
    extra: [...(direct ? [{ label: 'Options', onClick: roll(false) }] : []), { label: 'It misses instead', onClick: () => strikes.rule(item, 'miss') }],
  };
}

/** O cartão do que chegou depois de o combate acabar. */
function lateCard({ card, item, act, chosen, change }) {
  const drop = () => {
    takeAct(item);
    sayResult(item.from, `${act.name}: set aside, that fight was over`);
  };
  const dismiss = { label: 'Dismiss', onClick: drop };
  const late = { ...card, note: 'Late: that fight is over', extra: null };
  if (act.kind === 'attack') {
    return { ...late, auto: null, word: `${act.total} to hit`, lines: ['The damage was never rolled', ...handLines(act)], buttons: [{ ...dismiss, primary: true }, { label: 'Log it', onClick: change }] };
  }
  if (!chosen.length) return { ...late, lines: ['Its targets are not in this scene'], buttons: [{ ...dismiss, primary: true }, { label: 'Choose targets', onClick: change }] };
  return { ...late, buttons: [dismiss, ...card.buttons.filter((b) => b.label !== 'Change')] };
}

/** A salvaguarda que espera por quem está fora. */
function awayCard({ to, ask }, unit, actions) {
  const from = ask.from ? `, from ${ask.from}` : '';
  return {
    title: `${unit.name} is away`,
    faces: [{ name: unit.name, art: unit.art, side: 'ally' }],
    word: `DC ${ask.dc}`,
    lines: [`${ABILITY_NAME[ask.ability]} save${from}`, 'It waits for them. If you roll it now, their sheet takes the result when they are back.'],
    later: true,
    buttons: [{ label: 'Roll for them', primary: true, onClick: () => actions.rollForPlayer(unit, { to, ask }) }],
  };
}

/** A magia que um jogador começou a lançar, quando um monstro pode pará-la. */
function castingCard(casting, unit, stoppers, foes) {
  const drop = () => dropCasting('host', casting.id);
  const one = stoppers.length === 1;
  const names = [...new Set(stoppers.map((s) => s.reaction.name))].join(' or ');
  return {
    title: `${unit.name} casts ${casting.name}`,
    faces: [{ name: unit.name, art: unit.art, side: 'ally' }, ...stoppers.map((s) => ({ name: s.name, art: s.art, side: 'foe' }))],
    lines: [`${namesOf(stoppers.map((s) => s.name))} can stop it with ${names}, within 60 feet and in sight`],
    pass: drop,
    ms: REACT_MS,
    buttons: [
      ...stoppers.slice(0, STOPPERS).map((s) => ({ label: one ? `Use ${s.reaction.name}` : s.name, onClick: () => foes.stop(casting, s) })),
      { label: 'Let it happen', primary: true, onClick: drop },
    ],
  };
}

/** O cartão de uma ação. */
function actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run, marks, age, callHits }) {
  const { from } = item;
  const act = age ? { ...item.act, economy: null } : item.act;
  const mine = !!item.member;
  if (mine && act.kind === 'attack') return strikeCard({ item, unit, actions, marks });
  const targets = actions.playerTargets(unit).map((t) => (act.guard?.[t.key] && t.ac != null ? { ...t, ac: t.ac + act.guard[t.key] } : t));
  const spell = spellOf(db, act);
  const base = actionDraft(act.economy);
  const draft = { ...draftOf(spell ? withSource(base, spell, actions.prepOf(spell, act.level, unit, act.choice)) : base, act, targets), outcomes, ...(mine ? { effects: marks.effects } : {}) };
  draft.riders = mine ? marks.riders : (draft.riders ?? []).filter(() => !marks.off);
  const chosen = targets.filter((t) => draft.chosen.includes(t.key));
  const creatures = chosen.filter((t) => t.member);
  const names = namesOf(chosen.map((t) => t.name));
  /** Sem alvo, os de pé como botões: um toque põe um no cartão. */
  const aims = mine || chosen.length || draft.source?.zone ? [] : targets.filter((t) => (act.kind === 'heal' ? !t.member : t.member)).slice(0, MANY).map((t) => ({ label: t.name, on: false, onClick: () => keepAct({ ...item, act: { ...item.act, targets: [t.key] } }) }));
  const drops = !!act.melee && !mine && actions.previewPlayer(unit, logOf(draft, targets)).some((l) => /, down\b/.test(l));
  const log = { ...logOf(draft, targets), mercy: drops && marks.mercy };
  const who = { name: unit.name, art: unit.art, side: mine ? unit.side : 'ally' };
  const change = act.shares ? () => splitTargets(item) : () => actions.logPlayerAction(unit, act.economy, draft, item);
  const card = {
    title: `${unit.name}: ${act.name}${names ? `, on ${names}` : ''}`,
    faces: [who, ...chosen],
    later: true,
    chips: [...(marks?.chips ?? []), ...(drops ? [{ label: 'Knock out', on: marks.mercy, onClick: marks.spare }] : [])],
    ...(aims.length ? { chips: aims, chipsLabel: 'Targets' } : {}),
    note: age ? `Round ${age}` : null,
    extra: { label: 'Dismiss it', onClick: () => (mine ? actions.strikes.drop(item) : takeAct(item)) },
  };

  /** As reações dos monstros a isto, um chip cada; a que soma à CA, só se muda o resultado. */
  const reactions = (moment, facts) => (age ? [] : creatures.flatMap((t) => actions.foes.reactionsOf(t.member, moment, facts)
    .filter((r) => !r.guard || act.total < t.ac + (draft.cover?.[t.key] ?? 0) + r.guard)
    .map((r) => ({ label: `${creatures.length > 1 ? `${t.name}: ` : ''}${r.name}${r.guard ? `, +${r.guard} AC` : ''}`, on: false, onClick: () => actions.foes.use(t.member, r, item) }))));
  const lately = (c) => {
    const said = { ...c, lines: [...(c.lines ?? []), ...handLines(act)] };
    return age === 'late' ? lateCard({ card: said, item, act, chosen, change }) : said;
  };

  if (act.kind === 'attack') {
    if (age === 'late') return lately(card);
    const known = chosen.filter((t) => t.member || t.ac != null);
    const hits = known.length > 0 && known.every((t) => hitOf(draft, t) !== 'miss');
    const crit = act.critical || act.near;
    const missed = Object.fromEntries(draft.chosen.map((k) => [k, 'miss']));
    const rule = (hit, auto = false) => () => {
      if (hit) {
        ruleAct(item, 'hit', auto);
        const said = resultText(act.name, logOf({ ...draft, hits: act.critical ? draft.hits : Object.fromEntries(draft.chosen.map((k) => [k, crit ? 'crit' : 'hit'])) }, targets)) ?? `${act.name}: hit`;
        sayResult(from, said, hitOfAct(act, crit ? 'crit' : 'hit', chosen), 'Roll the damage');
        return;
      }
      if (creatures.length) run(() => actions.applyPlayer(unit, logOf({ ...draft, hits: missed }, targets), auto ? { ...item, held: true } : item));
      else {
        takeAct(item);
        sayResult(from, `${act.name}: missed`, hitOfAct(act, 'miss', chosen));
      }
    };
    const react = hits && !crit ? reactions('hit', { reach: act.reach }) : [];
    const sure = !callHits && !age && !item.held && act.cover !== 'total' && chosen.length > 0 && known.length === chosen.length && !react.length;
    return lately({
      ...card,
      ...(sure ? { auto: rule(hits, true) } : {}),
      ...(react.length ? { chips: react, chipsLabel: 'Reactions' } : {}),
      word: act.critical ? 'Critical hit' : `${act.total} to hit`,
      tone: act.critical ? 'good' : null,
      lines: [act.critical && `${act.total} to hit`, !chosen.length && 'No target chosen. Who is it?', ...chosen.map((t) => (known.includes(t) ? `${t.name}, AC ${t.ac ?? '-'}${coverOf(act)}: ${hitOf(draft, t) === 'miss' ? 'misses' : 'hits'}` : `${t.name}: AC not known`)), act.near && !act.critical && hits && 'A hit from within 5 feet is critical', act.mode && act.mode !== 'normal' && `Rolled with ${capital(act.mode)}`],
      buttons: [
        { label: 'Miss', primary: known.length > 0 && !hits, onClick: rule(false), busy },
        { label: 'Hit', primary: hits || !known.length, onClick: rule(true), busy },
      ],
    });
  }

  const effect = actText({ ...act, hit: null, save: null });
  const word = capital(effect || actText(act)) || draft.effects[0]?.name || act.name;
  if (act.kind === 'heal') {
    return lately({ ...card, word, tone: 'good', lines: [!chosen.length && 'Who gets it?'], buttons: [{ label: 'Apply', primary: true, onClick: () => actions.applyHeal(unit, chosen, item), busy: !chosen.length }] });
  }
  const rolling = draft.mode === 'save' && creatures.length > 0 && !outcomes;
  const save = effect && act.save && actText({ lines: [], save: act.save });
  if (!chosen.length) return lately({ ...card, word, lines: [save, draft.source?.zone ? 'Who is in the area now?' : 'No target chosen. Who is it?'], buttons: [...(draft.source?.zone ? [{ label: 'Nobody yet', busy, onClick: () => run(() => actions.applyPlayer(unit, log, item)) }] : []), { label: aims.length ? 'More' : 'Choose targets', primary: !aims.length, onClick: change }] });
  /** O golpe que a CA decidiu sozinha: o mestre lê o ataque com o dano, e ainda pode dizer que errou. */
  const judged = act.kind === 'damage' && act.hit?.auto && creatures.length === chosen.length ? act.hit : null;
  const swung = judged && `${judged.critical ? 'Critical hit: ' : ''}${judged.total} to hit against AC ${chosen.map((t) => t.ac + (draft.cover?.[t.key] ?? 0)).join(', ')}`;
  const undoHit = judged && { label: 'It misses instead', onClick: () => run(() => actions.applyPlayer(unit, logOf({ ...draft, hits: Object.fromEntries(draft.chosen.map((k) => [k, 'miss'])), damage: [], riders: [] }, targets), item)) };
  const hurt = act.kind === 'damage' ? reactions('damage', { types: act.lines.map((l) => l.type) }) : [];
  return lately({
    ...card,
    ...(hurt.length ? { chips: [...card.chips, ...hurt] } : {}),
    word,
    ...(act.shares ? { strike: 'hit' } : {}),
    ...(judged ? { strike: judged.critical ? 'crit' : 'hit', extra: [undoHit, card.extra] } : {}),
    lines: rolling ? [save] : [swung, ...actions.previewPlayer(unit, log).filter((l) => !/^(Also|On): /.test(l)), ...log.riders.map((r) => `Then a ${riderText(r)}`), ...chosen.filter((t) => t.linked).map((t) => `${t.name}: ${log.save ? 'rolls on their own device' : 'goes to their sheet'}`)],
    buttons: [
      { label: 'Change', onClick: change },
      rolling
        ? { label: creatures.length === 1 ? 'Roll the save' : `Roll ${creatures.length} saves`, primary: true, busy, onClick: () => run(async () => setOutcomes(await actions.rollPlayerSaves(creatures, draft.ability, log.save.dc, log.abilities))) }
        : { label: 'Apply', primary: true, busy, onClick: () => run(() => actions.applyPlayer(unit, log, item)) },
    ],
  });
}

/** Um golpe que a CA decide: responde uma vez, assim que chega. */
function Swing({ swing }) {
  const said = useRef(false);
  const answer = useEffectEvent(() => {
    if (!said.current) swing.auto();
    said.current = true;
  });
  useEffect(() => {
    answer();
  }, []);
  return null;
}

export default function PlayerActs({ actions, sceneId }) {
  const callHits = useSettingsStore((s) => s.callHits);
  const host = useSessionStore((s) => s.host);
  const { db } = useData();
  const [saves, setSaves] = useState({});
  const [marked, setMarked] = useState({});
  const [busy, setBusy] = useState(false);
  const casts = (host && host.scene?.id === sceneId && host.castings) || NONE;
  const stoppers = db && casts.length ? actions.foes.stoppers().map((s) => ({ ...s, art: actions.strikes.unitOf(s.member).art })) : NONE;
  useEffect(() => {
    if (db && !stoppers.length) casts.forEach((c) => dropCasting('host', c.id));
  }, [db, casts, stoppers]);
  if (!db) return null;
  const watches = host?.watches;
  const here = !!host?.stage && host.scene?.id === sceneId;
  const saving = (from) => here && host.saves.some((s) => s.to === from && s.ask.counter);
  const acts = here ? host.acts.filter((a) => !saving(a.from)) : [];
  const away = here ? host.saves.filter((s) => host.seats[s.to]?.state === 'lost') : [];
  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  /** O que o golpe deixa além do dano: os chips, e o que está ligado. */
  const marksOf = (id, act, member, name) => {
    const action = member ? actions.strikes.actionOf(act.key) : null;
    const rider = act.kind === 'cast' ? null : member ? riderOf(action, name) : masteryRider(act.mastery);
    const on = marked[id] ?? (rider ? [rider.name] : []);
    const more = { mercy: on.includes('Knock out'), spare: () => flip('Knock out') };
    const flip = (name) => setMarked((all) => ({ ...all, [id]: on.includes(name) ? on.filter((n) => n !== name) : [...on, name] }));
    if (rider) {
      const goes = on.includes(rider.name);
      return { ...more, effects: [], rider, riders: goes ? [rider] : [], off: !goes, chips: act.kind === 'attack' && !member ? [] : [{ label: member ? `Save or ${rider.name}` : rider.name, on: goes, onClick: () => flip(rider.name) }] };
    }
    if (!member) return { ...more, effects: [], riders: [], chips: [] };
    const text = JSON.stringify(action?.text ?? []);
    return {
      effects: on.map((n) => ({ kind: 'condition', name: n, time: readTime(text, [name]), endsOnDamage: endsOnDamage(text) })),
      riders: [],
      chips: [...conditionsIn(action), ...(startsFire(action) ? ['Burning'] : [])].map((n) => ({ label: n, on: on.includes(n), onClick: () => flip(n) })),
    };
  };
  const swings = acts.filter((a) => a.act.kind === 'attack' && !a.act.ruled).flatMap((item) => {
    const unit = actions.playerOf(item.from);
    const auto = unit && actCard({ item, unit, actions, db, busy, run, age: ageOf(item, host.stage), callHits, outcomes: null, setOutcomes: null, marks: marksOf(item.act.id, item.act, null, null) }).auto;
    return auto ? [{ id: `${item.act.id}|${item.act.edit ?? 0}|${item.act.total}`, act: item.act.id, auto }] : [];
  });
  const cards = [...acts.filter((a) => !a.act.ruled && !swings.some((x) => x.act === a.act.id)), ...actions.strikes.strikes].flatMap((item) => {
    const { act, member } = item;
    const unit = member ? actions.strikes.unitOf(member) : actions.playerOf(item.from);
    const age = member ? null : ageOf(item, host.stage);
    const id = `${act.id}|${act.hit?.id ?? act.ruled ?? ''}`;
    if (!unit) return [];
    const more = { callHits, outcomes: saves[id] ?? null, setOutcomes: (o) => setSaves((all) => ({ ...all, [id]: o })) };
    return [{ id, title: `${unit.name}: ${act.name}`, waits: member || age === 'late' ? null : { id: act.id, to: item.from }, build: () => actCard({ item, unit, actions, db, busy, run, age, ...more, marks: marksOf(id, act, member, member ? baseOf(unit.name) : null) }) }];
  });
  const waiting = away.flatMap((s) => {
    const unit = actions.playerOf(s.to);
    return unit ? [{ id: `away|${s.ask.id}`, title: `${unit.name} is away`, build: () => awayCard(s, unit, actions) }] : [];
  });
  const casting = stoppers.length ? casts.flatMap((c) => {
    const unit = actions.playerOf(c.from);
    return unit ? [{ id: `casting|${c.id}`, title: `${unit.name} casts ${c.name}`, build: () => castingCard(c, unit, stoppers, actions.foes) }] : [];
  }) : [];
  return (
    <>
      {swings.length > 0 && <Swing key={swings[0].id} swing={swings[0]} />}
      <CardStage cards={[...casting, ...cards, ...waiting]} watches={watches} hidden={!!actions.effectPick || !!host?.asks.length} />
    </>
  );
}
