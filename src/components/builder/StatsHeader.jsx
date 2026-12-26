// =============================================================================
// StatsHeader: os cartões do topo da ficha em Build
// =============================================================================
// O QUE FAZ
//   Os mesmos cartões do modo jogo (common/StatCard, DDL-0484), nos mesmos lugares: Hit Points, Armor Class, Speed e Alignment, e os seis
//   atributos. O verso dos PV e o dos atributos têm o contador em pílula; o da CA e o do deslocamento dizem de onde vem o número; a
//   tendência abre a janela dela.
//
// FUNÇÕES
//   StatsHeader(props): os cartões.
//   HpCard(props), AcCard(props), SpeedCard(props), AlignmentCard(props), ScoreCard(props): cada um.
//   cap(s): a primeira letra maiúscula.
//
// DECISÕES E ARMADILHAS
//   - O deslocamento é o do catálogo do jogo (as features e os itens que somam), com o valor adiado: a conta não segura a digitação.
//   - HP: o contador muda o HP BASE (dados de vida mais ajuste manual), que vira o offset `hpBonus`. O botão ao lado abre a janela com
//     os dados de cada classe, a Constituição, Roll e a volta à média.
//   - `data-flip` marca cada cartão pela IDENTIDADE (tile-hp, ability-str): na troca para o modo jogo (pages/Character, DDL-0118) o que
//     existe nos dois modos desliza para o lugar novo, e o resto aparece.
// -----------------------------------------------------------------------------

import { useDeferredValue, useMemo } from 'react';
import { ABILITIES } from '../../schema/character';
import { formatBonus } from '../../engine/math';
import { derivePlayCatalog } from '../../engine/playCatalog';
import { TUT } from '../../tutorial/anchors';
import { AbilityCard, CardButton, CardFoot, CardRows, CardStepper, ROOM, StatCard, StatGrid, StatTop } from '../common/StatCard';
import { askNumber, openPanel } from '../common/numberDialog';
import AlignmentPanel from './AlignmentPanel';
import { ABILITY_FULL, ALIGNMENT_LABEL, SPEED_LABEL } from './labels';

const MIN_SCORE = 1;
const MAX_SCORE = 30;

/** Os cartões do topo. */
export default function StatsHeader({ derived, character, db, onChangeBaseScore, onChangeAlignment, onRollHp, onAverageHp, onChangeHpBonus, hpRolled }) {
  return (
    <StatTop>
      <StatGrid tour={TUT.SHEET_TILES}>
        <HpCard
          maxHp={derived.maxHp}
          classBreakdown={derived.classBreakdown}
          hpBonus={character.hpBonus ?? 0}
          rolled={hpRolled}
          onRoll={onRollHp}
          onAverage={onAverageHp}
          onChangeHpBonus={onChangeHpBonus}
        />
        <AcCard ac={derived.armorClass} />
        <SpeedCard character={character} db={db} derived={derived} />
        <AlignmentCard current={character.identity.alignment} onSelect={onChangeAlignment} />
      </StatGrid>
      <StatGrid kind="abilities" tour={TUT.SHEET_ABILITIES}>
        {ABILITIES.map((a) => (
          <ScoreCard key={a} ability={a} total={derived.scores[a]} base={character.scores[a]} mod={derived.modifiers[a]} onChange={(n) => onChangeBaseScore(a, n)} />
        ))}
      </StatGrid>
    </StatTop>
  );
}

