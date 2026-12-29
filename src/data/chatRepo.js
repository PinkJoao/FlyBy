// =============================================================================
// chatRepo: as linhas da mesa que ficam no aparelho (Dexie)
// =============================================================================
// O QUE FAZ
//   Guarda, por campanha (o mestre) ou por personagem (o jogador), as últimas linhas da mesa: a conversa, as imagens, as rolagens dos outros
//   (engine/sessionFeed). As imagens moram à parte, na tabela `chatPics`, para gravar uma linha não regravar todas elas.
//
// FUNÇÕES
//   getChat(key): as linhas, da mais nova para a mais velha, com as imagens.
//   saveChat(key, lines): grava a lista e apaga as imagens que nenhuma linha usa mais.
//   removeChat(key): esquece tudo. Por dentro: picId(key): o id de uma imagem no banco.
//   O cenário do jogador (hooks/useScenery) usa as mesmas, com uma chave dele.
//
// DECISÕES E ARMADILHAS
//   - Fora do documento de jogo, para o desfazer nunca alcançar uma mensagem.
//   - `warm` guarda o que foi gravado por último: quem sai da mesa vê a lista na hora, sem esperar o banco.
//   - O arquivo com tudo (backupRepo) não leva a conversa: ela é do aparelho.
// -----------------------------------------------------------------------------

import db from './db';

const warm = new Map();
const picId = (key) => (id) => `${key}|${id}`;

export async function getChat(key) {
  if (warm.has(key)) return warm.get(key);
  const row = await db.chats.get(key);
  if (!row) return [];
  const pics = new Map((await db.chatPics.where('chat').equals(key).toArray()).map((p) => [p.id, p.src]));
  const at = picId(key);
  const lines = row.lines.map((l) => (l.pic === true ? { ...l, pic: pics.get(at(l.id)) } : l)).filter((l) => l.pic !== undefined || !('pic' in l));
  if (!warm.has(key)) warm.set(key, lines);
  return warm.get(key);
}

export async function saveChat(key, lines) {
  warm.set(key, lines);
  const withPic = lines.filter((l) => l.pic);
  const at = picId(key);
  await db.transaction('rw', db.chats, db.chatPics, async () => {
    const have = new Set(await db.chatPics.where('chat').equals(key).primaryKeys());
    const want = new Set(withPic.map((l) => at(l.id)));
    await db.chatPics.bulkPut(withPic.filter((l) => !have.has(at(l.id))).map((l) => ({ id: at(l.id), chat: key, src: l.pic })));
    await db.chatPics.bulkDelete([...have].filter((id) => !want.has(id)));
    await db.chats.put({ key, lines: lines.map((l) => (l.pic ? { ...l, pic: true } : l)) });
  });
}

export async function removeChat(key) {
  warm.delete(key);
  await db.transaction('rw', db.chats, db.chatPics, async () => {
    await db.chats.delete(key);
    await db.chatPics.where('chat').equals(key).delete();
  });
}
