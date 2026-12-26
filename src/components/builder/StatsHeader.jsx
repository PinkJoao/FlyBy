// =============================================================================
// StatsHeader: os cartões do topo da ficha em Build
// =============================================================================
// O QUE FAZ
//   Os mesmos cartões do modo jogo (common/StatCard, DDL-0484), nos mesmos lugares: Hit Points, Armor Class, Speed e Alignment, e os seis
//   atributos. Os quatro grandes crescem (DDL-0488): os PV com o contador e os dados de vida, a CA e o deslocamento com a conta inteira, a
//   tendência com as nove. O verso de um atributo tem a base (o contador) e o bônus; o total é o número da frente.
//
// FUNÇÕES
//   StatsHeader(props): os cartões.
//   HpCard(props), AcCard(props), SpeedCard(props), AlignmentCard(props), ScoreCard(props): cada um.
//   cap(s): a primeira letra maiúscula.
//
// DECISÕES E ARMADILHAS
//   - O deslocamento é o do catálogo do jogo (as features e os itens que somam), com o valor adiado: a conta não segura a digitação.
//   - HP: o contador muda o HP BASE (dados de vida mais ajuste manual), que vira o offset `hpBonus`.
//   - `data-flip` marca cada cartão pela IDENTIDADE (tile-hp, ability-str): na troca para o modo jogo (pages/Character, DDL-0118) o que
//     existe nos dois modos desliza para o lugar novo, e o resto aparece.
// -----------------------------------------------------------------------------

import { useDeferredValue, useMemo } from 'react';
import { ABILITIES } from '../../schema/character';
import { formatBonus } from '../../engine/math';
import { derivePlayCatalog } from '../../engine/playCatalog';
import { TUT } from '../../tutorial/anchors';
import ActButton from '../common/ActButton';
import { AbilityCard, CardFoot, CardRows, CardStepper, StatCard, StatGrid, StatTop } from '../common/StatCard';
import AlignmentGrid from './AlignmentGrid';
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

/** Os PV: o contador do valor base, de onde eles vêm, e os dados de vida. */
function HpCard({ maxHp, classBreakdown, hpBonus, rolled, onRoll, onAverage, onChangeHpBonus }) {
  const named = classBreakdown.filter((c) => c.classId && c.hitDie);
  const conBonus = named.reduce((s, c) => s + (c.con ?? 0), 0);
  const base = named.reduce((s, c) => s + (c.base ?? 0), 0) + hpBonus;
  return (
    <StatCard
      flip="tile-hp"
      value={maxHp ?? 0}
      label="Hit Points"
      mark="heal"
      wave={maxHp ?? 0}
      body={named.length ? (
        <>
          <CardStepper value={base} min={0} maxDigits={4} digits={3} onChange={(n) => onChangeHpBonus(n - base)} ariaLabel="Base hit points" />
          <CardFoot>Base, from the hit dice</CardFoot>
          <CardRows
            rows={[
              ['Constitution', formatBonus(conBonus)],
              ...named.map((c) => [cap(c.classId), `${c.level}d${c.hitDie}`]),
              ...(hpBonus ? [['By hand', formatBonus(hpBonus), true]] : []),
            ]}
          />
          <ActButton icon="dice" label="Roll dice" title="Roll the hit dice of every level after the first" onClick={onRoll} />
          {(rolled || !!hpBonus) && <ActButton icon="undo" label="Average" title="Back to the average of the hit dice" onClick={onAverage} />}
        </>
      ) : <CardFoot>Add a class to track hit points.</CardFoot>}
    />
  );
}

/** A CA, e de onde ela vem. */
function AcCard({ ac }) {
  const rows = (ac?.breakdown ?? []).map((b) => [b.label, b.note === 'dex' || b.note === 'item' ? formatBonus(b.value) : b.value]);
  return (
    <StatCard
      flip="tile-ac"
      value={ac ? ac.total : '-'}
      label="Armor Class"
      mark="armorClass"
      wave={ac?.total}
      body={<CardRows rows={rows} empty="Equip armor or a shield to change AC." />}
    />
  );
}

/** O deslocamento, e os outros modos. */
function SpeedCard({ character, db, derived }) {
  const shown = useDeferredValue(useMemo(() => ({ character, derived }), [character, derived]));
  const { speed, speeds } = useMemo(() => derivePlayCatalog(shown.character, db, { derived: shown.derived }).stats, [shown, db]);
  const modes = Object.keys(SPEED_LABEL).filter((m) => speeds?.[m]);
  return (
    <StatCard
      flip="tile-move"
      value={speed ?? '-'}
      small={speed == null ? null : ' ft'}
      label="Speed"
      mark="move"
      wave={speed ?? '-'}
      body={<CardRows rows={modes.map((m) => [SPEED_LABEL[m], `${speeds[m].feet} ft`, false, speeds[m].note])} empty="The species sets your speed." />}
    />
  );
}

/** A tendência. */
function AlignmentCard({ current, onSelect }) {
  return <StatCard flip="tile-align" text value={ALIGNMENT_LABEL[current] || 'Unaligned'} label="Alignment" mark="stepAlignment" body={<AlignmentGrid current={current} onSelect={onSelect} />} />;
}

/** Um atributo: o contador do valor base, e a soma. */
function ScoreCard({ ability, total, base, mod, onChange }) {
  return (
    <AbilityCard
      flip={`ability-${ability}`}
      ability={{ ability, score: total, mod }}
      wave={mod}
      back={(
        <>
          <CardStepper value={base} min={MIN_SCORE} max={MAX_SCORE} maxDigits={2} onChange={onChange} ariaLabel={`Base ${ABILITY_FULL[ability]}`} />
          <CardFoot>{`${formatBonus(total - base)} bonus`}</CardFoot>
        </>
      )}
    />
  );
}
