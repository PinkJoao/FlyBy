// =============================================================================
// MovePanel: como e quantos pés se mover (Move) ou correr (Dash) neste turno
// =============================================================================
// O QUE FAZ
//   O painel dos botões Move e Dash do card de movimento: o jogador escolhe o jeito (andar, engatinhar, escalar, saltar...) e quantos pés,
//   e vê o que custa e o que sobra. Levantar e deitar não pedem distância. No Dash, o turno ganha mais um deslocamento inteiro antes de
//   andar. Fecha com { feet, cost, way }, ou null. Quem o abre é o playDialogs.jsx.
//
// FUNÇÕES
//   MovePanel(props): o conteúdo do diálogo; com `onDone`, dentro de outra janela (o Dash do ActionPanel). `ways` vêm de engine/playMove; `leftOf(speed)`: o que sobra no turno com aquele deslocamento.
//
// DECISÕES E ARMADILHAS
//   - O número anda de 5 em 5 pés, com saltos de 10 e 30 (AmountStepper, o mesmo
//     dos painéis de HP); os botões SOMAM ao número, não gravam: o jogador monta
//     o movimento e confirma uma vez. No salto o número anda de 1 em 1 e já vem no alcance dele.
//   - "Running start" vem ligado quando já se andou 10 pés no turno; parado, o salto vai até a metade.
//   - Andar mais do que sobra, saltar além do alcance ou andar caído é permitido, em aviso
//     (liberdade com aviso).
//   - O Dash pode ser gravado com 0 pés: ganhar o deslocamento e andar depois.
// -----------------------------------------------------------------------------

import PanelFoot from '../common/PanelFoot';
import { useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import { wayCost, wayMax } from '../../engine/playMove';
import AmountStepper from './AmountStepper';
import panel from './PlayPanels.module.css';
import styles from './HpPanels.module.css';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Toggle from '../common/Toggle';

const FEET_JUMPS = [10, 30];

/**
 * O painel de andar ou correr.
 * @param {{ dash: boolean, ways: object[], leftOf: (speed: number) => number, moved?: number, prone?: boolean, cost?: string|null }} props
 */
export default function MovePanel({ dash, ways: all, leftOf, moved = 0, prone = false, cost: spends = 'action', onDone = null }) {
  const shut = useDialogClose();
  const close = onDone ?? shut;
  const ways = dash ? all.filter((w) => !w.pose) : all;
  const [id, setId] = useState(prone ? 'crawl' : 'walk');
  const [feet, setFeet] = useState('');
  const [difficult, setDifficult] = useState(false);
  const [running, setRunning] = useState(moved >= 10);
  const way = ways.find((w) => w.id === id) ?? ways[0];
  const left = leftOf(way.speed);
  const n = way.pose ? 0 : Math.max(0, Math.trunc(Number(feet) || 0));
  const cost = wayCost(way, n, { difficult });
  const after = left + (dash ? way.speed : 0) - cost;
  const reach = wayMax(way, running);

  /** Troca o jeito: o salto já vem no alcance dele. */
  const pick = (w) => {
    setId(w.id);
    if (w.max != null) setFeet(String(wayMax(w, running)));
    else if (way.max != null) setFeet('');
  };
  const run = (on) => {
    setRunning(on);
    setFeet(String(wayMax(way, on)));
  };

  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (n > 0 || dash || way.pose) close({ feet: n, cost, way });
      }}
    >
      <p className={styles.now}>
        {left} ft left this turn{dash ? `, ${left + way.speed} ft with the Dash` : ''}
      </p>
      <div className={panel.chips} role="group" aria-label="How you move">
        {ways.map((w) => <Chip key={w.id} active={w.id === way.id} onClick={() => pick(w)}>{w.label}</Chip>)}
      </div>
      {!way.pose && (
        <>
          <AmountStepper key={way.max != null ? 'jump' : 'move'} value={feet} onChange={setFeet} unit={way.max != null ? 1 : 5} jumps={way.max != null ? [5] : FEET_JUMPS} label="Feet" />
          {way.max != null && !way.always && <Toggle size="sm" checked={running} onChange={run} label="Running start" hint={`At least 10 ft on foot right before: up to ${way.max} ft. Standing, ${wayMax(way, false)} ft`} />}
          {way.terrain && <Toggle size="sm" checked={difficult} onChange={setDifficult} label="Difficult Terrain" hint="Each foot costs 1 more" />}
        </>
      )}
      {way.note && <p className={panel.note}>{way.note}</p>}
      {prone && !way.pose && way.id !== 'crawl' && <p className={panel.warn}>Prone: only crawling is possible until you stand up.</p>}
      {reach != null && n > reach && <p className={panel.warn}>Farther than the {reach} ft of this jump: ask the DM.</p>}
      <p className={after < 0 ? `${styles.preview} ${panel.short}` : styles.preview}>
        {cost !== n && cost > 0 ? `Costs ${cost} ft. ` : ''}{after} ft left after {dash ? 'the Dash' : 'it'}{after < 0 ? ' (more than you have)' : ''}
      </p>
      {dash && spends && <p className={panel.note}>The Dash uses your {spends === 'bonus' ? 'bonus action' : spends}.</p>}
      <PanelFoot>
        <Button type="submit" variant="primary" disabled={n <= 0 && !dash && !way.pose}>{dash ? 'Dash' : way.pose ? way.label : way.max != null ? 'Jump' : 'Move'}</Button>
      </PanelFoot>
    </form>
  );
}
