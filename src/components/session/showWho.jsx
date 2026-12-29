// =============================================================================
// showWho: abre o cartão de quem o jogador tocou na ordem do combate
// =============================================================================
// FUNÇÕES
//   showWho(props): a janela, com o WhoCard dentro; as props são as dele.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import WhoCard from './WhoCard';

export const showWho = (props) => menu({ title: props.row.name, maxWidth: 420, content: <WhoCard {...props} /> });
