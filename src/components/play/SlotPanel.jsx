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
//   Row(props): uma linha tocável, com o que resta à direita (`value`); `whole` ocupa as duas colunas.
//   Group(props): um título e a sua lista.
//   SlotPanel(props): o painel.
//
// DECISÕES E ARMADILHAS
//   - A lista vem de turnList (engine/turnList): a ação básica já chega só com o custo deste gasto, então o ActionPanel que abre em seguida não
//     pergunta de novo como pagar.
//   - Linha indisponível (o Attack sem a ação) aparece apagada e não toca.
//   - O desenho das linhas é o do ActionPanel (o mesmo CSS).
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import { WeaponRow } from './ActionPanel';
import styles from './ActionPanel.module.css';

/** Uma linha tocável. */
function Row({ name, detail, value = null, disabled, whole = false, onPick }) {
  return (
    <li className={whole ? styles.whole : undefined}>
      <button type="button" className={styles.pick} onClick={onPick} disabled={disabled}>
        <span className={styles.pickMain}>
          <span className={styles.pickName}>{name}</span>
          {detail && <span className={styles.pickDetail}>{detail}</span>}
        </span>
        {value && <span className={styles.pickValue} title={`${value} left`}>{value}</span>}
      </button>
    </li>
  );
}

/** Um grupo da lista. */
function Group({ title, pairs = false, children }) {
  return (
    <div className={styles.group}>
      <h3 className={styles.heading}>{title}</h3>
      <ul className={pairs ? `${styles.list} ${styles.pairs}` : styles.list}>{children}</ul>
    </div>
  );
}

/**
 * O painel de um gasto do turno.
 * @param {{ list: object, catalog: object, state: object, slotLabel: string }} props
 */
export default function SlotPanel({ list, catalog, state, slotLabel }) {
  const close = useDialogClose();
  const { attacks, spells, moreSpells, features, basics, readied = null } = list;
  const magic = basics.find((b) => b.name === 'Magic');
  return (
    <div className={styles.panel}>
      {readied && (
        <Group title="Readied">
          <Row name={readied} detail="The trigger happened: do it now" onPick={() => close({ kind: 'readied' })} />
        </Group>
      )}
      {attacks.length > 0 && (
        <Group title="Attacks">
          {attacks.map((a) => (
            <WeaponRow
              key={a.key}
              attack={a.shown}
              detail={a.shown.cleave ? 'after a hit, once per turn' : a.from.name === 'Attack' ? (a.from.item.attacks ? `attack ${a.from.item.attacks.done + 1} of ${a.from.item.attacks.max}` : null) : a.from.name}
              catalog={catalog}
              state={state}
              disabled={!a.from.available}
              onRoll={(roll) => close({ kind: 'attack', item: a.from.item, attack: a.attack, roll })}
            />
          ))}
        </Group>
      )}
      {(spells.length > 0 || moreSpells > 0) && (
        <Group title="Spells" pairs>
          {spells.map((s) => (
            <Row key={s.key} name={s.spell.name} detail={s.spell.level ? `Level ${s.spell.level}` : 'Cantrip'} value={s.left} onPick={() => close({ kind: 'spell', origin: s.origin, spell: s.spell })} />
          ))}
          {moreSpells > 0 && magic && <Row whole name={`All ${moreSpells} spells`} detail="By level, with magic items and scrolls" onPick={() => close({ kind: 'basic', item: magic.item })} />}
        </Group>
      )}
      {features.length > 0 && (
        <Group title="Features">
          {features.map((f) => (
            <Row key={f.key} name={f.name} value={f.left} disabled={!f.available} onPick={() => close({ kind: 'feature', action: f.action, activity: f.activity })} />
          ))}
        </Group>
      )}
      {basics.length > 0 && (
        <Group title="Actions" pairs>
          {basics.map((b) => (
            <Row key={b.key} name={b.name} detail={b.item.costs.map((c) => c.source).filter((x) => x && x !== 'a spell').join(', ') || null} disabled={!b.available} onPick={() => close({ kind: 'basic', item: b.item })} />
          ))}
        </Group>
      )}
      {!attacks.length && !spells.length && !moreSpells && !basics.length && !features.length && !readied && <p className={styles.note}>Nothing you have uses your {slotLabel.toLowerCase()}.</p>}
      <Button variant="link" onClick={() => close({ kind: 'mark' })}>
        Mark the {slotLabel.toLowerCase()} as used
      </Button>
    </div>
  );
}
