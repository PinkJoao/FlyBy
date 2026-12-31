// =============================================================================
// PlayerCalls: o que acontece com o jogador na mesa, no centro da tela dele
// =============================================================================
// O QUE FAZ
//   Os cartões do jogador, em fila (CardStage), sobre qualquer página: a iniciativa que o mestre pede; o ataque dele que acertou, com
//   "Roll damage", ou errou; o ataque ou a magia de um monstro, se ele tem uma reação que serve, com o nome dela; o dano, a cura e as condições já feitos na ficha, com a barra de PV e Undo; a salvaguarda e o teste a
//   rolar. A imagem que alguém mostra cai no chat, com um aviso (store/chatStore). Os botões abrem a ficha em jogo, e ela faz.
//
// FUNÇÕES
//   PlayerCalls(): os cartões, ou nada.
//   hitCard(hit, look, { roll, smite, again, ride, change }): o resultado de um ataque, com o dano que rola no próprio botão (`roll`, store/rollPeek) quantos golpes restam (`again`) e o que mais ele permite (`ride`, o Stunning Strike), e a volta ao número que saiu (`change`); o erro com Graze oferece o dano dele. struckCard(struck, look, react, names): o ataque de um monstro nele; `names`, as reações que servem (engine/reactions). castingCard(casting, look, react, names): a magia que um monstro começou a lançar. askCard(item, opts): o de um pedido; `open` leva à ficha em jogo, para rolar. doneCard(item, base, act, open, react): o do que já foi feito, com a reação a esse dano. backCard(items, act): o resumo do que esperava por ele.
//   capital(text): com a primeira letra maiúscula. orList(names), reactLabel(names), hitText(struck): os textos da reação e do golpe.
//   reactsTo(guest, moment, facts): os nomes das reações que servem agora. quietStrucks(guest): os golpes que viram só um aviso que passa.
//
// DECISÕES E ARMADILHAS
//   - A rolagem é da ficha (os bônus, os efeitos, o dado na tela): aqui só se deixa o recado, que o Play lê.
//   - O cartão do acerto fica até o dano ser rolado (de qualquer lugar da ficha): fechar a janela da rolagem o traz de volta.
//   - O que a ficha faz sozinha vale em qualquer página (SessionSheet): o cartão só conta o que mudou.
//   - O que esperava enquanto ele estava fora vem num cartão só, com um Undo por linha; o que pede uma rolagem ou um OK continua à parte.
//   - Recusar um pedido conta ao mestre: nada some calado.
//   - O que espera o jogador vem antes do que já foi feito: uma salvaguarda não fica atrás de um OK.
//   - O golpe e o que mudou na ficha saem sozinhos (session/beats), e quem agiu vê o mesmo prazo na tela dele (`watch`); a reação e o Undo
//     seguem na ficha. O dano que quebra a concentração espera, porque pede uma rolagem.
//   - Quem abriu as reações não corre contra o relógio: o cartão sai, o mestre lê "is choosing a reaction", e fechar sem usar
//     nenhuma traz o cartão de volta com o tempo inteiro.
//   - O cartão com tempo só existe para quem tem uma reação que serve ao golpe, ao dano ou à magia. Sem ela, a 0 PV ou sem agir, o
//     golpe é um aviso que passa, e o mestre não espera.
//   - A magia de um monstro vem sem o nome: quem interrompe não sabe qual é.
//   - O pedido a rolar diz a quem espera que ele está aberto (`waits`).
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CONDITIONS, conditionLines } from '../../engine/playEffects';
import { ABILITY_NAME } from '../../engine/playChecks';
import { askText, damageText, needsOk } from '../../engine/sessionAsk';
import { canReact } from '../../engine/sessionTable';
import { namesFor } from '../../engine/reactions';
import { grazeText } from '../../engine/mastery';
import { namesOf } from '../../engine/targetNames';
import useCharacterStore from '../../store/characterStore';
import { REACT_MS, readTime } from '../../session/beats';
import { peekAsk, peekHit } from '../../store/rollPeek';
import useSessionStore, { dropCasting, dropHits, dropStrucks, sayAnswer, setAsk, setTodo, startReacting, tellWatch } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { notify } from '../common/notify';
import CardStage from './CardStage';
import { guestLook } from './tableLook';

const NONE = [];
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** O que muda na ficha com o que se recebeu. */
const SAYS = {
  item: 'It is in your inventory.',
  inspire: 'Reroll any one die right after you roll it.',
  stable: 'No more death saves; you wake with 1 HP in 1d4 hours, or with any healing.',
  revive: 'You are back.',
  form: 'Your stats are the ones of the new form. It ends with the spell, or when its Temporary Hit Points run out.',
};

