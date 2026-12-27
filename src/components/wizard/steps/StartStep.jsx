// =============================================================================
// StartStep: a abertura do guia, a fogueira
// =============================================================================
// O QUE FAZ
//   A primeira parada: o acampamento da tela inicial, com o herói junto do fogo se a classe já tiver sido escolhida.
//
// FUNÇÕES
//   StartStep({ character }): a abertura.
//
// DECISÕES E ARMADILHAS
//   - Não pergunta nada: as três perguntas que sugerem classes foram para a parada da classe (ClassHelp).
// -----------------------------------------------------------------------------

import CampScene from '../../home/CampScene';
import { classHue } from '../../home/classHue';
import { portraitIcon } from '../../common/portraitIcon';

/** A abertura. */
export default function StartStep({ character }) {
  const hero = character.classes?.[0]?.classId ? [{ key: character.id, src: character.meta?.portrait, icon: portraitIcon(character), hue: classHue(character) }] : [];
  return <CampScene faces={hero} />;
}
