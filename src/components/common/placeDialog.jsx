// =============================================================================
// placeDialog: a janela de um lugar (escuro, vento forte, gelo fino), com o que o app faz ali
// =============================================================================
// O QUE FAZ
//   Abre a regra de uma condição da cena com uma lista curta em cima: o que o app já faz por ela nesta mesa (engine/surroundings).
//   É a mesma janela para o mestre e para o jogador.
//
// FUNÇÕES
//   showPlace({ name, db, actions }): a janela; resolve a ação do rodapé, se houver (as do gelo fino, do mestre).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh.
//   - Sem a regra no dado (uma fonte que não a traz), a janela mostra só a lista.
// -----------------------------------------------------------------------------

import { placeLines } from '../../engine/surroundings';
import environmentEntity, { noteOf } from '../../selector/entities/environment';
import useDialogStore from '../../store/dialogStore';
import { showDetailPopup } from './detailPopup';
import styles from './placeDialog.module.css';

/** Abre a janela de um lugar. */
export function showPlace({ name, db, actions = [] }) {
  const lines = placeLines(name);
  const shown = lines.length ? lines : [noteOf(name)].filter(Boolean);
  const body = shown.length ? (
    <section className={styles.does}>
      <h3 className={styles.title}>At this table</h3>
      <ul className={styles.list}>{shown.map((l) => <li key={l}>{l}</li>)}</ul>
    </section>
  ) : null;
  const raw = environmentEntity.list(db).find((x) => x.name === name);
  if (raw) return showDetailPopup({ entity: environmentEntity, raw, db, actions, extra: body });
  return useDialogStore.getState().open({ variant: 'preview', kicker: environmentEntity.title, title: name, message: body, dismissable: true, showClose: true, actions, maxWidth: 560 });
}
