// =============================================================================
// DieButton: o botão que já rola, com o dado que vai cair
// =============================================================================
// O QUE FAZ
//   O passo de um cartão que rola no toque ("Roll 2d6 + 4"): o dado cai no botão quando o cartão abre, e no toque sai dele girando para o
//   meio da tela, de onde o dado de verdade rola (common/fly).
//
// FUNÇÕES
//   StepButton({ step, ...rest }): o botão de um passo de cartão; `step` é { label, onClick, primary, busy, die, mode, icon, note }. Sem `die`, é o Button comum, com o `icon`; `note`, o que custa, embaixo do nome.
//   Por dentro: throwDie(button): faz voar os dados do botão.
//
// DECISÕES E ARMADILHAS
//   - Com vantagem ou desvantagem, dois d20: o botão mostra o que vai rolar, sem mais palavras.
//   - O número não está no dado do botão: ele ainda não caiu.
// -----------------------------------------------------------------------------

import { buzz } from '../../haptics';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { fly } from '../common/fly';
import DieShape from './DieShape';
import styles from './DieButton.module.css';

/** Os dados saem do botão. */
function throwDie(button) {
  buzz(20);
  button.querySelectorAll('svg[data-die]').forEach((die, i) => fly(die, { scale: 2.4, spin: i ? -420 : 540, delay: i * 40 }));
}

export default function StepButton({ step, ...rest }) {
  const { label, onClick, primary = false, busy = false, die = null, mode = 'normal', icon = null, note = null } = step;
  const click = (e) => {
    if (die) throwDie(e.currentTarget);
    onClick(e);
  };
  return (
    <Button variant={primary ? 'primary' : 'default'} disabled={busy} {...rest} onClick={click}>
      {die && (
        <span className={styles.dice} aria-hidden="true">
          {(mode === 'normal' ? [0] : [0, 1]).map((i) => <DieShape key={i} faces={die} className={styles.die} data-die="" />)}
        </span>
      )}
      {icon && <Icon name={icon} />}
      {note ? <span className={styles.text}>{label}<span className={styles.note}>{note}</span></span> : label}
    </Button>
  );
}
