// =============================================================================
// sizeDialog: abre a janela do tamanho de uma criatura
// =============================================================================
// O QUE FAZ
//   A SizeWindow num diálogo.
//
// FUNÇÕES
//   askSize({ sizes, name, art, hue }): `sizes` são os tamanhos do bloco.
//
// DECISÕES E ARMADILHAS
//   - Fora do SizeWindow.jsx porque um arquivo de componente só exporta componentes (react-refresh).
// -----------------------------------------------------------------------------

import { spaceOf } from '../../engine/creatureSize';
import { openPanel } from '../common/numberDialog';
import SizeWindow from './SizeWindow';

/** Abre a janela do tamanho. */
export const askSize = ({ sizes, name, art, hue }) => openPanel(name, <SizeWindow space={spaceOf(sizes)} name={name} art={art} hue={hue} />);