/** O resultado de um ataque: o dano rola no próprio cartão, e, se ainda há ataques, o próximo golpe parte dele. */
function hitCard(hit, look, { roll, smite, again, ride, change }) {
  const { id, name, outcome, total, targets, graze } = hit;
  const drop = () => dropHits((h) => h.id === id);
  const on = namesOf(targets.map((t) => t.name));
  const miss = outcome === 'miss';
  const { roll: direct, again: left, riders } = peekHit(hit);
  const none = { label: 'No damage this time', onClick: drop };
  const next = left ? [{ label: `Attack again (${left} left)`, icon: 'actAttack', primary: miss && !graze, onClick: () => { drop(); again(); } }] : [];
  const card = {
    id: `hit|${id}`,
    title: `Your ${name} ${miss ? 'misses' : 'hits'}${on ? ` ${on}` : ''}`,
    faces: [look(null), ...targets.map((t) => look(t.key))].filter(Boolean),
    strike: outcome,
    word: miss ? 'Miss' : outcome === 'crit' ? 'Critical hit' : 'Hit',
    tone: miss ? 'bad' : 'good',
    lines: [total != null && `${total} to hit`],
  };
  const fix = { label: 'Change', onClick: change };
  if (graze) return { ...card, later: true, buttons: [{ label: grazeText(graze), primary: true, onClick: () => { drop(); roll(); } }], extra: [fix, none] };
  if (miss) return { ...card, pass: drop, buttons: next, extra: fix };
  return {
    ...card,
    later: !hit.smite && !riders.length,
    buttons: [...(hit.smite ? [{ label: 'Smite', onClick: smite }] : []), ...riders.map((r) => ({ label: r.name, note: r.cost, icon: r.icon, onClick: () => ride(r.name) })), direct ? { ...direct, primary: true, onClick: () => roll(true) } : { label: 'Roll damage', primary: true, onClick: () => roll() }],
    extra: [direct && { label: 'Options', onClick: () => roll() }, fix, none].filter(Boolean),
  };
}

const orList = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]);
const reactLabel = (names) => (names.length > 1 ? 'Use a reaction' : `Use ${names[0]}`);
const hitText = ({ attack, total, ac }) => `${attack ? `${attack}: ` : ''}${total}${ac != null ? ` against your AC ${ac}` : ' to hit'}`;

/** A magia que um monstro começou a lançar, para quem pode interrompê-la. */
function castingCard({ id, key, name }, look, react, names) {
  const drop = () => dropCasting('guest', id);
  const watch = { id, by: name };
  return {
    id: `casting|${id}`,
    title: `${name} is casting a spell`,
    faces: [look(key), look(null)].filter(Boolean),
    lines: [`${orList(names)} can stop it, if you see ${name} within 60 feet`],
    pass: drop,
    ms: REACT_MS,
    watch,
    buttons: [{ label: reactLabel(names), onClick: () => { startReacting({ ...watch, cast: true }); react(); } }, { label: 'Let it happen', primary: true, onClick: drop }],
  };
}

/** O ataque de um monstro em quem pode reagir. */
function struckCard({ id, key, name, attack, total, ac, outcome }, look, react, names) {
  const drop = () => dropStrucks((s) => s.id === id);
  const watch = { id, by: name };
  return {
    id: `struck|${id}|${outcome}`,
    title: `${name} hits you`,
    faces: [look(key), look(null)].filter(Boolean),
    strike: outcome,
    word: outcome === 'crit' ? 'Critical hit' : 'Hit',
    tone: 'bad',
    lines: [hitText({ attack, total, ac }), names.length > 1 && `You can use ${orList(names)}`],
    pass: drop,
    ms: REACT_MS,
    watch,
    buttons: [{ label: reactLabel(names), onClick: () => { startReacting(watch); react(); } }, { label: 'OK', primary: true, onClick: drop }],
  };
}

