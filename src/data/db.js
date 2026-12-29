// =============================================================================
// db: o banco local (Dexie e IndexedDB)
// =============================================================================
// O QUE FAZ
//   Uma única instância Dexie com estas tabelas:
//     kv: pares chave-valor de controle (o timestamp do cache, por exemplo).
//     compendium: o dataset do 5etools POR ARQUIVO ({ key: 'races', data }). Em
//       linhas, e não num blob único, para deixar aberta a leitura parcial no
//       mobile sem segurar tudo na memória.
//     characters: os personagens, indexados por id e por updatedAt.
//     play: o documento de jogo de cada personagem (engine/playState), pela
//       chave characterId; desde a versão 2.
//     adventures, npcs, scenes, scenePlay: o lado do mestre (schema/adventure.js); NPCs e cenas pela aventura (índice adventureId), o estado de jogo
//       de uma cena pela chave sceneId; desde a versão 3.
//     campaigns: as campanhas, acima das aventuras (schema/campaign.js); desde a versão 4.
//     creatures: as criaturas do mestre; desde a versão 5.
//     chats, chatPics: as linhas da mesa e as imagens delas (data/chatRepo); desde a versão 6.
//
// DECISÕES E ARMADILHAS
//   - O estado de jogo mora FORA do personagem: o
//     personagem segue só com decisões, o builder não regrava o log a cada
//     edição e o export não precisa filtrar nada.
//   - As versões 2 a 6 só DECLARAM tabelas e índices; o Dexie mantém o resto, e um banco antigo sobe sem migração de dados. As
//     aventuras de antes das campanhas são separadas na leitura (adventureRepo.settleCampaigns), com uma cópia guardada.
//   - Dexie, e não localforage, pela robustez e compatibilidade mobile de longo
//     prazo: queries indexadas e leitura seletiva.
//   - O nome do banco é próprio ('builder5e') para não colidir com bancos antigos
//     que o localforage criou antes da migração.
// -----------------------------------------------------------------------------

import Dexie from 'dexie';

// ATENÇÃO: o nome do banco é a chave dos dados salvos de cada usuário; renomear perde tudo.
export const db = new Dexie('builder5e');

db.version(1).stores({
  kv: 'key',
  compendium: 'key',
  characters: 'id, meta.updatedAt',
});

db.version(2).stores({
  play: 'characterId',
});

db.version(3).stores({
  adventures: 'id, updatedAt',
  npcs: 'id, adventureId',
  scenes: 'id, adventureId',
  scenePlay: 'sceneId',
});

db.version(4).stores({
  adventures: 'id, updatedAt, campaignId',
  npcs: 'id, adventureId, campaignId',
  campaigns: 'id, updatedAt',
});

db.version(5).stores({
  creatures: 'id',
});

db.version(6).stores({
  chats: 'key',
  chatPics: 'id, chat',
});

export default db;
