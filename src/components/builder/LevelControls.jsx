// =============================================================================
// LevelControls: subir e descer de nível pelo topo da ficha
// =============================================================================
// O QUE FAZ
//   Dois botões ao lado do Export. Com uma classe, o clique resolve; em
//   multiclasse, pergunta qual muda (diálogo in-app). O nível total vai até 20;
//   nenhuma classe desce abaixo de 1 (remover é decisão da aba Class), então o
//   menos só oferece classes acima de 1 e some sem nenhuma. O Builder detecta o +1
//   e abre o guia de level-up, se houver o que preencher.
//
// FUNÇÕES
//   openDialog(opts): abre uma janela na pilha.
//   classLabel(cls): "Warlock (level 5)".
//   Which(props): os brasões das classes, na janela.
//   pickClass(classes, title): o uid escolhido, ou null (com uma opção, não
//     pergunta).
//   LevelControls(props): os botões. `flip` é a identidade da troca de modo
//     (pages/Character): a pílula vira os descansos do jogo crescendo, e volta.
// -----------------------------------------------------------------------------

import { useContext } from 'react';
import useDialogStore from '../../store/dialogStore';
import { DialogCloseContext } from '../common/dialogContext';
import { Crest } from './ClassCrest';
import { totalLevel } from '../../schema/character';
import styles from './LevelControls.module.css';
import AnimatedNumber from '../common/AnimatedNumber';
import Icon from '../common/Icon';

const MAX_TOTAL_LEVEL = 20;

const openDialog = (opts) => useDialogStore.getState().open(opts);

/** O rótulo de uma classe no diálogo. */
function classLabel(cls) {
  return `${cls.classId ? cls.classId[0].toUpperCase() + cls.classId.slice(1) : 'Class'} (level ${cls.level})`;
}

/** Os brasões das classes, para escolher qual muda. */
function Which({ classes }) {
  const close = useContext(DialogCloseContext);
  return (
    <>
      <p>This character has more than one class. Which one changes?</p>
      <div className={styles.which}>
        {classes.map((c) => <Crest key={c.uid} cls={c} label={classLabel(c)} onClick={() => close(c.uid)} />)}
      </div>
    </>
  );
}

/** Pergunta qual classe muda; o uid, ou null. */
async function pickClass(classes, title) {
  if (classes.length === 1) return classes[0].uid;
  return openDialog({
    title,
    message: <Which classes={classes} />,
    dismissable: true,
    showClose: true,
    actions: [],
  });
}

/**
 * Os controles de nível.
 * @param {object} props
 * @param {import('../../schema/character').Character} props.character
 * @param {(classes: object[]) => void} props.onChangeClasses
 */
export default function LevelControls({ character, onChangeClasses, flip }) {
  const classes = (character.classes ?? []).filter((c) => c.classId);
  const total = totalLevel(character);

  const canLevelUp = classes.length > 0 && total < MAX_TOTAL_LEVEL;
  const downable = classes.filter((c) => c.level > 1);
  const canLevelDown = downable.length > 0;

  const applyDelta = (uid, delta) =>
    onChangeClasses(character.classes.map((c) => (c.uid === uid ? { ...c, level: c.level + delta } : c)));

  const levelUp = async () => {
    const uid = await pickClass(classes, 'Level up');
    if (!uid) return;
    applyDelta(uid, +1);
  };

  const levelDown = async () => {
    const uid = await pickClass(downable, 'Level down');
    if (!uid) return;
    applyDelta(uid, -1);
  };

  return (
    <div className={styles.group} role="group" aria-label="Character level" data-flip={flip} data-flip-morph={flip ? '' : undefined}>
      <button
        type="button"
        className={styles.btn}
        onClick={levelDown}
        disabled={!canLevelDown}
        title={canLevelDown ? 'Level down' : 'A class cannot go below level 1'}
        aria-label="Level down"
      >
        <Icon name="minus" />
      </button>
      <span className={styles.level} title={`Character level ${total}`}>
        <AnimatedNumber value={total} className={styles.levelValue} />
        <span className={styles.levelLabel}>LVL</span>
      </span>
      <button
        type="button"
        className={styles.btn}
        onClick={levelUp}
        disabled={!canLevelUp}
        title={canLevelUp ? 'Level up' : `Level ${MAX_TOTAL_LEVEL} is the maximum`}
        aria-label="Level up"
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
