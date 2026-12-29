// =============================================================================
// adventure: o schema do lado do mestre (aventura, NPC, cena)
// =============================================================================
// O QUE FAZ
//   Os documentos que o modo Adventures guarda no IndexedDB (db.js, versão 3) e as
//   fábricas que os criam e migram, como o schema do personagem.
//
// FUNÇÕES
//   str(v, d), arr(v), now(), clampLevel(n), patchOf(p): a coerção de texto, lista, nível (1 a 20) e patch, e a data em ISO.
//   participantOf(p), sceneItemOf(i): um participante ou item de cena válido, ou null.
//   ATTITUDES, attitudeOf(p): as três atitudes do XPHB e a de um participante (a gravada, ou a padrão do tipo:
//     monstro Hostile, NPC Indifferent). withAttitude(p, attitude): o participante com outra atitude.
//   TALK_FIELDS, talkOf(p): o que a criatura quer, sabe e oferece nesta cena (os textos não vazios).
//   SECRET_WAYS, createSecret(opts), secretOf(s): um segredo da cena (uma descoberta ou uma pista), achado por um teste ou
//     dito por uma pessoa da cena; o válido, ou null.
//   createHazard(opts), hazardOf(h): uma armadilha ou um perigo da cena; o válido, ou null. checkOf(c),
//     saveOf(s), damageOf(d): as peças dele (`{ skill, dc }`, `{ ability, dc }`, `{ formula, type }`), ou null.
//   createAdventure(opts), migrateAdventure(raw): a aventura (nome, capa, a história e as imagens dela, as notas do mestre, os monstros
//     separados, datas, e a campanha dela). inOrder(list): as aventuras na ordem do mestre.
//   createPlayer(opts), playerOf(p): um jogador do grupo, só nome e nível, e o `characterId`
//     de quem já entrou por ele numa sessão conectada, para ser reconhecido na próxima.
//   partyLevels(party): "level 5" ou "levels 4-6", a linha da identidade; vazio sem grupo.
//   createNpc(adventureId, opts), migrateNpc(raw): um NPC da aventura (bloco do
//     bestiário com patch, um bloco próprio feito em branco, ou um personagem do lado Characters).
//   blankNpcBlock(name): o bloco de partida de um NPC em branco.
//   createScene(adventureId, opts), migrateScene(raw): uma cena (cenário, imagens,
//     participantes, itens, os segredos, se já foi jogada, as DM notes da cena, o foco), na ordem da aventura.
//   SCENE_FOCUS: os focos de uma cena, os três pilares do XPHB (combate, interação social, exploração).
//
// CAMPOS (as regras que o tipo sozinho não diz)
//   - Adventure.order: o lugar dela na campanha, ou null enquanto o mestre não mexe na ordem: as sem lugar vêm depois, da mais
//     antiga para a mais nova.
//   - Adventure.story é o texto da história, Adventure.images as imagens dela e Adventure.notes as DM notes (a aba Notes). O `world` de
//     antes das campanhas vira a história quando a aventura não se separa (schema/campaign.js).
//   - Scene.scenery é a imagem da cena que os jogadores veem, e Adventure.pinned as que eles abrem quando querem (chat/Scenery): cada uma é uma
//     cópia da de `images`, para tirar a imagem da galeria não a tirar da mesa.
//   - Adventure.party é o grupo da CAMPANHA, posto na leitura (adventureRepo) e nunca gravado na aventura. Do jogador só o nome, o nível e a miniatura do retrato que a ficha dele manda (`img`); a iniciativa vive no combate da cena.
//   - Adventure.monsters: `{ name, source, patch? }` dos monstros que o mestre separou antes de pôr nas cenas;
//     o `patch` (engine/creaturePatch, M5) vale para esse monstro em toda cena da aventura, como o `img` (a imagem que o
//     mestre pôs no lugar do token) e o `hideArt` (os jogadores não veem a imagem; também no Npc).
//   - Sem personagens de jogador do aparelho: o import de fichas na aventura saiu até o
//     multiplayer (o código guardado em `parked/`); um `characterIds` antigo é descartado no migrate.
//   - Npc.campaignId: o NPC é da campanha (e o `adventureId` fica vazio): entra nas cenas de todas as aventuras dela.
//   - Npc.creature: `{ name, source }` de uma criatura do bestiário; Npc.patch: as
//     mudanças pontuais sobre ela (engine/creaturePatch), nunca a cópia do bloco. Npc.characterId:
//     um personagem do builder como NPC (A2); os dois são exclusivos. Npc.block: o bloco de um NPC feito em
//     branco, no formato do 5etools, só quando não há `creature` (não há bestiário a referenciar: o bloco
//     É a decisão do mestre); o patch muda ele como muda o do bestiário.
//   - Scene.participants: `{ kind: 'character'|'npc'|'monster', ref, count }`; `ref` é o
//     id do personagem ou do NPC, ou `{ name, source }` do monstro; `count` só no monstro, com `gone`, os números
//     dos que viraram uma criatura própria.
//     Scene.items: `{ name, source, quantity, givenTo }` (o tesouro, A3).
//   - Participant.attitude: `friendly`, `indifferent` ou `hostile`, a atitude com que a criatura ENTRA na cena,
//     só no NPC e no monstro, e só gravada quando difere da padrão (monstro hostil, NPC indiferente): uma cena antiga sem
//     o campo fica igual. A atitude durante o jogo é do documento de jogo (`attitudes` do sceneState).
//   - Participant.wants / knows / offers: o que o NPC ou o monstro quer, sabe e oferece NESTA cena (a mesma
//     capitã sabe coisas diferentes em cenas diferentes); só os não vazios ficam gravados.
//   - Scene.secrets: `{ id, text, way, skill, dc, passive, from }`, as descobertas e as pistas numa lista só.
//     `way` 'check' é achado por um teste (`skill` pelo nome, `dc`, e `passive` quando a pontuação passiva basta);
//     'person' é dito por alguém do elenco (`from`, o id do grupo: "n:<npcId>" ou "m:<nome>|<fonte>"). Os campos do outro
//     jeito ficam guardados (trocar de jeito e voltar não perde a CD). Achado ou não é do documento de jogo.
//   - Scene.hazards: `{ id, kind, name, text, ref, spot, disarm, save, damage }`, as armadilhas e os perigos.
//     `kind` 'trap' ou 'hazard'; `ref` `{ name, source }` quando veio do `trapshazards.json` (o texto abre de lá), null
//     quando o mestre escreveu (o texto é o `text`); `spot` e `disarm` `{ skill, dc }` ou null (desarmar sem teste),
//     `save` `{ ability, dc }` ou null, `damage` uma lista de `{ formula, type }`. Os números são copiados do texto ao
//     pôr na cena (`hazardRules`) e o mestre os edita; notado, desarmado e disparado é do documento de jogo.
//
// DECISÕES E ARMADILHAS
//   - Datas em ISO (como o personagem): ordenar compara pelo Date.parse, nunca pela
//     subtração das strings (pages/roster.js).
//   - O migrate coage cada campo: um arquivo de aventura de outro aparelho (A5) pode
//     chegar faltando campos, e a tela nunca deve quebrar por isso.
// -----------------------------------------------------------------------------

