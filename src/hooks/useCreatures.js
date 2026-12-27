// =============================================================================
// useCreatures: o bestiário sob demanda das listas do mestre
// =============================================================================
// O QUE FAZ
//   Carrega o bestiário quando há alguém na lista (`needed`) ou quando o seletor abre (`want`), e acha nele o retrato e o nome de cada um.
//
// FUNÇÕES
//   useCreatures(needed): { bestiary, creatureDb, artOf(ref, img), nameOf(ref), want() }. Por dentro, find(ref).
//
// DECISÕES E ARMADILHAS
//   - A criatura do mestre pode ter mudado de nome depois de entrar na cena: o nome dela vem do bestiário, e o das outras, da referência.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { useData } from '../data/dataContext';
import { isOwn } from '../schema/ownCreature';
import { creatureArt, pickCreature } from '../selector/entities/creature';
import useBestiary from './useBestiary';

export default function useCreatures(needed) {
  const { db } = useData();
  const [wanted, setWanted] = useState(false);
  const bestiary = useBestiary(wanted || needed);
  const creatureDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list ?? [] } }), [db, bestiary.list]);
  const find = (ref) => (ref ? pickCreature(bestiary.list, ref.name, ref.source) : null);
  const artOf = (ref, img = null) => creatureArt(find(ref), img);
  const nameOf = (ref) => (isOwn(ref.source) ? find(ref)?.name : null) ?? ref.name;
  return { bestiary, creatureDb, artOf, nameOf, want: () => setWanted(true) };
}