/** A primeira letra maiúscula. */
function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Os PV: o contador do valor base, e a janela com os dados de vida. */
function HpCard({ maxHp, classBreakdown, hpBonus, rolled, onRoll, onAverage, onChangeHpBonus }) {
  const named = classBreakdown.filter((c) => c.classId && c.hitDie);
  const conBonus = named.reduce((s, c) => s + (c.con ?? 0), 0);
  const base = named.reduce((s, c) => s + (c.base ?? 0), 0) + hpBonus;
  const openDice = async () => {
    const r = await askNumber(`Hit Points ${maxHp ?? 0}`, {
      rows: [
        ...named.map((c) => [cap(c.classId), c.base ?? 0, `${c.level}d${c.hitDie}`]),
        ...(hpBonus ? [['Changed by hand', formatBonus(hpBonus)]] : []),
        ['Constitution', formatBonus(conBonus)],
      ],
      acts: [
        { value: 'roll', icon: 'dice', label: 'Roll the hit dice', title: 'Roll the hit dice of every level after the first' },
        { value: 'average', icon: 'undo', label: 'Back to the average', disabled: !rolled && !hpBonus },
      ],
    });
    if (r === 'roll') onRoll();
    if (r === 'average') onAverage();
  };
  return (
    <StatCard
      flip="tile-hp"
      value={maxHp ?? 0}
      label="Hit Points"
      mark="heal"
      wave={maxHp ?? 0}
      back={named.length ? (
        <>
          <CardStepper value={base} min={0} maxDigits={3} onChange={(n) => onChangeHpBonus(n - base)} ariaLabel="Base hit points">
            <CardButton icon="hitDice" title="Hit dice: where the hit points come from, and roll them" onClick={openDice} />
          </CardStepper>
          <CardFoot>{`Con ${formatBonus(conBonus)}`}</CardFoot>
        </>
      ) : <CardFoot>Add a class to track hit points.</CardFoot>}
    />
  );
}

/** A CA, e de onde ela vem. */
function AcCard({ ac }) {
  const rows = (ac?.breakdown ?? []).map((b) => [b.label, b.note === 'dex' || b.note === 'item' ? formatBonus(b.value) : b.value]);
  const fits = rows.length <= ROOM;
  return (
    <StatCard
      flip="tile-ac"
      value={ac ? ac.total : '-'}
      label="Armor Class"
      mark="armorClass"
      wave={ac?.total}
      back={fits ? <CardRows rows={rows} empty="Equip armor or a shield to change AC." /> : null}
      onTap={() => askNumber(`Armor Class ${ac.total}`, { rows })}
    />
  );
}

/** O deslocamento, e os outros modos. */
function SpeedCard({ character, db, derived }) {
  const shown = useDeferredValue(useMemo(() => ({ character, derived }), [character, derived]));
  const { speed, speeds } = useMemo(() => derivePlayCatalog(shown.character, db, { derived: shown.derived }).stats, [shown, db]);
  const modes = Object.keys(SPEED_LABEL).filter((m) => speeds?.[m]);
  const fits = modes.length <= ROOM && !modes.some((m) => speeds[m].note);
  return (
    <StatCard
      flip="tile-move"
      value={speed ?? '-'}
      small={speed == null ? null : ' ft'}
      label="Speed"
      mark="move"
      wave={speed ?? '-'}
      back={fits ? <CardRows rows={modes.map((m) => [SPEED_LABEL[m], `${speeds[m].feet} ft`])} empty="The species sets your speed." /> : null}
      onTap={() => askNumber('Speed', { rows: modes.map((m) => [SPEED_LABEL[m], `${speeds[m].feet} ft`, speeds[m].note]) })}
    />
  );
}

/** A tendência. */
function AlignmentCard({ current, onSelect }) {
  const choose = async () => {
    const r = await openPanel('Alignment', <AlignmentPanel current={current} />);
    if (r != null) onSelect(r);
  };
  return <StatCard flip="tile-align" text value={ALIGNMENT_LABEL[current] || 'Unaligned'} label="Alignment" mark="stepAlignment" onTap={choose} />;
}

/** Um atributo: o contador do valor base. */
function ScoreCard({ ability, total, base, mod, onChange }) {
  return (
    <AbilityCard
      flip={`ability-${ability}`}
      ability={{ ability, score: total, mod }}
      wave={mod}
      back={(
        <>
          <CardStepper value={base} min={MIN_SCORE} max={MAX_SCORE} maxDigits={2} onChange={onChange} ariaLabel={`Base ${ABILITY_FULL[ability]}`} />
          <CardFoot>{total === base ? `modifier ${formatBonus(mod)}` : `total ${total} (${formatBonus(mod)})`}</CardFoot>
        </>
      )}
    />
  );
}
