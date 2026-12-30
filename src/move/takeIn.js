// =============================================================================
// takeIn: grava neste endereço o que veio do antigo
// =============================================================================
// O QUE FAZ
//   Num endereço vazio, as linhas entram como estavam. Num que já tem personagens, campanhas ou criaturas, cada coisa entra pela regra do
//   Import: igual é pulada, diferente entra ao lado como cópia, e nada do que está aqui é trocado.
//
// FUNÇÕES
//   takeIn(raw): grava tudo e deixa o recado das boas-vindas (WELCOME, lido por components/common/MovedWelcome).
//   mergeKept(theirs, ours): dois valores do localStorage feitos de listas por id, juntos; o daqui vale.
//   Por dentro: isEmpty(), putAll(tables), putBeside(raw), putLocal(local, empty).
//
// DECISÕES E ARMADILHAS
//   - O compêndio não vem: a fonte vem, e o app o baixa de novo.
//   - As chaves dos QR das campanhas vêm, ao contrário do arquivo de Export: é o mesmo aparelho e a mesma pessoa.
//   - Um item que falha não segura os outros: o nome dele vai no recado, e ele continua no endereço antigo.
//   - Duas abas mudando ao mesmo tempo passam uma de cada vez, e a segunda encontra tudo igual.
// -----------------------------------------------------------------------------

import db from '../data/db';
import { clashOf, restore } from '../data/backupRepo';
import { itemsOf } from '../schema/backup';
import { WELCOME } from './welcome';

const MERGED = ['flyby-campaigns', 'flyby-roster'];
const THINGS = ['characters', 'campaigns', 'adventures', 'creatures'];
const ROWS = [...THINGS, 'play', 'npcs', 'scenes', 'scenePlay', 'chats', 'chatPics'];

/** Dois valores feitos de listas por id, juntos. */
export function mergeKept(theirs, ours) {
  const [a, b] = [JSON.parse(theirs), JSON.parse(ours ?? '{}')];
  return JSON.stringify({ ...a, ...b, ...Object.fromEntries(Object.keys(a).map((k) => [k, { ...a[k], ...b[k] }])) });
}

/** Não há nada da pessoa neste endereço? */
const isEmpty = async () => (await Promise.all(THINGS.map((t) => db[t].count()))).every((n) => n === 0);

/** As linhas como estavam. */
const putAll = (tables) => db.transaction('rw', ROWS.map((t) => db[t]), async () => {
  for (const t of ROWS) if (tables[t]?.length) await db[t].bulkPut(tables[t]);
});

/** Cada coisa ao lado do que já está aqui; devolve os nomes do que não entrou. */
async function putBeside(raw) {
  const failed = [];
  const items = itemsOf(raw).filter((x) => x.group !== 'settings');
  for (const item of items.sort((a, b) => (b.group === 'creatures') - (a.group === 'creatures'))) {
    try {
      if (await clashOf(item) !== 'same') await restore(item);
    } catch (e) {
      console.error('Failed to move', item.name, e);
      failed.push(item.name);
    }
  }
  const { chats = [], chatPics = [] } = raw.tables;
  const have = new Set(await db.chats.toCollection().primaryKeys());
  await db.chats.bulkPut(chats.filter((c) => !have.has(c.key)));
  await db.chatPics.bulkPut(chatPics.filter((p) => !have.has(p.chat)));
  return failed;
}

/** O que mora no localStorage. */
function putLocal(local, empty) {
  for (const [key, value] of Object.entries(local)) {
    const ours = localStorage.getItem(key);
    if (MERGED.includes(key)) localStorage.setItem(key, mergeKept(value, ours));
    else if (empty || ours === null) localStorage.setItem(key, value);
  }
}

/** Grava tudo. */
export async function takeIn(raw) {
  const { tables = {}, local = {} } = raw;
  const write = async () => {
    const empty = await isEmpty();
    const count = (group) => itemsOf(raw).filter((x) => x.group === group).length;
    const failed = empty ? (await putAll(tables), []) : await putBeside({ ...raw, tables });
    for (const row of tables.kv ?? []) if (empty || !await db.kv.get(row.key)) await db.kv.put(row);
    putLocal(local, empty);
    localStorage.setItem(WELCOME, JSON.stringify({ characters: count('characters'), campaigns: count('campaigns'), installed: !!raw.installed, failed }));
  };
  return navigator.locks ? navigator.locks.request('flyby-take-in', write) : write();
}