/** O que já foi feito na ficha. */
function doneCard({ id, ask, done, hp }, base, act, open, react) {
  const failed = ask.what === 'save' && !/: saved/.test(done.text);
  const ward = /^(Immune to [^(]+) \((.+)\)$/.exec(done.text);
  const lines = ward ? [`${ward[2]}.`] : ask.what === 'condition' ? (ask.level > 0 ? conditionLines(CONDITIONS[ask.condition], ask.level) : [])
    : ask.what === 'effect' ? ask.modifier.notes ?? []
      : SAYS[ask.what] ? [SAYS[ask.what]]
        : hp && ask.what === 'heal' ? [] : done.text.split('. ');
  if (ask.parts && ask.what === 'damage') lines.unshift(ask.parts.map((p) => `${p.amount} ${p.type}`).join(' + '));
  const watch = { id, by: ask.from || null };
  return {
    ...base,
    word: ask.what === 'save' ? (failed ? 'Failed' : 'Saved') : ward ? ward[1] : ask.parts ? `${ask.amount} damage` : capital(askText(ask)),
    tone: ward ? 'good' : failed || ask.what === 'damage' ? 'bad' : ['heal', 'save', 'stable', 'revive', 'inspire'].includes(ask.what) ? 'good' : null,
    lines,
    hp,
    ...(done.dc ? { later: true } : { pass: () => setAsk(id), ms: readTime(lines), ...(['damage', 'save'].includes(ask.what) ? { watch } : {}) }),
    buttons: [
      ...(react ? [{ label: reactLabel(react.names), onClick: () => { startReacting(watch); react.go(); } }] : []),
      { label: 'Undo', onClick: () => { tellWatch({ ...watch, end: 'undone' }); setAsk(id, { back: 'you' }); } },
      { label: 'OK', primary: !done.dc, onClick: () => setAsk(id) },
      ...(done.dc ? [{ label: `Concentration, DC ${done.dc}`, primary: true, onClick: () => { setTodo({ concentration: done.dc }); setAsk(id); open(); } }] : []),
    ],
  };
}

/** O que aconteceu enquanto ele estava fora. */
function backCard(items, me, open) {
  const hps = items.filter((a) => a.hp).map((a) => a.hp);
  const from = [...new Set(items.map((a) => a.ask.from || 'the DM'))];
  const lines = items.map((a) => `${capital(askText(a.ask))}${a.ask.from ? `, from ${a.ask.from}` : ''}${a.ask.what === 'save' ? `: ${/: saved/.test(a.done.text) ? 'saved' : 'failed'}, the DM rolled for you` : ''}`);
  const due = items.find((a) => a.done.dc);
  const clear = () => items.forEach((a) => setAsk(a.id));
  return {
    id: `back|${items[0].away}`,
    title: 'While you were away',
    faces: [me],
    lines: from.length === 1 && from[0] === 'the DM' ? ['The DM sent this to your sheet.'] : [],
    items: items.map((a, i) => ({ key: a.id, text: lines[i], onUndo: () => setAsk(a.id, { back: 'you' }) })),
    hp: hps.length ? { from: hps[0].from, to: hps.at(-1).to, max: hps.at(-1).max } : null,
    ...(due ? { later: true } : { pass: clear, ms: readTime(lines) }),
    buttons: [
      { label: 'OK', primary: !due, onClick: clear },
      ...(due ? [{ label: `Concentration, DC ${due.done.dc}`, primary: true, onClick: () => { setTodo({ concentration: due.done.dc }); setAsk(due.id, { done: { ...due.done, dc: null } }); open(); } }] : []),
    ],
  };
}

/** Um pedido do mestre, ou null se a ficha o faz sozinha. */
function askCard(item, { me, look, open, askFirst, reactTo }) {
  const { id, ask, done } = item;
  const from = ask.from || 'The DM';
  const act = (patch) => () => {
    setAsk(id, patch);
    open();
  };
  const base = { id: `ask|${id}`, title: `From ${ask.from || 'the DM'}`, faces: [look(ask.from), me].filter(Boolean) };
  if (done) return doneCard(item, base, act, open, reactTo(item));
  /** Os botões de um teste: o que já rola, com a conta, e a janela em "Options". */
  const rolls = (label, ...more) => {
    const direct = peekAsk(ask);
    return { buttons: [direct ? { ...direct, primary: true, onClick: act({ go: 'quick' }) } : { label, primary: true, onClick: act({ go: true }) }], extra: [...(direct ? [{ label: 'Options', onClick: act({ go: true }) }] : []), ...more] };
  };
  base.waits = { id: `ask|${id}`, by: ask.from || null };
  if (ask.what === 'save') {
    const stake = ask.counter ? `On a failure, ${ask.spell} fails, and what it cost comes back.` : ask.amount ? `${damageText(ask)} on a failure, ${ask.onSave === 'none' ? 'none' : 'half'} on a success. Your sheet takes it for you.` : 'The result goes straight to the DM.';
    return { ...base, title: `${from}: roll a ${ABILITY_NAME[ask.ability]} save`, word: `DC ${ask.dc}`, lines: [stake], later: true, ...rolls('Roll the save') };
  }
  if (ask.what === 'check') {
    return { ...base, title: `${from} asks for a check`, word: ask.skill, lines: ['The result goes straight to the DM.'], later: true, ...rolls('Roll', { label: 'Not now', onClick: () => { setAsk(id); sayAnswer(`${askText(ask)}: not now`); } }) };
  }
  if (!askFirst && !needsOk(ask)) return null;
  return {
    ...base,
    word: capital(askText(ask)),
    lines: needsOk(ask) ? ['Your stats change to the new form while it lasts. If you do not want it, refuse: you roll the save instead.'] : ['Waiting for your OK.'],
    ...(needsOk(ask) ? { later: true } : {}),
    buttons: [
      { label: 'Refuse', onClick: () => { setAsk(id); sayAnswer(`refused ${askText(ask)}`); } },
      { label: 'Apply', primary: true, onClick: () => setAsk(id, { go: true }) },
    ],
  };
}

/** Os nomes das reações que servem a um momento, ou nada para quem não pode reagir. */
const reactsTo = (guest, moment, facts) => (canReact(guest.table) ? namesFor(guest.reacts, moment, facts) : NONE);

/** Os golpes que não pedem nada: o que errou, e o que ninguém aqui pode mudar. */
const quietStrucks = (guest) => (guest.strucks ?? []).filter((s) => s.id !== guest.reacting?.id && (s.outcome === 'miss' || !reactsTo(guest, 'hit', s).length));

export default function PlayerCalls() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const guest = useSessionStore((s) => s.guest);
  const askFirst = useSettingsStore((s) => s.askFirst);
  const portrait = useCharacterStore((s) => s.characters.find((c) => c.id === guest?.characterId)?.meta?.portrait);
  const idle = guest?.characterId ? quietStrucks(guest) : NONE;
  useEffect(() => {
    for (const s of idle) {
      notify(`${s.name} ${s.outcome === 'miss' ? 'misses' : 'hits'} you. ${hitText(s)}`);
      dropStrucks((x) => x.id === s.id);
    }
  }, [idle]);
  if (!guest?.characterId) return null;
  const sheet = `/play/${guest.characterId}`;
  const open = () => pathname !== sheet && navigate(sheet);
  const me = { name: 'You', side: 'ally', art: { src: portrait, icon: 'portrait' } };
  const see = guestLook(guest, me);
  const look = (id) => (id == null ? me : see(id));
  const { hits = [], strucks = [] } = guest;
  const asks = (guest.asks ?? []).filter((a) => a.ask && !a.back && a.id !== guest.reacting?.id);
  /** A reação que serve a um dano que já está na ficha. */
  const reactTo = ({ ask, done }) => {
    if (!/damage taken/.test(done?.text ?? '')) return null;
    const types = (ask.parts ?? [ask]).map((p) => p.type).filter(Boolean);
    const names = reactsTo(guest, 'damage', { types });
    return names.length ? { names, go: () => { setTodo({ react: 'damage', facts: { types }, ask }); open(); } } : null;
  };
  const asked = (a) => askCard(a, { me, look: (name) => (name ? see(name) : null), open, askFirst, reactTo });
  const away = askFirst ? [] : asks.filter((a) => a.away && a.done && (a.ask.what !== 'save' || a.total != null));
  const struck = strucks.filter((s) => s.id !== guest.reacting?.id && reactsTo(guest, 'hit', s).length).map((s) => struckCard(s, look, () => { setTodo({ react: 'hit', facts: s }); open(); }, reactsTo(guest, 'hit', s)));
  const castings = (guest.castings ?? []).filter((c) => c.id !== guest.reacting?.id && reactsTo(guest, 'cast').length).map((c) => castingCard(c, look, () => { setTodo({ react: 'cast', on: c }); open(); }, reactsTo(guest, 'cast')));
  const cards = [
    guest.table?.call && !guest.answered && {
      id: `call|${guest.table.fight ?? guest.table.round}`,
      title: 'Roll for initiative',
      faces: [me],
      lines: ['The DM is starting a combat. The total goes straight to the order.', guest.table.surprised && 'You are surprised: roll with Disadvantage'],
      later: true,
      buttons: [{ label: 'Roll initiative', primary: true, onClick: () => { setTodo('initiative'); open(); } }],
    },
    ...asks.filter((a) => !a.done).map(asked),
    ...castings,
    ...struck,
    ...hits.map((h) => hitCard(h, look, {
      roll: (quick = false) => { setTodo(h.graze ? { graze: h.id } : { damage: { id: h.id, critical: h.outcome === 'crit', quick, at: h.targets.map((t) => t.key) } }); open(); },
      smite: () => { setTodo('smite'); open(); },
      again: () => { setTodo({ again: h.id }); open(); },
      change: () => { setTodo({ change: h.id }); open(); },
      ride: (name) => { setTodo({ rider: { id: h.id, name, at: h.targets.map((t) => t.key) } }); open(); },
    })),
    away.length > 0 && backCard(away, me, open),
    ...asks.filter((a) => a.done && !away.includes(a)).map(asked),
  ].filter(Boolean);
  return <CardStage cards={cards} watches={guest.watches} tells={guest.reacting ? [{ ...guest.reacting, choosing: true }] : undefined} />;
}
