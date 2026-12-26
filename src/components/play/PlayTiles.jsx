// =============================================================================
// PlayTiles: os quatro cartões do topo do play mode
// =============================================================================
// O QUE FAZ
//   Hit Points, Armor Class, Move e Initiative, com os cartões das fichas (common/StatCard). Os PV são o líquido no fundo do cartão e abrem a
//   janela deles (DDL-0460); a CA vira e diz de onde vem; Move vira e mostra os deslocamentos ou, em combate, Move e Dash; a iniciativa
//   rola, e rolar começa o combate.
//
// FUNÇÕES
//   PlayTiles(props): os quatro cartões.
//   HpCard({ hp, onTap }), AcCard({ ac, baseAc, rows }), MoveCard(props): os três que a ficha do monstro usa também.
//
// DECISÕES E ARMADILHAS
//   - A ORDEM é HP, Armor Class, Move, Initiative (DDL-0144): HP e CA ficam nos mesmos lugares da ficha em Build.
//   - `data-flip` marca cada cartão pela identidade (tile-hp, tile-ac são os mesmos de Build): na troca de modo eles deslizam até o lugar novo.
//   - Move e Dash só existem em combate (o movimento do turno nasce no Roll initiative). O rótulo é Move, não Walk: pode ser a nado ou em voo.
//   - Um número mudado por condição ou efeito (CA, deslocamento) leva a cor de destaque.
//   - A CA com mais partes do que o verso mostra (`ROOM`) abre a janela: nenhum cartão muda de altura por causa dela.
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';
import { SPEED_LABEL } from '../builder/labels';
import LiquidFill from '../common/LiquidFill';
import { CardButton, CardButtons, CardFoot, CardRows, MoveTrack, ROOM, StatCard, StatGrid } from '../common/StatCard';
import { askNumber } from '../common/numberDialog';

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
      back={rows.length <= ROOM ? <CardRows rows={rows} empty={empty} /> : null}
      onTap={() => askNumber(`Armor Class ${ac ?? '-'}`, { rows })}
    />
  );
}

/** O deslocamento; em combate, o que sobra no turno, com Move e Dash no verso. */
export function MoveCard({ combat, speed, baseSpeed, speeds, moveLeft, onMove, onDash, empty = null }) {
  const modes = Object.keys(SPEED_LABEL).filter((m) => speeds?.[m]);
  const rows = modes.map((m) => [SPEED_LABEL[m], `${speeds[m].feet} ft`, speeds[m].feet !== speeds[m].base]);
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
      back={combat ? (
        <>
          <CardButtons>
            <CardButton label="Move" value={`${moveLeft} ft`} title="Move this turn (any speed)" onClick={onMove} />
            <CardButton label="Dash" value={speed ? `+${speed}` : null} title="Dash: one more move this turn (uses the action)" onClick={onDash} />
          </CardButtons>
          {modes.length > 1 && <CardFoot>{modes.map((m) => `${SPEED_LABEL[m]} ${speeds[m].feet}`).join(', ')}</CardFoot>}
        </>
      ) : rows.length <= ROOM ? <CardRows rows={rows} empty={empty} /> : null}
      onTap={() => askNumber('Speed', { rows })}
    />
  );
}

/**
 * Os quatro cartões do topo.
 * @param {{ hp: object, initiative: number, combat: object|null, ac: number|null, baseAc: number|null, acBreakdown: object[], acEffects: object[], speed: number|null, baseSpeed: number|null, speeds: object, moveLeft: number|null, onInitiative: Function, onHp: Function, onMove: Function, onDash: Function, dataTour?: string }} props
 */
export default function PlayTiles({
  hp, initiative, combat, ac, baseAc, acBreakdown, acEffects, speed, baseSpeed, speeds, moveLeft,
  onInitiative, onHp, onMove, onDash, dataTour,
}) {
  const acRows = [
    ...acBreakdown.map((b) => [b.label, b.note === 'dex' || b.note === 'item' ? formatBonus(b.value) : b.value]),
    ...acEffects.map((e) => [e.label, formatBonus(e.value), true]),
  ];
  return (
    <StatGrid tour={dataTour}>
      <HpCard hp={hp} onTap={onHp} />
      <AcCard ac={ac} baseAc={baseAc} rows={acRows} empty="Equip armor or a shield in Build to change AC." />
      <MoveCard combat={!!combat} speed={speed} baseSpeed={baseSpeed} speeds={speeds} moveLeft={moveLeft} onMove={onMove} onDash={onDash} empty="The species sets the speed, in Build." />
      <StatCard
        flip="tile-init"
        value={combat ? combat.initiative : formatBonus(initiative)}
        label={combat ? 'Initiative' : 'Roll initiative'}
        mark="dice"
        title={combat ? 'Roll initiative again (combat goes on)' : 'Roll initiative and start combat'}
        onRoll={onInitiative}
      />
    </StatGrid>
  );
}
