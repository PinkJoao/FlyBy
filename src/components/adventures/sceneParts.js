// =============================================================================
// sceneParts: as três abas da cena e quantas coisas há em cada uma
// =============================================================================
// O QUE FAZ
//   As abas são as mesmas em Build e em Play (DDL-0476), e a barra diz quantos há no Cast e no Finds.
//
// FUNÇÕES
//   SCENE_TABS: Story, Cast e Finds, na ordem. findsOf(scene): quantos segredos, armadilhas e itens. sceneTabItems(scene, cast): os itens
//     da TabBar, com `cast` pessoas na cena.
// -----------------------------------------------------------------------------

export const SCENE_TABS = ['Story', 'Cast', 'Finds'];

/** Quantos segredos, armadilhas e itens a cena tem. */
export const findsOf = (scene) => scene.secrets.length + scene.hazards.length + scene.items.length;

/** Os itens da barra de abas da cena. */
export const sceneTabItems = (scene, cast) => [
  { id: 'Story', label: 'Story' },
  { id: 'Cast', label: 'Cast', count: cast },
  { id: 'Finds', label: 'Finds', count: findsOf(scene) },
];
