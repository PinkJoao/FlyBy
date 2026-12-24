// =============================================================================
// PlayerActs: o que um jogador acabou de fazer, pronto para o mestre aplicar
// =============================================================================
// O QUE FAZ
//   No centro da tela, sobre as telas da cena, um cartão por ação que chegou da ficha de um jogador (CardStage): o ataque contra a CA
//   do alvo (Hit ou Miss), o dano já com a conta de cada alvo (Apply), a salvaguarda que os alvos rolam antes, ou a cura.
//
// FUNÇÕES
//   PlayerActs(props): `actions` (useSceneActions) e `sceneId`. As ações em fila, a mais antiga primeiro.
//   actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run }): o cartão, com o rascunho do turno (draftOf) e as salvaguardas já roladas.
//   spellOf(db, act): a magia da lista de fontes, para as condições e os efeitos dela virem junto; null para o resto.
//   capital(text): com a primeira letra maiúscula.
//
// DECISÕES E ARMADILHAS
//   - Nada muda sem o toque do mestre (N7). "Change" abre a janela por etapas do turno já preenchida: cobertura, outro alvo, outro número.
//   - Hit num ataque só avisa o jogador e o cartão se cala até o dano chegar; Miss já grava o turno.
//   - As salvaguardas roladas moram aqui, não no cartão: guardar com "Later" e voltar não as rola de novo.
//   - O pedido para entrar na sessão vem antes, no alto da tela.
//   - Só na cena da sessão: ao espiar outra, o cartão espera.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useData } from '../../data/dataContext';
import { actText, draftOf, hitOfAct, resultText } from '../../engine/sessionAct';
import sourceEntity from '../../selector/entities/source';
import useSessionStore, { ruleAct, sayResult, takeAct } from '../../store/sessionStore';
import { actionDraft, hitOf, logOf, withSource } from '../adventures/composerDraft';
import CardStage from './CardStage';

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** A magia de uma ação, na lista de fontes do turno. */
function spellOf(db, act) {
  if (!act.key.startsWith('spell:')) return null;
  const name = act.name.replace(/ \(.*$/, '');
  const found = sourceEntity.list(db).filter((e) => e.kind === 'spell' && e.name === name);
  return found.find((e) => e.source === 'XPHB') ?? found[0] ?? null;
}

/** O cartão de uma ação. */
function actCard({ item, unit, actions, db, outcomes, setOutcomes, busy, run }) {
  const { act, from } = item;
  const targets = actions.playerTargets(unit);
  const spell = spellOf(db, act);
  const base = actionDraft(act.economy);
  const draft = { ...draftOf(spell ? withSource(base, spell, actions.prepOf(spell, act.level, unit)) : base, act, targets), outcomes };
  const chosen = targets.filter((t) => draft.chosen.includes(t.key));
  const creatures = chosen.filter((t) => t.member);
  const names = chosen.map((t) => t.name).join(', ');
  const log = logOf(draft, targets);
  const who = { name: unit.name, art: unit.art, side: 'ally' };
  const change = () => actions.logPlayerAction(unit, act.economy, draft, item);
  const card = {
    title: `${unit.name}: ${act.name}${names ? `, on ${names}` : ''}`,
    faces: [who, ...chosen],
    later: true,
    extra: { label: 'Dismiss it', onClick: () => takeAct(item) },
  };

  if (act.kind === 'attack') {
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
    return { ...card, word, tone: 'good', lines: [!chosen.length && 'To nobody in this scene'], buttons: [{ label: 'Apply', primary: true, onClick: () => actions.applyHeal(unit, chosen, item), busy: !chosen.length }] };
  }
  const rolling = draft.mode === 'save' && creatures.length > 0 && !outcomes;
  const save = effect && act.save && actText({ lines: [], save: act.save });
  if (!chosen.length) return { ...card, word, lines: [save, 'No target chosen'], buttons: [{ label: 'Choose targets', primary: true, onClick: change }] };
  return {
    ...card,
    word,
    lines: rolling ? [save] : [save, ...actions.previewPlayer(unit, log)],
    buttons: [
      { label: 'Change', onClick: change },
      rolling
        ? { label: creatures.length === 1 ? 'Roll the save' : `Roll ${creatures.length} saves`, primary: true, busy, onClick: () => run(async () => setOutcomes(await actions.rollPlayerSaves(creatures, draft.ability, log.save.dc, log.abilities))) }
        : { label: 'Apply', primary: true, busy, onClick: () => run(() => actions.applyPlayer(unit, log, item)) },
    ],
  };
}

export default function PlayerActs({ actions, sceneId }) {
  const acts = useSessionStore((s) => (s.host?.scene && s.host.scene.id === sceneId && !s.host.asks.length ? s.host.acts : null));
  const { db } = useData();
  const [saves, setSaves] = useState({});
  const [busy, setBusy] = useState(false);
  if (!acts || !db || actions.effectPick) return null;
  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  const cards = acts.filter((a) => !a.act.ruled).flatMap((item) => {
    const unit = actions.order.find((u) => u.characterId === item.from);
    const id = `${item.act.id}|${item.act.hit?.id ?? ''}`;
    if (!unit) return [];
    return [{ id, title: `${unit.name}: ${item.act.name}`, build: () => actCard({ item, unit, actions, db, busy, run, outcomes: saves[id] ?? null, setOutcomes: (o) => setSaves((all) => ({ ...all, [id]: o })) }) }];
  });
  return <CardStage cards={cards} />;
}
