// =============================================================================
// SceneOverlays: o que a cena desenha por cima a pedido do useSceneActions
// =============================================================================
// O QUE FAZ
//   - Os dados do jogador: o d20 em destaque (D20Overlay) ou a bandeja (DiceTrayOverlay) da última rolagem que o
//     useSceneActions gravou (`actions.rollShow`), fechados pelo `actions.closeRoll`; o mesmo par de overlays que o
//     play mode do jogador abre no `record` do Play.jsx.
//   - O seletor de efeitos que o painel do jogador pede (`actions.effectPick`), resolvido pelo
//     `actions.closeEffectPick` com o causador escolhido (ou null); com `kind` "condition" o seletor de condições (o nome)
//     e com "source" o de fontes do turno do jogador (a entrada inteira); `scope` "spell" ou "feature" troca pela
//     variante da janela por etapas (spellSourceEntity, featureSourceEntity).
//
// FUNÇÕES
//   SceneOverlays({ actions }): os overlays, ou nada quando não há o que mostrar.
//   sourceOf(source): o causador escolhido só com o que o efeito precisa (nome, tipo, categoria, duração).
//
// DECISÕES E ARMADILHAS
//   - A chave dos dados é o id do evento: duas rolagens seguidas remontam a animação, como no jogo.
//   - O seletor fica na PÁGINA, não dentro do painel do jogador: o seletor vai num portal em z-index 150 e os diálogos em
//     1000, e a prévia dele no celular também é um diálogo; o painel fecha, o seletor abre, e o painel volta preenchido.
// -----------------------------------------------------------------------------

import D20Overlay from '../../dice3d/D20Overlay';
import DiceTrayOverlay from '../../dice3d/DiceTrayOverlay';
import RollResult from '../play/RollResult';
import SelectorPanel from '../../selector/SelectorPanel';
import effectSourceEntity from '../../selector/entities/effectSource';
import conditionEntity from '../../selector/entities/condition';
import sourceEntity, { featureSourceEntity, spellSourceEntity } from '../../selector/entities/source';
import PlayerActs from '../session/PlayerActs';
import { useData } from '../../data/dataContext';

/** O causador escolhido só com o que o efeito precisa. */
const sourceOf = (source) => ({ name: source.name, kind: source.kind, categoryLabel: source.categoryLabel, duration: source.raw?.duration ?? null });
const SOURCE_BY_SCOPE = { spell: spellSourceEntity, feature: featureSourceEntity };

/** Os dados da última rolagem e o seletor de efeitos pedido pelo painel do jogador. */
export default function SceneOverlays({ actions, sceneId }) {
  const { db } = useData();
  const r = actions.rollShow;
  const pick = actions.effectPick;
  return (
    <>
      <PlayerActs actions={actions} sceneId={sceneId} />
      {r && (r.kind === 'd20'
        ? <D20Overlay key={r.event.id} show={r.show} onDone={actions.closeRoll} />
        : <DiceTrayOverlay key={r.event.id} show={r.show} onDone={actions.closeRoll} />)}
      {actions.result && <RollResult key={`${actions.result.event.id}|${actions.result.event.payload?.edited ? actions.result.event.rolls.total : ''}`} {...actions.result} />}
      {pick && (
        <SelectorPanel
          entity={pick.kind === 'condition' ? conditionEntity : pick.kind === 'source' ? SOURCE_BY_SCOPE[pick.scope] ?? sourceEntity : effectSourceEntity}
          db={db}
          currentId={pick.currentId ?? null}
          heading={pick.heading}
          onSelect={(source) => actions.closeEffectPick(pick.kind === 'condition' ? source.name : pick.kind === 'source' ? source : sourceOf(source))}
          onClose={() => actions.closeEffectPick(null)}
        />
      )}
    </>
  );
}
