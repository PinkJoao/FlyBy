// =============================================================================
// PlayTiles: os quatro cartões do topo do play mode
// =============================================================================
// O QUE FAZ
//   Hit Points, Armor Class, Move e Initiative, com os cartões das fichas (common/StatCard). Os PV são o líquido no fundo do cartão e abrem a
//   janela deles; a CA cresce e diz de onde vem; Move cresce e mostra os deslocamentos e, em combate, Move e Dash; a
//   iniciativa rola, e rolar começa o combate.
//
// FUNÇÕES
//   PlayTiles(props): os quatro cartões.
//   HpCard({ hp, onTap }), AcCard({ ac, baseAc, rows }), MoveCard(props): os três que a ficha do monstro usa também.
//
// DECISÕES E ARMADILHAS
//   - A ORDEM é HP, Armor Class, Move, Initiative: HP e CA ficam nos mesmos lugares da ficha em Build.
//   - `data-flip` marca cada cartão pela identidade (tile-hp, tile-ac são os mesmos de Build): na troca de modo eles deslizam até o lugar novo.
//   - Move e Dash só existem em combate (o movimento do turno nasce no Roll initiative). O rótulo é Move, não Walk: pode ser a nado ou em voo.
//   - Um número mudado por condição ou efeito (CA, deslocamento) leva a cor de destaque.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { SPEED_LABEL } from '../builder/labels';
import { acRows } from '../common/acRows';
import LiquidFill from '../common/LiquidFill';
import ActButton from '../common/ActButton';
import { CardRows, MoveTrack, StatCard, StatGrid } from '../common/StatCard';

/** Os PV: o líquido no fundo, e a janela deles. */
export function HpCard({ hp, note = null, onTap }) {
  return (
    <StatCard
      flip="tile-hp"
      value={hp.current}
      small={`/${hp.max}`}
      label="Hit Points"
      note={hp.temp > 0 ? `+${hp.temp} temporary` : note}
      mark="heal"
      fill={hp.max > 0 ? <LiquidFill v={hp} /> : null}
      title="Take damage, heal or spend hit dice"
      onTap={onTap}
    />
  );
}

/** A CA, e de onde ela vem: `rows` são trios [nome, valor, mudado]. */
export function AcCard({ ac, baseAc, rows, empty = null }) {
  return (
    <StatCard
      flip="tile-ac"
      value={ac ?? '-'}
      label="Armor Class"
      mark="armorClass"
      changed={ac !== baseAc}
      wave={ac ?? '-'}
      title="Where the armor class comes from"
      body={<CardRows rows={rows} empty={empty} />}
    />
  );
}

/** O deslocamento; em combate, o que sobra no turno, com Move e Dash no verso. */
export function MoveCard({ combat, speed, baseSpeed, speeds, reach = null, moveLeft, onMove, onDash, empty = null }) {
  const modes = Object.keys(SPEED_LABEL).filter((m) => speeds?.[m]);
  const rows = [
    ...modes.map((m) => [SPEED_LABEL[m], `${speeds[m].feet} ft`, speeds[m].feet !== speeds[m].base]),
    ...(reach && modes.length ? [['Long Jump', `${reach.long} ft`], ['High Jump', `${reach.high} ft`]] : []),
  ];
  return (
    <StatCard
      flip="tile-move"
      value={speed == null ? '-' : combat ? moveLeft : speed}
      small={speed == null ? null : ' ft'}
      label={combat ? 'Left this turn' : 'Move'}
      mark="move"
      changed={speed !== baseSpeed || (combat && moveLeft < 0)}
      foot={combat && speed ? <MoveTrack left={moveLeft} speed={speed} /> : null}
      title="Your speeds, and your movement this turn in combat"
      body={(
        <>
          {combat && (
            <>
              <ActButton icon="move" label="Move" value={`${moveLeft} ft`} title="Move this turn: walk, crawl, climb, swim, jump or stand up" onClick={onMove} />
              <ActButton icon="dash" label="Dash" value={speed ? `+${speed}` : null} title="Dash: one more move this turn (uses the action)" onClick={onDash} />
            </>
          )}
          <CardRows rows={rows} empty={empty} />
        </>
      )}
    />
  );
}

/**
 * Os quatro cartões do topo.
 * @param {{ hp: object, initiative: number, combat: object|null, ac: number|null, baseAc: number|null, acBreakdown: object[], acEffects: object[], speed: number|null, baseSpeed: number|null, speeds: object, reach?: { long: number, high: number }|null, moveLeft: number|null, onInitiative: Function, onHp: Function, onMove: Function, onDash: Function, dataTour?: string }} props
 */
export default function PlayTiles({
  hp, initiative, combat, ac, baseAc, acBreakdown, acEffects, speed, baseSpeed, speeds, reach, moveLeft,
  onInitiative, onHp, onMove, onDash, dataTour,
}) {
  return (
    <StatGrid tour={dataTour}>
      <HpCard hp={hp} onTap={onHp} />
      <AcCard ac={ac} baseAc={baseAc} rows={acRows(acBreakdown, acEffects)} empty="Equip armor or a shield in Build to change AC." />
      <MoveCard combat={!!combat} speed={speed} baseSpeed={baseSpeed} speeds={speeds} reach={reach} moveLeft={moveLeft} onMove={onMove} onDash={onDash} empty="The species sets the speed, in Build." />
      <StatCard
        flip="tile-last"
        value={combat ? combat.initiative : formatBonus(initiative)}
        label={combat ? 'Initiative' : 'Roll initiative'}
        mark="dice"
        title={combat ? 'Roll initiative again (combat goes on)' : 'Roll initiative and start combat'}
        onRoll={onInitiative}
      />
    </StatGrid>
  );
}