import { makeId } from './character';

export const ADVENTURE_SCHEMA_VERSION = 2;

/** O patch de uma criatura (um objeto), ou null. */
const patchOf = (p) => (p && typeof p === 'object' && !Array.isArray(p) ? p : null);
const str = (v, d = '') => (typeof v === 'string' ? v : d);
const arr = (v) => (Array.isArray(v) ? v : []);
const now = () => new Date().toISOString();
const clampLevel = (n) => Math.min(20, Math.max(1, Math.floor(Number(n) || 1)));

/**
 * Uma aventura nova.
 * @param {{ name?: string, campaignId?: string }} [opts]
 */
export function createAdventure({ name = '', campaignId = '' } = {}) {
  const at = now();
  return {
    schemaVersion: ADVENTURE_SCHEMA_VERSION,
    id: makeId(),
    campaignId,
    name,
    story: '',
    notes: '',
    cover: null,
    images: [],
    pinned: [],
    party: [],
    monsters: [],
    order: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** Coerção de uma aventura salva (ou vinda de um arquivo) para a forma atual. */
export function migrateAdventure(raw) {
  const base = createAdventure();
  const src = raw && typeof raw === 'object' ? raw : {};
  const rest = { ...src };
  delete rest.characterIds;
  delete rest.world;
  return {
    ...base,
    ...rest,
    schemaVersion: ADVENTURE_SCHEMA_VERSION,
    id: str(src.id) || base.id,
    campaignId: str(src.campaignId),
    name: str(src.name),
    story: str(src.story) || str(src.world),
    notes: str(src.notes),
    cover: str(src.cover) || null,
    images: arr(src.images).filter((u) => typeof u === 'string' && u),
    pinned: arr(src.pinned).filter((u) => typeof u === 'string' && u),
    party: arr(src.party).map(playerOf).filter(Boolean),
    monsters: arr(src.monsters).filter((m) => m && str(m.name)).map((m) => ({ name: m.name, source: str(m.source), ...(patchOf(m.patch) ? { patch: m.patch } : {}), ...(str(m.notes) ? { notes: m.notes } : {}), ...(str(m.img) ? { img: m.img } : {}), ...(m.hideArt === true ? { hideArt: true } : {}) })),
    order: Number.isFinite(src.order) ? src.order : null,
    createdAt: str(src.createdAt) || base.createdAt,
    updatedAt: str(src.updatedAt) || str(src.createdAt) || base.updatedAt,
  };
}

/** As aventuras na ordem do mestre; as que ele não ordenou vêm depois, da mais antiga para a mais nova. */
export function inOrder(list) {
  const at = (a) => Date.parse(a.createdAt) || 0;
  return [...list].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || at(a) - at(b));
}

/**
 * Um jogador novo do grupo.
 * @param {{ name?: string, level?: number, characterId?: string, img?: string }} [opts]
 */
export function createPlayer({ name = '', level = 1, characterId = '', img = '' } = {}) {
  return { id: makeId(), name, level: clampLevel(level), ...(characterId ? { characterId } : {}), ...(img ? { img } : {}) };
}

/** Um jogador válido (id, nome, nível e o personagem que entrou por ele numa sessão), ou null. */
export function playerOf(p) {
  if (!p || typeof p !== 'object') return null;
  return { id: str(p.id) || makeId(), name: str(p.name), level: clampLevel(p.level), ...(str(p.characterId) ? { characterId: p.characterId } : {}), ...(str(p.img) ? { img: p.img } : {}) };
}

/** "level 5", "levels 4-6", ou vazio sem grupo. */
export function partyLevels(party) {
  const levels = (party ?? []).map((p) => p.level);
  if (!levels.length) return '';
  const lo = Math.min(...levels);
  const hi = Math.max(...levels);
  return lo === hi ? `level ${lo}` : `levels ${lo}-${hi}`;
}

/**
 * Um NPC novo de uma aventura.
 * @param {string} adventureId
 * @param {{ name?: string, creature?: {name: string, source: string}|null, characterId?: string|null }} [opts]
 */
export function createNpc(adventureId, { name = '', creature = null, block = null, characterId = null } = {}) {
  return {
    id: makeId(),
    adventureId,
    campaignId: null,
    name,
    img: null,
    notes: '',
    creature: characterId ? null : creature,
    block: characterId || creature ? null : block,
    patch: {},
    characterId,
  };
}

/**
 * O bloco de um NPC feito em branco, no formato do 5etools: um humanoide médio comum, com um ataque e um
 * traço que o mestre renomeia, muda e duplica no editor (a ação do zero ainda não existe).
 * @param {string} [name]
 */
export function blankNpcBlock(name = 'New NPC') {
  return {
    name,
    source: 'Custom',
    size: ['M'],
    type: 'humanoid',
    ac: [10],
    hp: { average: 9, formula: '2d8' },
    speed: { walk: 30 },
    str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10,
    passive: 10,
    languages: ['Common'],
    cr: '0',
    trait: [{ name: 'Trait', entries: ['Describe what this creature can do, or remove this trait.'] }],
    action: [{ name: 'Attack', entries: ['{@atkr m} {@hit 2}, reach 5 ft. {@h}3 ({@damage 1d6}) Bludgeoning damage.'] }],
  };
}

/** Coerção de um NPC salvo para a forma atual. */
export function migrateNpc(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = createNpc(str(src.adventureId));
  const characterId = str(src.characterId) || null;
  const creature = !characterId && src.creature && typeof src.creature === 'object' && str(src.creature.name)
    ? { name: src.creature.name, source: str(src.creature.source) }
    : null;
  const block = !characterId && !creature && src.block && typeof src.block === 'object' && !Array.isArray(src.block) ? src.block : null;
  return {
    ...base,
    ...src,
    id: str(src.id) || base.id,
    campaignId: str(src.campaignId) || null,
    name: str(src.name),
    img: str(src.img) || null,
    hideArt: src.hideArt === true,
    notes: str(src.notes),
    creature,
    block,
    patch: patchOf(src.patch) ?? {},
    characterId,
  };
}

const PARTICIPANT_KINDS = new Set(['character', 'npc', 'monster']);

/** As três atitudes de uma criatura (o glossário do XPHB). */
export const ATTITUDES = ['friendly', 'indifferent', 'hostile'];

/** A atitude com que um participante entra na cena: a gravada, ou monstro hostil e NPC indiferente. */
export function attitudeOf(p) {
  if (ATTITUDES.includes(p?.attitude)) return p.attitude;
  return p?.kind === 'monster' ? 'hostile' : 'indifferent';
}

/** O que uma criatura quer, sabe e oferece na cena. */
export const TALK_FIELDS = ['wants', 'knows', 'offers'];

/** Os textos de conversa não vazios de um participante. */
export function talkOf(p) {
  return Object.fromEntries(TALK_FIELDS.filter((k) => str(p?.[k]).trim()).map((k) => [k, p[k]]));
}

/** O participante com a atitude dele, gravada só quando não é a padrão do tipo. */
export function withAttitude(p, attitude) {
  const plain = { ...p };
  delete plain.attitude;
  return ATTITUDES.includes(attitude) && attitude !== attitudeOf(plain) ? { ...plain, attitude } : plain;
}

/** Um participante de cena válido, ou null. */
function participantOf(p) {
  if (!p || !PARTICIPANT_KINDS.has(p.kind)) return null;
  if (p.kind === 'monster') {
    if (!p.ref || !str(p.ref.name)) return null;
    const count = Math.max(1, Math.floor(Number(p.count) || 1));
    const gone = Array.isArray(p.gone) ? p.gone.filter((n) => Number.isInteger(n) && n > 0) : [];
    return withAttitude({ kind: 'monster', ref: { name: p.ref.name, source: str(p.ref.source) }, count, ...(gone.length ? { gone } : {}), ...talkOf(p) }, p.attitude);
  }
  if (!str(p.ref)) return null;
  return p.kind === 'npc' ? withAttitude({ kind: 'npc', ref: p.ref, ...talkOf(p) }, p.attitude) : { kind: p.kind, ref: p.ref };
}

/** Os dois jeitos de achar um segredo: um teste, ou alguém da cena que conta. */
export const SECRET_WAYS = ['check', 'person'];

/** Um segredo novo (a CD 15 é a Moderate do XPHB). */
export function createSecret({ text = '', way = 'check', skill = 'Investigation', dc = 15, passive = false, from = null } = {}) {
  return { id: makeId(), text, way, skill, dc, passive, from };
}

/** Um segredo de cena válido, ou null. */
export function secretOf(s) {
  if (!s || typeof s !== 'object') return null;
  const dc = Math.trunc(Number(s.dc));
  return {
    id: str(s.id) || makeId(),
    text: str(s.text),
    way: SECRET_WAYS.includes(s.way) ? s.way : 'check',
    skill: str(s.skill) || 'Investigation',
    dc: Number.isFinite(dc) && dc > 0 ? Math.min(dc, 40) : 15,
    passive: s.passive === true,
    from: str(s.from) || null,
  };
}

/** Um teste de perícia ou ferramenta com a CD (`{ skill, dc }`), ou null. */
export function checkOf(c) {
  if (!c || typeof c !== 'object' || !str(c.skill)) return null;
  const dc = Math.trunc(Number(c.dc));
  return { skill: c.skill, dc: Number.isFinite(dc) && dc > 0 ? Math.min(dc, 40) : 15 };
}

/** Uma salvaguarda com a CD (`{ ability, dc }`, o atributo pelo nome), ou null. */
export function saveOf(s) {
  if (!s || typeof s !== 'object' || !str(s.ability)) return null;
  const dc = Math.trunc(Number(s.dc));
  return { ability: s.ability, dc: Number.isFinite(dc) && dc > 0 ? Math.min(dc, 40) : 15 };
}

/** Uma parte de dano (`{ formula, type }`), ou null. */
export function damageOf(d) {
  if (!d || typeof d !== 'object' || !str(d.formula).trim()) return null;
  return { formula: d.formula.trim(), type: str(d.type).toLowerCase() };
}

/** Uma armadilha ou um perigo novo; sem `ref`, uma armadilha própria com a percepção na CD 15 (a Moderate do XPHB). */
export function createHazard({ kind = 'trap', name = '', text = '', ref = null, spot, disarm = null, save = null, damage = [] } = {}) {
  return {
    id: makeId(),
    kind,
    name,
    text,
    ref,
    spot: spot === undefined ? (ref ? null : { skill: 'Perception', dc: 15 }) : spot,
    disarm,
    save,
    damage,
  };
}

/** Uma armadilha ou um perigo de cena válido, ou null. */
export function hazardOf(h) {
  if (!h || typeof h !== 'object') return null;
  const ref = h.ref && typeof h.ref === 'object' && str(h.ref.name) ? { name: h.ref.name, source: str(h.ref.source) } : null;
  return {
    id: str(h.id) || makeId(),
    kind: h.kind === 'hazard' ? 'hazard' : 'trap',
    name: str(h.name) || ref?.name || '',
    text: str(h.text),
    ref,
    spot: checkOf(h.spot),
    disarm: checkOf(h.disarm),
    save: saveOf(h.save),
    damage: arr(h.damage).map(damageOf).filter(Boolean),
  };
}

/** Um item de cena válido, ou null. */
function sceneItemOf(i) {
  if (!i || !str(i.name)) return null;
  return {
    name: i.name,
    source: str(i.source),
    quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)),
    givenTo: str(i.givenTo) || null,
  };
}

