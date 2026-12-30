// =============================================================================
// moved: o que saiu inteiro de um endereço do FlyBy, nas partes do arquivo de Export
// =============================================================================
// O QUE FAZ
//   A mudança de endereço (src/move) leva as tabelas do banco como estão, sem passar pelo app que as escreveu. Aqui elas viram as mesmas
//   partes que o arquivo de Export tem, para entrar pelas regras do Import: num aparelho que já tem coisas, e no arquivo que a página de
//   despedida do endereço antigo salva.
//
// FUNÇÕES
//   MOVE_FILE: o `kind` do que veio. movedParts(raw): { characters, campaigns, creatures, settings }, como em schema/backup.
//   Por dentro: parse(text): um valor do localStorage, ou null.
//
// DECISÕES E ARMADILHAS
//   - Uma aventura sem campanha (de antes de elas existirem, ou com a dela apagada) ganha uma com o mesmo id: mudar de novo não a dobra.
// -----------------------------------------------------------------------------

import { inOrder } from './adventure';
import { splitAdventure } from './campaign';
import { adventureFile, campaignFile } from './dmFiles';

export const MOVE_FILE = 'flyby-move';

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** As tabelas, nas partes do arquivo. */
export function movedParts({ tables = {}, local = {} }) {
  const { characters = [], play = [], campaigns = [], adventures = [], npcs = [], scenes = [], scenePlay = [], creatures = [], kv = [] } = tables;
  const plays = new Map(play.map((p) => [p.characterId, p]));
  const known = new Set(campaigns.map((c) => c.id));
  const split = adventures.filter((a) => !known.has(a.campaignId)).map(splitAdventure);
  const own = [...adventures.filter((a) => known.has(a.campaignId)), ...split.map((x) => x.adventure)];
  const fileOf = (a) => {
    const mine = scenes.filter((s) => s.adventureId === a.id);
    const ids = new Set(mine.map((s) => s.id));
    return adventureFile(a, mine, npcs.filter((n) => n.adventureId === a.id), scenePlay.filter((p) => ids.has(p.sceneId)));
  };
  const settings = parse(local['builder5e:settings']);
  const source = kv.find((x) => x.key === 'dataSource')?.value;
  return {
    characters: characters.map((character) => ({ character, ...(plays.has(character.id) ? { play: plays.get(character.id) } : {}) })),
    campaigns: [...campaigns, ...split.map((x) => x.campaign)].map((c) => campaignFile(
      c,
      npcs.filter((n) => n.campaignId === c.id && !n.adventureId),
      inOrder(own.filter((a) => a.campaignId === c.id)).map(fileOf),
    )),
    creatures,
    settings: [
      ...(settings ? [{ id: 'preferences', value: { settings, tutorials: parse(local['flyby:tutorial']) } }] : []),
      ...(source ? [{ id: 'source', value: source }] : []),
    ],
  };
}
