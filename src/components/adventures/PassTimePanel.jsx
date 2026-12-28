// =============================================================================
// PassTimePanel: o tempo que passa na cena, e a queda de quem voava
// =============================================================================
// O QUE FAZ
//   O mestre escolhe quanto tempo passa e vê, antes de confirmar, o que o lugar vai pedir de cada um; num dia inteiro, diz quem ficou sem água
//   ou sem comida. Fecha com o que o engine/trials.passTimeEvent pede.
//
// FUNÇÕES
//   PassTimePanel({ state, groups }): o painel; `groups`: [{ key, name, player, people }], uma escolha por jogador e por grupo de criaturas.
//   FallPanel({ name }): de quantos pés alguém caiu; fecha com os pés, ou 0 se estava no chão.
//   PassTimeResult({ lines }): o que aconteceu, numa lista.
//   Por dentro: testText(test): "Extreme Heat: 8 Constitution saves, DC 5 to 12". Who({ label, note, groups, chosen, onFlip }): uma fila de nomes.
//
// DECISÕES E ARMADILHAS
//   - Os jogadores entram marcados e as criaturas não: quase sempre quem sofre o ermo é o grupo, e o mestre tira quem está abrigado.
//   - Os números da prévia são os de uma pessoa comum; quem resiste passa sozinho, e a linha do resultado diz.
//   - A água gelada é por minuto a partir do valor de Constitution de cada um: a prévia diz a regra, e não uma conta que muda por pessoa.
//   - "Ate nothing" é o caso dos 5 dias sem comer, que não tem salvaguarda.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { clockEndOps, fmtClock, sceneClock, sceneOf } from '../../engine/sceneState';
import { STEPS, fallDice, sceneTests } from '../../engine/trials';
import Button from '../common/Button';
import Chip from '../common/Chip';
import { useDialogClose } from '../common/dialogContext';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import AmountStepper from '../play/AmountStepper';
import panel from '../play/PlayPanels.module.css';

const ANYONE = { con: 10 };
const DAY = 86400;

/** O que um lugar vai pedir. */
function testText({ name, dcs }) {
  if (name === 'Frigid Water') return 'Frigid Water: a DC 10 save for each minute past the Constitution score';
  const last = dcs.at(-1);
  return `${name}: ${dcs.length === 1 ? 'a Constitution save' : `${dcs.length} Constitution saves`}, DC ${dcs[0]}${last === dcs[0] ? '' : ` to ${last}`}`;
}

/** Uma fila de nomes para marcar. */
function Who({ label, note = null, groups, chosen, onFlip }) {
  return (
    <div className={panel.field}>
      <span className={panel.label}>{label}</span>
      <div className={panel.chips} role="group" aria-label={label}>
        {groups.map((g) => <Chip key={g.key} active={chosen.includes(g.key)} onClick={() => onFlip(g.key)}>{g.name}</Chip>)}
      </div>
      {note && <span className={panel.note}>{note}</span>}
    </div>
  );
}

export function PassTimePanel({ state, groups }) {
  const close = useDialogClose();
  const [seconds, setSeconds] = useState(3600);
  const [picked, setPicked] = useState(() => ({ exposed: groups.filter((g) => g.player).map((g) => g.key), dry: [], hungry: [], starved: [] }));
  const flip = (list, drop = null) => (key) => setPicked((cur) => ({
    ...cur,
    [list]: cur[list].includes(key) ? cur[list].filter((k) => k !== key) : [...cur[list], key],
    ...(drop ? { [drop]: cur[drop].filter((k) => k !== key) } : {}),
  }));
  const clock = sceneClock(state);
  const places = Object.values(sceneOf(state).conditions);
  const tests = sceneTests({ places, clock, seconds, who: ANYONE });
  const { text } = STEPS.find((s) => s.value === seconds);
  const lines = [
    ...tests.map(testText),
    ...(places.some((p) => p.name === 'High Altitude') && seconds >= 3600 ? ['High Altitude: each hour on the road counts as 2'] : []),
    ...clockEndOps(state, seconds).lines.map((l) => l.replace(' ended', ' ends')),
  ];
  const day = seconds >= DAY;
  const keysOf = (list) => groups.filter((g) => picked[list].includes(g.key)).flatMap((g) => g.people.map((p) => p.key));
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        close({ seconds, exposed: keysOf('exposed'), dry: keysOf('dry'), hungry: keysOf('hungry'), starved: keysOf('starved') });
      }}
    >
      <SegmentedControl block ariaLabel="How long" value={seconds} onChange={setSeconds} options={STEPS.map((s) => ({ value: s.value, label: s.label }))} />
      {clock > 0 && <p className={panel.note}>{fmtClock(clock)} went by in this scene so far.</p>}
      {lines.length > 0 && <ul className={panel.costs}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
      {!lines.length && !day && <p className={panel.note}>Nothing here asks for a save. Extreme cold, extreme heat and deep or frigid water do: add them with Effect.</p>}
      {tests.length > 0 && groups.length > 0 && <Who label="Who is out in it" note="Each failure is 1 Exhaustion. One save goes to the player's sheet; more than one, the app rolls them all." groups={groups} chosen={picked.exposed} onFlip={flip('exposed')} />}
      {day && groups.length > 0 && (
        <>
          <Who label="Drank less than half the water they need" note="1 Exhaustion that no rest removes until they drink enough." groups={groups} chosen={picked.dry} onFlip={flip('dry')} />
          <Who label="Ate less than half the food they need" note="DC 10 Constitution save or 1 Exhaustion." groups={groups} chosen={picked.hungry} onFlip={flip('hungry', 'starved')} />
          <Who label="5 days or more with no food" note="1 Exhaustion, with no save." groups={groups} chosen={picked.starved} onFlip={flip('starved', 'hungry')} />
        </>
      )}
      <PanelFoot>
        <Button type="submit" variant="primary">{`Let ${text} pass`}</Button>
      </PanelFoot>
    </form>
  );
}

export function FallPanel({ name }) {
  const close = useDialogClose();
  const [feet, setFeet] = useState('10');
  const n = Math.max(0, Math.trunc(Number(feet) || 0));
  const dice = fallDice(n);
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (dice) close(n);
      }}
    >
      <p className={panel.note}>{`If ${name} is in the air, how high up?`}</p>
      <AmountStepper value={feet} onChange={setFeet} jumps={[10, 30]} label="Feet" autoFocus={false} />
      <p className={panel.note}>{dice ? `${dice}d6 Bludgeoning damage, and Prone` : 'A fall under 10 feet does no damage'}</p>
      <PanelFoot>
        <Button onClick={() => close(0)}>On the ground</Button>
        <Button type="submit" variant="danger" disabled={!dice}>It falls</Button>
      </PanelFoot>
    </form>
  );
}

export function PassTimeResult({ lines }) {
  return <ul className={panel.costs}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>;
}
