// =============================================================================
// SlotPanel: o que a ação, a ação bônus ou a reação do turno pode pagar
// =============================================================================
// O QUE FAZ
//   O painel que abre ao tocar num dos botões de combate (CombatControls). Começa pelo que é do personagem: as armas com os
//   dois botões, as magias e as features com o que resta; depois as ações básicas (as magias e elas em duas colunas); e "Mark it used", para o que o jogador fez fora
//   da ficha. Fecha com { kind: 'basic', item }, { kind: 'attack', item, attack, roll }, { kind: 'spell', origin, spell },
//   { kind: 'feature', action, activity }, { kind: 'readied' } (a ação preparada, no topo da reação), { kind: 'mark' } ou null.
//
// FUNÇÕES
//   SlotPanel(props): o painel.
//
// DECISÕES E ARMADILHAS
//   - A lista vem de turnList (engine/turnList): a ação básica já chega só com o custo deste gasto, então o ActionPanel que abre em seguida não
//     pergunta de novo como pagar.
//   - Um gasto já usado ainda abre, com o aviso no alto, e as linhas tocam: liberdade com aviso. Com ele livre, a linha indisponível (o Attack de uma
//     feature sem o que gastar) aparece apagada e não toca.
//   - As linhas e os cartões são os de combat/SpendRows, os mesmos da janela do monstro.
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import { flatText } from '../../selector/blurb';
import spellEntity from '../../selector/entities/spell';
import { featureIcon } from '../../selector/featureIcon';
import { BasicCard, SpendGroup, SpendRow, SpendWindow } from '../combat/SpendRows';
import { WeaponRow } from './ActionPanel';
import styles from './ActionPanel.module.css';

/**
 * O painel de um gasto do turno.
 * @param {{ list: object, catalog: object, state: object, slotLabel: string, used?: boolean }} props
 */
export default function SlotPanel({ list, catalog, state, slotLabel, used = false }) {
  const close = useDialogClose();
  const { attacks, spells, moreSpells, features, basics, readied = null, now = [] } = list;
  const magic = basics.find((b) => b.name === 'Magic');
  return (
    <SpendWindow warn={used ? 'Already used this turn.' : null}>
      {readied && (
        <SpendGroup title="Readied">
          <SpendRow icon="actReady" name={readied} detail="The trigger happened: do it now" onPick={() => close({ kind: 'readied' })} />
        </SpendGroup>
      )}
      {now.length > 0 && (
        <SpendGroup title="For this moment">
          {now.map((r) => <SpendRow key={r.key} icon={r.icon} name={r.name} onPick={() => close({ kind: 'now', now: r })} />)}
        </SpendGroup>
      )}
      {attacks.length > 0 && (
        <SpendGroup title="Attacks">
          {attacks.map((a) => (
            <WeaponRow
              key={a.key}
              attack={a.shown}
              detail={a.shown.cleave ? 'after a hit, once per turn' : a.from.name === 'Attack' ? (a.from.item.attacks ? `attack ${a.from.item.attacks.done + 1} of ${a.from.item.attacks.max}` : null) : a.from.name}
              catalog={catalog}
              state={state}
              disabled={!used && !a.from.available}
              onRoll={(roll) => close({ kind: 'attack', item: a.from.item, attack: a.attack, roll })}
            />
          ))}
        </SpendGroup>
      )}
      {(spells.length > 0 || moreSpells > 0) && (
        <SpendGroup title="Spells">
          {spells.map((s) => (
            <SpendRow key={s.key} icon={spellEntity.icon(s.spell)} name={s.spell.name} detail={s.spell.level ? `Level ${s.spell.level}` : 'Cantrip'} value={s.left} onPick={() => close({ kind: 'spell', origin: s.origin, spell: s.spell })} />
          ))}
          {moreSpells > 0 && magic && <SpendRow icon="stepSpells" name={`All ${moreSpells} spells`} detail="By level, with magic items and scrolls" onPick={() => close({ kind: 'basic', item: magic.item })} />}
        </SpendGroup>
      )}
      {features.length > 0 && (
        <SpendGroup title="Features">
          {features.map((f) => (
            <SpendRow key={f.key} icon={featureIcon(f.name, flatText(f.action?.entries ?? []))} name={f.name} value={f.left} disabled={!used && !f.available} onPick={() => close({ kind: 'feature', action: f.action, activity: f.activity })} />
          ))}
        </SpendGroup>
      )}
      {basics.length > 0 && (
        <SpendGroup title="Actions" cards>
          {basics.map((b) => (
            <BasicCard key={b.key} name={b.name} detail={b.item.costs.map((c) => c.source).filter((x) => x && x !== 'a spell').join(', ') || null} disabled={!used && !b.available} onPick={() => close({ kind: 'basic', item: b.item })} />
          ))}
        </SpendGroup>
      )}
      {!attacks.length && !spells.length && !moreSpells && !basics.length && !features.length && !readied && <p className={styles.note}>Nothing you have uses your {slotLabel.toLowerCase()}.</p>}
      {!used && (
        <Button variant="link" onClick={() => close({ kind: 'mark' })}>
          Mark the {slotLabel.toLowerCase()} as used
        </Button>
      )}
    </SpendWindow>
  );
}