/** Os focos de uma cena: os três pilares do XPHB; vazio é uma cena sem foco marcado. */
export const SCENE_FOCUS = ['combat', 'social', 'exploration'];

/**
 * Uma cena nova de uma aventura.
 * @param {string} adventureId
 * @param {{ name?: string, order?: number }} [opts]
 */
export function createScene(adventureId, { name = '', order = 0 } = {}) {
  return {
    id: makeId(),
    adventureId,
    order,
    name,
    played: false,
    setting: '',
    notes: '',
    images: [],
    scenery: null,
    participants: [],
    items: [],
    secrets: [],
    hazards: [],
    focus: '',
  };
}

/** Coerção de uma cena salva para a forma atual. */
export function migrateScene(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = createScene(str(src.adventureId));
  return {
    ...base,
    ...src,
    id: str(src.id) || base.id,
    order: Number.isFinite(src.order) ? src.order : 0,
    name: str(src.name),
    played: src.played === true,
    setting: str(src.setting),
    notes: str(src.notes),
    images: arr(src.images).filter((u) => typeof u === 'string' && u),
    scenery: str(src.scenery) || null,
    participants: arr(src.participants).map(participantOf).filter(Boolean),
    items: arr(src.items).map(sceneItemOf).filter(Boolean),
    secrets: arr(src.secrets).map(secretOf).filter(Boolean),
    hazards: arr(src.hazards).map(hazardOf).filter(Boolean),
    focus: SCENE_FOCUS.includes(src.focus) ? src.focus : '',
  };
}
