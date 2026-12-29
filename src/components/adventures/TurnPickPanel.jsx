// =============================================================================
// TurnPickPanel: o que um gasto do turno do monstro pode fazer
// =============================================================================
// O QUE FAZ
//   A janela que um botão de ação da ficha do monstro abre (engine/creatureTurn): as ações do bloco, com o ataque e o dano na linha, as magias e as
//   ações básicas em cartões. Fecha com a linha (`roll: 'damage'` quando se tocou só no dano), 'mark' ("Mark ... as used") ou null.
//
// FUNÇÕES
//   TurnPickPanel({ rows, slotLabel, used, markable }): a janela. PickRow({ row, onPick }): uma linha do bloco. rowIcon(row): o desenho dela.
//
// DECISÕES E ARMADILHAS
//   - Um gasto já usado só avisa: o mestre decide.
//   - As peças são as da janela do jogador (combat/SpendRows).
//   - O dano sozinho é para quem rolou o ataque de outro jeito: não gasta nada.
// -----------------------------------------------------------------------------

import { damageText } from '../../engine/strikes';
import { flatText } from '../../selector/blurb';
import spellEntity from '../../selector/entities/spell';
import { featureIcon } from '../../selector/featureIcon';
import { BasicCard, SpendGroup, SpendRow, SpendWindow } from '../combat/SpendRows';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';

const GROUPS = [
  ['Stat block', (r) => r.kind === 'multi' || r.kind === 'block'],
  ['Spells', (r) => r.kind === 'spell'],
];

/** O desenho de uma linha. */
function rowIcon(row) {
  if (row.kind === 'spell') return spellEntity.icon(row.row.raw ?? {});
  if (row.kind === 'multi') return 'featAttack';
  return row.action?.attack ? 'actAttack' : featureIcon(row.name, flatText(row.action?.text ?? []));
}

/** Uma linha do bloco. */
function PickRow({ row, onPick }) {
  const action = row.follow == null ? row.action : null;
  const damage = action?.attack?.bonus != null ? damageText(action.damage) : null;
  if (!damage) return <SpendRow icon={rowIcon(row)} name={row.name} detail={row.detail} disabled={row.out} onPick={() => onPick(row)} />;
  const bonus = `${action.attack.bonus >= 0 ? '+' : ''}${action.attack.bonus}`;
  return (
    <SpendRow
      icon={rowIcon(row)}
      name={row.name}
      detail={row.note}
      disabled={row.out}
      acts={[
        { key: 'attack', label: `Attack ${bonus}`, say: `${row.name}: attack ${bonus}`, title: `Attack ${bonus}`, primary: true, onClick: () => onPick(row) },
        { key: 'damage', label: damage, say: `${row.name}: damage ${damage}`, title: `Roll only the damage, ${damage}`, onClick: () => onPick({ ...row, roll: 'damage' }) },
      ]}
    />
  );
}

/**
 * A janela de um gasto do turno de um monstro.
 * @param {{ rows: object[], slotLabel: string, used: boolean, markable?: boolean }} props
 */
export default function TurnPickPanel({ rows, slotLabel, used, markable = true }) {
  const close = useDialogClose();
  const basics = rows.filter((r) => r.kind === 'basic');
  return (
    <SpendWindow warn={used ? 'Already used this round.' : null}>
      {GROUPS.map(([title, of]) => [title, rows.filter(of)]).filter(([, list]) => list.length).map(([title, list]) => (
        <SpendGroup key={title} title={title}>
          {list.map((row) => <PickRow key={row.key} row={row} onPick={close} />)}
        </SpendGroup>
      ))}
      {basics.length > 0 && (
        <SpendGroup title="Actions" cards>
          {basics.map((row) => <BasicCard key={row.key} name={row.name} onPick={() => close(row)} />)}
        </SpendGroup>
      )}
      {markable && !used && <Button variant="link" onClick={() => close('mark')}>{`Mark the ${slotLabel.toLowerCase()} as used`}</Button>}
    </SpendWindow>
  );
}
