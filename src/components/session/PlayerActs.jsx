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
//   actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run }): o cartão, com o rascunho do turno (draftOf) e as salvaguardas já roladas.
//   strikeCard({ item, unit, actions, marks }): o ataque de um monstro; o que errou some sozinho, com "It hits instead".
//   marksOf(id, act): por dentro, as condições que o texto cita, em chips desligados.
//   lateCard({ card, item, act, chosen, change }): por dentro, o que muda no cartão de um combate que acabou. awayCard(save, unit, actions): a salvaguarda de quem está fora.
//   spellOf(db, act): a magia da lista de fontes, para as condições e os efeitos dela virem junto; null para o resto.
//   capital(text): com a primeira letra maiúscula.
//
// DECISÕES E ARMADILHAS
//   - Nada muda sem o toque do mestre (N7). "Change" abre a janela por etapas do turno já preenchida: cobertura, outro alvo, outro número.
//   - Hit num ataque só avisa o jogador e o cartão se cala até o dano chegar; Miss já grava o turno.
//   - As salvaguardas roladas moram aqui, não no cartão: guardar com "Later" e voltar não as rola de novo.
//   - O pedido para entrar na sessão vem antes, no alto da tela.
//   - O cartão do golpe mostra o prazo de reação do alvo (`about`), e o jogador que agiu sabe que o mestre está com o cartão (`waits`).
//   - Só na cena da sessão: ao espiar outra, o cartão espera.
//   - O que ficou preso numa queda chega com a etiqueta de quando foi (DDL-0466): "Round 2", ou "Late", de um combate que acabou, que só se
//     aplica com o toque do mestre, e o jogador lê o que foi feito. Nenhum dos dois gasta a ação do turno de agora.
//   - Quem está fora não segura a mesa: o mestre rola a salvaguarda dele com o bônus que a ficha mandou.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useData } from '../../data/dataContext';
import { actText, ageOf, draftOf, hitOfAct, resultText } from '../../engine/sessionAct';
import sourceEntity from '../../selector/entities/source';
import useSessionStore, { ruleAct, sayResult, takeAct } from '../../store/sessionStore';
import { actionDraft, hitOf, logOf, withSource } from '../adventures/composerDraft';
import { attackOutcome, conditionsIn } from '../../engine/strikes';
import { ABILITY_NAME } from '../../engine/playChecks';
import CardStage from './CardStage';

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** A magia de uma ação, na lista de fontes do turno. */
function spellOf(db, act) {
  if (!act.key.startsWith('spell:')) return null;
  const name = act.name.replace(/ \(.*$/, '');
  const found = sourceEntity.list(db).filter((e) => e.kind === 'spell' && e.name === name);
  return found.find((e) => e.source === 'XPHB') ?? found[0] ?? null;
}

/** O cartão do ataque de um monstro, já julgado pela CA. */
function strikeCard({ item, unit, actions, marks }) {
  const { act } = item;
  const { strikes } = actions;
  const [on] = actions.targets.filter((t) => act.targets.includes(t.key));
  const outcome = act.ruled ?? attackOutcome({ total: act.total, isCritical: act.critical, isFumble: act.fumble }, on?.ac);
  const action = strikes.actionOf(act.key);
  const again = action?.save?.dc && `Then a DC ${action.save.dc} ${ABILITY_NAME[action.save.ability.slice(0, 3).toLowerCase()]} save`;
  const harms = !!action?.damage?.length;
  const land = () => actions.applyPlayer(unit, logOf({ ...draftOf(actionDraft(null), act, actions.targets), effects: marks.effects }, actions.targets), item);
  const card = {
    about: act.id,
    title: `${unit.name} ${{ miss: 'misses', hit: 'hits', crit: 'hits' }[outcome] ?? 'attacks'} ${on?.name ?? 'someone'}`,
    faces: [unit, on].filter(Boolean),
    word: { miss: 'Miss', hit: 'Hit', crit: 'Critical hit' }[outcome] ?? `${act.total} to hit`,
    tone: { miss: 'bad', hit: 'good', crit: 'good' }[outcome] ?? null,
    lines: [`${act.name}: ${act.total}${on?.ac != null ? ` against AC ${on.ac}` : ', AC not known'}`, outcome && outcome !== 'miss' && again],
    later: true,
  };
  if (!outcome) {
    return { ...card, buttons: [{ label: 'Miss', onClick: () => strikes.drop(item) }, { label: 'Hit', primary: true, onClick: () => strikes.rule(item, 'hit') }], extra: { label: 'Dismiss it', onClick: () => strikes.drop(item) } };
  }
  if (outcome === 'miss') return { ...card, later: false, pass: () => strikes.drop(item), extra: { label: 'It hits instead', onClick: () => strikes.rule(item, 'hit') } };
  return {
    ...card,
    chips: harms ? [] : marks.chips,
    buttons: [harms ? { label: 'Roll damage', primary: true, onClick: () => actions.onDamage(act.key, { strike: item }) } : { label: 'Apply', primary: true, onClick: land }],
    extra: { label: 'It misses instead', onClick: () => strikes.rule(item, 'miss') },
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
    return { ...late, word: `${act.total} to hit`, lines: ['The damage was never rolled'], buttons: [{ ...dismiss, primary: true }, { label: 'Log it', onClick: change }] };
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

/** O cartão de uma ação. */
function actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run, marks, age }) {
  const { from } = item;
  const act = age ? { ...item.act, economy: null } : item.act;
  const mine = !!item.member;
  if (mine && act.kind === 'attack') return strikeCard({ item, unit, actions, marks });
  const targets = actions.playerTargets(unit);
  const spell = spellOf(db, act);
  const base = actionDraft(act.economy);
  const draft = { ...draftOf(spell ? withSource(base, spell, actions.prepOf(spell, act.level, unit)) : base, act, targets), outcomes, ...(mine ? { effects: marks.effects } : {}) };
  const chosen = targets.filter((t) => draft.chosen.includes(t.key));
  const creatures = chosen.filter((t) => t.member);
  const names = chosen.map((t) => t.name).join(', ');
  const log = logOf(draft, targets);
  const who = { name: unit.name, art: unit.art, side: mine ? unit.side : 'ally' };
  const change = () => actions.logPlayerAction(unit, act.economy, draft, item);
  const card = {
    title: `${unit.name}: ${act.name}${names ? `, on ${names}` : ''}`,
    faces: [who, ...chosen],
    later: true,
    chips: marks?.chips ?? [],
    note: age ? `Round ${age}` : null,
    extra: { label: 'Dismiss it', onClick: () => (mine ? actions.strikes.drop(item) : takeAct(item)) },
  };

  const lately = (c) => (age === 'late' ? lateCard({ card: c, item, act, chosen, change }) : c);

  if (act.kind === 'attack') {
    if (age === 'late') return lately(card);
    const known = chosen.filter((t) => t.member || t.ac != null);
    const hits = known.length > 0 && known.every((t) => hitOf(draft, t) !== 'miss');
    const rule = (hit) => () => {
      if (hit) {
        ruleAct(item, 'hit');
        const said = resultText(act.name, logOf({ ...draft, hits: act.critical ? draft.hits : Object.fromEntries(draft.chosen.map((k) => [k, 'hit'])) }, targets)) ?? `${act.name}: hit`;
        sayResult(from, `${said}. Roll the damage`, hitOfAct(act, act.critical ? 'crit' : 'hit', chosen));
        return;
      }
      if (creatures.length) run(() => actions.applyPlayer(unit, logOf({ ...draft, hits: Object.fromEntries(draft.chosen.map((k) => [k, 'miss'])) }, targets), item));
      else {
        takeAct(item);
        sayResult(from, `${act.name}: missed`, hitOfAct(act, 'miss', chosen));
      }
    };
    return {
      ...card,
      word: act.critical ? 'Critical hit' : `${act.total} to hit`,
      tone: act.critical ? 'good' : null,
      lines: [act.critical && `${act.total} to hit`, ...chosen.map((t) => (known.includes(t) ? `${t.name}, AC ${t.ac ?? '-'}: ${hitOf(draft, t) === 'miss' ? 'misses' : 'hits'}` : `${t.name}: AC not known`))],
      buttons: [
        { label: 'Miss', primary: known.length > 0 && !hits, onClick: rule(false), busy },
        { label: 'Hit', primary: hits || !known.length, onClick: rule(true), busy },
      ],
    };
  }

  const effect = actText({ ...act, hit: null, save: null });
  const word = capital(effect || actText(act));
  if (act.kind === 'heal') {
    return lately({ ...card, word, tone: 'good', lines: [!chosen.length && 'To nobody in this scene'], buttons: [{ label: 'Apply', primary: true, onClick: () => actions.applyHeal(unit, chosen, item), busy: !chosen.length }] });
  }
  const rolling = draft.mode === 'save' && creatures.length > 0 && !outcomes;
  const save = effect && act.save && actText({ lines: [], save: act.save });
  if (!chosen.length) return lately({ ...card, word, lines: [save, 'No target chosen'], buttons: [{ label: 'Choose targets', primary: true, onClick: change }] });
  return lately({
    ...card,
    word,
    lines: rolling ? [save] : [...actions.previewPlayer(unit, log).filter((l) => !/^(Also|On): /.test(l)), ...chosen.filter((t) => !t.member).map((t) => `${t.name}: ${!t.linked ? 'not connected, tell them' : log.save ? 'rolls on their own device' : 'goes to their sheet'}`)],
    buttons: [
      { label: 'Change', onClick: change },
      rolling
        ? { label: creatures.length === 1 ? 'Roll the save' : `Roll ${creatures.length} saves`, primary: true, busy, onClick: () => run(async () => setOutcomes(await actions.rollPlayerSaves(creatures, draft.ability, log.save.dc, log.abilities))) }
        : { label: 'Apply', primary: true, busy, onClick: () => run(() => actions.applyPlayer(unit, log, item)) },
    ],
  });
}

export default function PlayerActs({ actions, sceneId }) {
  const host = useSessionStore((s) => s.host);
  const { db } = useData();
  const [saves, setSaves] = useState({});
  const [marked, setMarked] = useState({});
  const [busy, setBusy] = useState(false);
  if (!db || actions.effectPick || host?.asks.length) return null;
  const watches = host?.watches;
  const here = !!host?.stage && host.scene?.id === sceneId;
  const acts = here ? host.acts : [];
  const away = here ? host.saves.filter((s) => host.seats[s.to]?.state === 'lost') : [];
  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  /** As condições que o texto da ação cita: os chips, e as ligadas. */
  const marksOf = (id, act) => {
    const on = marked[id] ?? [];
    const flip = (name) => setMarked((all) => ({ ...all, [id]: on.includes(name) ? on.filter((n) => n !== name) : [...on, name] }));
    return {
      effects: on.map((name) => ({ kind: 'condition', name })),
      chips: conditionsIn(actions.strikes.actionOf(act.key)).map((name) => ({ label: name, on: on.includes(name), onClick: () => flip(name) })),
    };
  };
  const cards = [...acts.filter((a) => !a.act.ruled), ...actions.strikes.strikes].flatMap((item) => {
    const { act, member } = item;
    const unit = member ? actions.strikes.unitOf(member) : actions.playerOf(item.from);
    const age = member ? null : ageOf(item, host.stage);
    const id = `${act.id}|${act.hit?.id ?? act.ruled ?? ''}`;
    if (!unit) return [];
    const more = { outcomes: saves[id] ?? null, setOutcomes: (o) => setSaves((all) => ({ ...all, [id]: o })) };
    return [{ id, title: `${unit.name}: ${act.name}`, waits: member || age === 'late' ? null : { id: act.id, to: item.from }, build: () => actCard({ item, unit, actions, db, busy, run, age, ...more, marks: member ? marksOf(id, act) : null }) }];
  });
  const waiting = away.flatMap((s) => {
    const unit = actions.playerOf(s.to);
    return unit ? [{ id: `away|${s.ask.id}`, title: `${unit.name} is away`, build: () => awayCard(s, unit, actions) }] : [];
  });
  return <CardStage cards={[...cards, ...waiting]} watches={watches} />;
}
