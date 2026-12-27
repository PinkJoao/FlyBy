// =============================================================================
// StopHelp: o que a janela do "?" de uma parada diz
// =============================================================================
// O QUE FAZ
//   O que a escolha faz, uma boa opção para a classe e por quê, e o botão que escolhe pela pessoa.
//
// FUNÇÕES
//   listed(names): "Perception and Athletics". StopHelp(props): o conteúdo.
//
// DECISÕES E ARMADILHAS
//   - A opção e o motivo aparecem ANTES do botão: quem aceita sabe o que aceitou.
//   - `pick` é { names, why, run }: sem `run`, a pessoa já tem essa opção, ou não há mais o que escolher.
//   - A janela fecha antes de escolher: a escolha de várias vai uma a uma, e a pessoa vê os cartões acenderem.
// -----------------------------------------------------------------------------

import { articleOf } from '../../engine/guidePicks';
import Button from '../common/Button';
import { useDialogClose } from '../common/dialogContext';
import styles from './StopHelp.module.css';

const listed = (names) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** A ajuda de uma parada. */
export default function StopHelp({ what, rule, classId, pick }) {
  const close = useDialogClose();
  return (
    <div className={styles.help}>
      {what && (
        <section>
          <h3>What it does</h3>
          <p>{what} {rule && <Button variant="link" onClick={rule}>The whole rule</Button>}</p>
        </section>
      )}
      {pick?.names?.length > 0 && (
        <section>
          <h3>{classId ? `A good pick for ${articleOf(classId)}` : 'A good pick'}</h3>
          <p data-entries><b>{listed(pick.names)}.</b> {pick.names.length === 1 ? pick.why : ''}</p>
          {pick.run ? (
            <Button block variant="primary" onPage data-choose-for-me="" onClick={() => {
              close();
              pick.run();
            }}>Choose {pick.names.length === 1 ? 'it' : 'them'} for me</Button>
          ) : <p className={styles.dim}>You already have {pick.names.length === 1 ? 'it' : 'your picks'}.</p>}
        </section>
      )}
    </div>
  );
}
