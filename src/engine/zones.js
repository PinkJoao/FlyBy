// =============================================================================
// zones: as áreas que ficam na cena e pegam quem começa ou termina a vez nelas
// =============================================================================
// O QUE FAZ
//   Web, Spirit Guardians, Moonbeam e Conjure Animals ficam no lugar e pegam de novo quem segue ali. Quando o mestre aplica uma dessas magias,
//   a cena guarda a zona, e a faixa de lembretes pergunta por cada criatura na vez dela. O app não sabe onde ninguém está: o mestre responde.
//
// FUNÇÕES
//   zoneWhen(raw): 'start' ou 'end', quando o texto da magia pega quem fica, ou null.
//   zoneOp({ log, player }): a operação que põe a zona na cena; `log`, o turno do jogador (composerDraft).
//   zonesEndOps(effects, member): as que acabam com a concentração de alguém.
//   zoneReminders({ effects, slot, before, done }): os lembretes de agora. `slot`: { member, name } de quem está na vez, e `before`, de quem
//     acabou de agir; `done(zona, membro)`: já respondido.
//
// DECISÕES E ARMADILHAS
//   - Só magia com área: "ends its turn in a location where it can't see you" (Fear) não é lugar nenhum.
//   - A zona sai com a concentração, com o combate ou pelo X na linha da cena.
//   - Quem lançou não é lembrado da própria zona, e nem os outros jogadores: a ficha deles é que sabe se estão ali.
// -----------------------------------------------------------------------------

const PLAIN = /[{]@\w+ ([^|}]*)[^}]*[}]/g;

/** Quando uma magia pega de novo quem fica na área dela. */
export function zoneWhen(raw) {
  if (!raw || raw.duration?.every((d) => d.type === 'instant')) return null;
  const text = JSON.stringify(raw.entries ?? []).replace(PLAIN, '$1');
  const found = text.match(/\b(start|end)s? (?:its|their|a) turn (?:there|(?:in|within|inside|on) (?!an? (?:location|space|area) where)|anywhere)/i);
  return found ? found[1].toLowerCase() : null;
}

/** A zona posta na cena. */
export function zoneOp({ log, player }) {
  const { name, zone, entry, level } = log.source;
  const when = `${zone === 'start' ? 'starts' : 'ends'} its turn there`;
  return {
    op: 'sceneEffect',
    name,
    on: true,
    effect: {
      notes: [`${player.name}: a creature that enters it or ${when}${log.save ? ` makes a DC ${log.save.dc} save` : ''}`],
      ...(log.source.concentration ? { concentrationOf: player.id } : {}),
      zone: { by: player.id, entry, level, when: zone, save: log.save },
    },
  };
}

/** As zonas que acabam com a concentração de alguém. */
export const zonesEndOps = (effects, member) => (effects ?? []).filter((e) => e.concentrationOf === member).map((e) => ({ op: 'sceneEffect', name: e.label, on: false }));

/** Os lembretes das zonas para quem começa e para quem terminou a vez. */
export function zoneReminders({ effects, slot, before, done }) {
  return (effects ?? []).filter((e) => e.zone).flatMap((e) => {
    const who = e.zone.when === 'start' ? slot : before;
    if (!who || done(e.label, who.member)) return [];
    return [{ kind: 'zone', key: `zone:${e.label}:${who.member}`, label: `${who.name} · in ${e.label}?`, member: who.member, zone: e }];
  });
}
