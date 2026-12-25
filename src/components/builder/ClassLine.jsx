// =============================================================================
// ClassLine: a linha das classes embaixo do nome, que abre os níveis por classe
// =============================================================================
// O QUE FAZ
//   Escreve "Fighter 5 · Wizard 3" e, ao tocar, abre uma janela com cada classe, a subclasse, o nível e os dados de vida. Era o tile Level da ficha,
//   que repetia o número da linha e o do seletor de nível (DDL-0461). Vale na ficha e no jogo.
//
// FUNÇÕES
//   cap(s): a primeira letra maiúscula. LevelList(props): o conteúdo da janela. ClassLine(props): a linha.
// -----------------------------------------------------------------------------

import { classSummary, totalLevel } from '../../schema/character';
import { useData } from '../../data/dataContext';
import { resolveClassObj } from '../../engine/resolve';
import useDialogStore from '../../store/dialogStore';
import sheet from './StatsHeader.module.css';
import styles from './ClassLine.module.css';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** As classes, uma por linha. */
function LevelList({ classes, db }) {
  return (
    <div>
      {classes.map((c) => {
        const faces = resolveClassObj(db, c.classId, c.source)?.hd?.faces;
        return (
          <div className={sheet.breakRow} key={c.uid ?? c.classId}>
            <span className={sheet.bName}>
              {cap(c.classId)}
              {c.subclassId && <em className={sheet.bSub}>{c.subclassId}</em>}
            </span>
            <span className={sheet.bVal}>Level {c.level}{faces ? ` · ${c.level}d${faces}` : ''}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A linha das classes.
 * @param {{ character: object }} props
 */
export default function ClassLine({ character }) {
  const { db } = useData();
  const classes = (character.classes ?? []).filter((c) => c.classId);
  if (!classes.length) return 'No class set';
  const open = () =>
    useDialogStore.getState().open({
      variant: 'menu',
      title: `Level ${totalLevel(character)}`,
      message: <LevelList classes={classes} db={db} />,
      dismissable: true,
      showClose: true,
      dismissValue: null,
      maxWidth: 380,
    });
  return (
    <button type="button" className={styles.line} onClick={open} title="Levels by class">
      {classSummary(character)}
    </button>
  );
}
