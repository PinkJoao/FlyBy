// =============================================================================
// detailPopup: o popup de detalhe de uma entidade
// =============================================================================
// O QUE FAZ
//   Abre a MESMA ficha do SelectorPanel (DetailView) num diálogo empilhável.
//  É o que torna clicáveis os CHIPS já escolhidos (invocações,
//   maestrias, perícias) e os links de entidade. Só exporta a função
//   imperativa: o host é o DialogHost.
//
// FUNÇÕES
//   showDetailPopup(opts): abre o detalhe na moldura única (variant 'preview'): o tipo da entity e a fonte no kicker, o nome no título, por isso o
//     DetailView vem com `hideHeader`. Com `actions` ({ label, value, tone }),
//     os botões de uso no rodapé (o play mode: Cast, Attack, Use); a
//     promessa resolve o `value` escolhido, ou nada. `actions` pode ser uma função do círculo escolhido na janela (level, reading): o botão
//     acompanha. `who` é quem lê, `status` o fim da linha do nome, e `extra` o que vem antes da regra.
//   isWide(entity, raw): a janela tem números para a coluna da esquerda?
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import PopupDetail from './PopupDetail';

const isWide = (entity, raw, db, who) => {
  const w = entity?.window?.(raw, { db, who });
  return !!(w?.tiles?.length || w?.steps?.length);
};

/** Abre o detalhe de `raw` com a config de `entity`; resolve a ação escolhida no rodapé, se houver. */
export function showDetailPopup({ entity, raw, db, actions = [], foil = null, who = null, status = null, level = null, extra = null }) {
  if (!raw) return Promise.resolve(null);
  return useDialogStore.getState().open({
    variant: 'preview',
    kicker: entity?.title,
    source: raw.source,
    title: raw.name,
    message: <PopupDetail entity={entity} raw={raw} db={db} foil={foil} who={who} status={status} first={level} actions={actions} extra={extra} />,
    dismissable: true,
    showClose: true,
    actions: typeof actions === 'function' ? actions(level) : actions,
    maxWidth: isWide(entity, raw, db, who) ? 860 : 560,
  });
}
