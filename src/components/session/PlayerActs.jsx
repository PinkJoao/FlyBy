// =============================================================================
// PlayerActs: o que um jogador acabou de fazer, pronto para o mestre aplicar
// =============================================================================
// O QUE FAZ
//   Mostra, por cima das telas da cena, um cartão com a ação que chegou da ficha de um jogador: o ataque contra a CA do alvo (Hit ou
//   Miss), o dano já com a conta de cada alvo (Apply), a salvaguarda que os alvos rolam antes, ou a cura.
//
// FUNÇÕES
//   PlayerActs(props): `actions` (useSceneActions) e `sceneId`. Um cartão de cada vez, o mais antigo primeiro.
//   ActCard({ item, unit, actions, more }): o cartão, com o rascunho do turno (draftOf) e as salvaguardas já roladas.
//   spellOf(db, act): a magia da lista de fontes, para as condições e os efeitos dela virem junto; null para o resto.
//
// DECISÕES E ARMADILHAS
//   - Nada muda sem o toque do mestre (N7). "Change" abre a janela por etapas do turno já preenchida: cobertura, outro alvo, outro número.
//   - Hit num ataque só avisa o jogador e o cartão se cala até o dano chegar; Miss já grava o turno.
//   - O pedido para entrar na sessão vem antes: os dois usam o mesmo lugar da tela.
//   - Só na cena da sessão: ao espiar outra, o cartão espera.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../../data/dataContext';
import { actText, draftOf, resultText } from '../../engine/sessionAct';
import sourceEntity from '../../selector/entities/source';
import useDialogStore from '../../store/dialogStore';
import useSessionStore, { ruleAct, sayResult, takeAct, useSeats } from '../../store/sessionStore';
import { actionDraft, hitOf, logOf, withSource } from '../adventures/composerDraft';
import Button from '../common/Button';
import Card from './SessionCard';
import styles from './Session.module.css';

/** A magia de uma ação, na lista de fontes do turno. */
function spellOf(db, act) {
  if (!act.key.startsWith('spell:')) return null;
  const name = act.name.replace(/ \(.*$/, '');
  const found = sourceEntity.list(db).filter((e) => e.kind === 'spell' && e.name === name);
  return found.find((e) => e.source === 'XPHB') ?? found[0] ?? null;
}

/** Um cartão. */
function ActCard({ item, unit, actions, more }) {
  const { db } = useData();
  const seats = useSeats();
  const [outcomes, setOutcomes] = useState(null);
  const [busy, setBusy] = useState(false);
  const { act, from } = item;
  const targets = actions.playerTargets(unit);
  const spell = spellOf(db, act);
  const base = actionDraft(act.economy);
  const draft = { ...draftOf(spell ? withSource(base, spell, actions.prepOf(spell, act.level, unit)) : base, act, targets), outcomes };
  const chosen = targets.filter((t) => draft.chosen.includes(t.key)).map((t) => ({ ...t, ac: t.ac ?? seats[t.characterId]?.vitals?.ac ?? null }));
  const creatures = chosen.filter((t) => t.member);
  const log = logOf(draft, targets);
  const attack = act.kind === 'attack';
  const heal = act.kind === 'heal';
  const rolling = draft.mode === 'save' && creatures.length > 0 && !outcomes;
  const title = `${unit.name}: ${act.name}`;
  const text = [actText(act), more > 0 && `${more} more waiting`].filter(Boolean).join(' · ');

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  const change = () => actions.logPlayerAction(unit, act.economy, draft, item);
  const dismiss = <Button onClick={() => takeAct(item)}>Dismiss</Button>;

  if (attack) {
    const known = chosen.filter((t) => t.member || t.ac != null);
    const hits = known.length > 0 && known.every((t) => hitOf(draft, t) !== 'miss');
    const rule = (hit) => {
      if (hit) {
        ruleAct(item, 'hit');
        sayResult(from, `${resultText(act.name, logOf({ ...draft, hits: act.critical ? draft.hits : Object.fromEntries(draft.chosen.map((k) => [k, 'hit'])) }, targets)) ?? `${act.name}: hit`}. Roll the damage`);
        return;
      }
      if (creatures.length) run(() => actions.applyPlayer(unit, logOf({ ...draft, hits: Object.fromEntries(draft.chosen.map((k) => [k, 'miss'])) }, targets), item));
      else {
        takeAct(item);
        sayResult(from, `${act.name}: missed`);
      }
    };
    const against = chosen.map((t) => (known.includes(t) ? `${t.name}, AC ${t.ac ?? '-'}: ${hitOf(draft, t) === 'miss' ? 'misses' : 'hits'}` : t.name));
    return (
      <Card title={title} text={text} lines={against}>
        <Button variant={hits ? 'primary' : 'default'} onClick={() => rule(true)} disabled={busy}>Hit</Button>
        <Button variant={known.length && !hits ? 'primary' : 'default'} onClick={() => rule(false)} disabled={busy}>Miss</Button>
        {dismiss}
      </Card>
    );
  }

  if (heal) {
    return (
      <Card title={title} text={text} lines={[`To ${chosen.map((t) => t.name).join(', ') || 'nobody in this scene'}`]}>
        <Button variant="primary" onClick={() => actions.applyHeal(unit, chosen, item)} disabled={!chosen.length}>Apply</Button>
        {dismiss}
      </Card>
    );
  }

  const names = chosen.map((t) => t.name).join(', ');
  const lines = !chosen.length ? ['No target chosen'] : rolling ? [`On ${names}`] : actions.previewPlayer(unit, log);
  return (
    <Card title={title} text={text} lines={lines}>
      {!chosen.length ? <Button variant="primary" onClick={change}>Choose targets</Button>
        : rolling ? (
          <Button variant="primary" disabled={busy} onClick={() => run(async () => setOutcomes(await actions.rollPlayerSaves(creatures, draft.ability, log.save.dc, log.abilities)))}>
            {creatures.length === 1 ? 'Roll the save' : `Roll ${creatures.length} saves`}
          </Button>
        ) : <Button variant="primary" onClick={() => run(() => actions.applyPlayer(unit, log, item))} disabled={busy}>Apply</Button>}
      {chosen.length > 0 && <Button onClick={change}>Change</Button>}
      {dismiss}
    </Card>
  );
}

export default function PlayerActs({ actions, sceneId }) {
  const acts = useSessionStore((s) => (s.host?.scene && s.host.scene.id === sceneId && !s.host.asks.length ? s.host.acts : null));
  const busy = useDialogStore((s) => s.dialogs.length > 0);
  const { db } = useData();
  const waiting = (acts ?? []).filter((a) => !a.act.ruled);
  const [item] = waiting;
  const unit = item ? actions.order.find((u) => u.characterId === item.from) : null;
  if (!unit || !db || busy || actions.effectPick) return null;
  return createPortal(
    <div className={styles.float}><ActCard key={`${item.act.id}|${item.act.hit?.id ?? ''}`} item={item} unit={unit} actions={actions} more={waiting.length - 1} /></div>,
    document.body,
  );
}
