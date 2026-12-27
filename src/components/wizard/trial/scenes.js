// =============================================================================
// scenes: a situação em que cada perícia se prova no teste do personagem
// =============================================================================
// O QUE FAZ
//   Uma frase por perícia, com o que está em jogo, o que acontece se der certo e se não der.
//
// FUNÇÕES
//   sceneOf(skill): { setup, yes, no } da perícia; uma perícia fora da lista (conteúdo importado) tem a frase genérica.
//
// DECISÕES E ARMADILHAS
//   - Falhar nunca encerra a história: a frase do "não" diz o preço, e a cena segue.
// -----------------------------------------------------------------------------

const SCENE = {
  acr: 'A rope bridge sways over the river. You have to cross it.|You run across without looking down.|You slip, and hang on by one hand.',
  ani: 'A stray dog growls and blocks the way to the inn.|It sniffs your hand and lets you pass.|It barks, and the whole street wakes up.',
  arc: 'A circle of runes glows on the inn floor. You try to read it.|It is a warding circle. You know how to step around it.|The runes mean nothing to you.',
  ath: 'The bridge is out. You take a run and jump the gap.|You land on the other side, on your feet.|You land in the mud, one yard short.',
  dec: 'A guard asks for your papers. You have none, so you make up a story.|He waves you through.|He does not believe a word of it.',
  his: 'An old banner hangs in the inn. You try to remember whose it was.|A lost king, and his tomb is close to here.|It looks old. That is all you can say.',
  ins: 'The innkeeper smiles too much. You try to tell what he is hiding.|He is scared of somebody upstairs.|He seems nice enough. Maybe too nice.',
  itm: 'A thug blocks the alley. You stare him down.|He steps aside.|He laughs, and calls his friends.',
  inv: 'One book on the shelf has no dust on it. You look closer.|It opens a door behind the shelf.|It is a book. A clean one.',
  med: 'A traveler lies still by the road. You try to help.|You find the fever in time.|You cannot tell what is wrong.',
  nat: 'You are hungry, and you find blue berries. You try to tell if they are safe.|They are, and they taste great.|You are not sure. You stay hungry.',
  prc: 'Something moves behind the trees. You listen.|Three wolves, on your left.|The wind, you tell yourself.',
  prf: 'The inn goes quiet and looks at you. You put on a show.|They cheer, and dinner is free.|Somebody coughs.',
  per: 'The last ferry is full. You ask the ferryman for one more seat.|He makes room for you.|He shakes his head.',
  rel: 'A symbol is carved on a tomb. You try to name the god.|You know it, and the prayer that opens the door.|You have never seen it.',
  slt: "The key hangs from the guard's belt. You reach for it.|It is in your pocket, and he saw nothing.|His hand closes on yours.",
  ste: 'Two guards talk by the gate. You try to slip past them.|They never turn around.|A twig snaps. They both look up.',
  sur: 'The trail splits in the mud. You look for the right one.|The left one, an hour ago.|Every track looks the same.',
};

/** A situação de uma perícia. */
export function sceneOf(skill) {
  const [setup, yes, no] = (SCENE[skill.skill] ?? `Now is the time for ${skill.name}.|It works.|Not this time.`).split('|');
  return { setup, yes, no };
}
