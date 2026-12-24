// =============================================================================
// session: as mensagens da sessão conectada, puras e conferidas
// =============================================================================
// O QUE FAZ
//   O que um aparelho diz ao outro na sessão (docs/MULTIPLAYER-PROPOSAL.md §5) e a conferência do que chega: nomes e
//   números curtos, nunca o texto de um livro. Nesta fase (R1), a apresentação do jogador e os sinais dele.
//
// FUNÇÕES
//   PROTOCOL: a versão das mensagens.
//   helloOf(character): a apresentação: versão, id, nome, nível e classes.
//   vitalsOf({ hp, ac, conditions, concentration }): os sinais: PV, máximo, temporário, CA, condições e concentração.
//   readMessage(raw): a mensagem conferida ({ t: 'hello'|'vitals'|'welcome'|'bye', ... }), ou null.
//   readHello(raw), readVitals(raw): cada uma, conferida, ou null.
//   vitalsView(vitals): { current, max, temp, down }, como a barra de PV e a lista de iniciativa leem.
//   matchPlayer(party, hello): o jogador do grupo que é este personagem, ou null.
//   describeHello(hello): "Level 5 Paladin".
//   Por dentro: text(v, max), int(v, lo, hi).
//
// DECISÕES E ARMADILHAS
//   - O que chega vem de fora: tudo é cortado e preso a limites antes de ir para a tela, e o que não se entende é ignorado,
//     para um app mais novo não quebrar um mais velho.
//   - Reconhece pelo id guardado de uma sessão anterior e, sem ele, pelo nome. Um jogador já ligado a OUTRO personagem não
//     casa pelo nome: dois "Aria" ficariam trocados.
// -----------------------------------------------------------------------------

import { classNames, totalLevel } from '../schema/character';
import { CONDITIONS, conditionName } from './playEffects';

export const PROTOCOL = 1;
const KEY = /^[\w-]{22}$/;

/** Um texto curto, sem quebras de linha. */
const text = (v, max = 80) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Um inteiro dentro dos limites, ou null. */
const int = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);

/** A apresentação de um personagem. */
export function helloOf(character) {
  return { v: PROTOCOL, id: character.id, name: character.meta?.name || 'Unnamed', level: totalLevel(character), classes: classNames(character) };
}

/** A apresentação conferida, ou null. */
export function readHello(raw) {
  const id = text(raw?.id, 64);
  const level = int(raw?.level, 1, 20);
  if (!id || level == null || !Number.isFinite(raw.v)) return null;
  return { v: raw.v, id, name: text(raw.name, 60) || 'Unnamed', level, classes: text(raw.classes, 80) };
}

/** Os sinais do personagem em jogo. */
export function vitalsOf({ hp, ac, conditions = {}, concentration = null }) {
  return {
    t: 'vitals',
    hp: hp.current,
    max: hp.max,
    temp: hp.temp ?? 0,
    ac,
    conditions: Object.entries(conditions).filter(([, level]) => level > 0).map(([id, level]) => `${conditionName(id)}${CONDITIONS[id]?.levels ? ` ${level}` : ''}`),
    concentration: concentration?.name ?? null,
  };
}

/** Os sinais conferidos, ou null. */
export function readVitals(raw) {
  const max = int(raw?.max, 0, 9999);
  const hp = int(raw?.hp, 0, max ?? 0);
  if (max == null || hp == null) return null;
  return {
    hp,
    max,
    temp: int(raw.temp, 0, 9999) ?? 0,
    ac: int(raw.ac, 0, 99),
    conditions: (Array.isArray(raw.conditions) ? raw.conditions : []).slice(0, 20).map((c) => text(c, 40)).filter(Boolean),
    concentration: text(raw.concentration) || null,
  };
}

/** Uma mensagem que chegou, conferida, ou null. */
export function readMessage(raw) {
  switch (raw?.t) {
    case 'hello': {
      const hello = readHello(raw.hello);
      return hello && { t: 'hello', hello };
    }
    case 'vitals': {
      const vitals = readVitals(raw);
      return vitals && { t: 'vitals', vitals };
    }
    case 'welcome':
      return { t: 'welcome', adventure: text(raw.adventure), pass: KEY.test(raw.pass) ? raw.pass : null, secret: KEY.test(raw.secret) ? raw.secret : null };
    case 'bye':
      return { t: 'bye' };
    default:
      return null;
  }
}

/** Os PV como a barra e a lista os leem. */
export function vitalsView(vitals) {
  return { current: vitals.hp, max: vitals.max, temp: vitals.temp, down: vitals.max > 0 && vitals.hp === 0 };
}

/** O jogador do grupo que é este personagem, ou null. */
export function matchPlayer(party, hello) {
  const known = party.find((p) => p.characterId === hello.id);
  if (known) return known;
  const name = hello.name.toLowerCase();
  return party.find((p) => !p.characterId && p.name.trim().toLowerCase() === name) ?? null;
}

/** "Level 5 Paladin". */
export const describeHello = (hello) => `Level ${hello.level}${hello.classes ? ` ${hello.classes}` : ''}`;
