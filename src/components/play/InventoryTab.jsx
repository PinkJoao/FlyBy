// =============================================================================
// InventoryTab: o inventário do play mode, no desenho da aba da ficha
// =============================================================================
// O QUE FAZ
//   A aba "Inventory" do play mode: a
//   busca, o filtro por grupo (o ListControls da ficha, ao lado dela) e o cinto: as armas, as em punho primeiro, o que se gasta, com
//   a quantidade em cristais, e o resto recolhido. A linha é a ItemRow da ficha, só para USAR: o
//   consumível (poção, pergaminho, comida) tem "Use", o item com cargas mostra o que
//   sobra e o "Use" gasta uma, e a arma tem "Attack +5" e o dano, o mesmo ataque da
//   aba Actions. Tocar na linha abre o detalhe do item.
//
// FUNÇÕES
//   InventoryTab(props): a aba.
//
// DECISÕES E ARMADILHAS
//   - A prévia do item (o "i") traz o mesmo Use ou Attack da linha no rodapé.
//   - O ataque da linha é o da arma pelo `uid`, nunca a variante do Cleave (mesmo uid): o Attack do Greataxe
//     abria o "Greataxe (Cleave)", sem o modificador.
//   - A arma de pacto vinculada (`state.pactWeapon`) aparece com "(pact weapon)" no nome; a
//     conjurada já entra no inventário com esse nome.
//   - Sem loja, sem quantidade, sem equipar, sem guardar em contêiner:
//    isso é da ficha. As moedas também saíram: no
//     jogo quase não servem, e a ficha as edita. A quantidade aparece só lida ("x3"); o
//     gasto é o uso (a poção bebida, a flecha do ataque, a carga da varinha). As
//     cargas tocadas abrem o ajuste à mão (o que o mestre tira ou dá).
//   - Mostra TUDO, solto ou guardado, numa lista só: no jogo o que importa é achar o
//     item, não onde ele está (a ficha mostra os contêineres).
//   - Buscar ou filtrar mostra tudo numa lista corrida: o que está recolhido em "Everything else" é sempre achado.
//   - O que está equipado ou atunado aparece destacado, como na ficha (rowActive).
// -----------------------------------------------------------------------------

import ListControls from '../common/ListControls';
import SearchField from '../common/SearchField';
import { useState } from 'react';
import { GROUP_ORDER } from '../../engine/items';
import { isUsable } from '../../engine/playInventory';
import { remainingOf } from '../../engine/playState';
import { attackRolls } from './attackText';
import itemEntity from '../../selector/entities/item';
import { showDetailPopup } from '../common/detailPopup';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import { foilOf, nameOf, stateOf, thumbOf } from '../builder/inventoryDisplay';
import Held from '../builder/Held';
import { itemWho } from '../../engine/itemReading';
import { ItemRow } from '../builder/InventoryTab';
import styles from '../builder/InventoryTab.module.css';
import { TUT } from '../../tutorial/anchors';

const REST = 'Everything else';
const CRYSTALS = 5;

/**
 * A aba de inventário do jogo.
 * @param {{ catalog: object, state: object, character: object, derived: object, inventory: object[], db: object, onUse: Function, onGive?: Function, onCharge: Function, onAttack: Function, onResource?: Function }} props
 */
export default function InventoryTab({ catalog, state, character, derived, inventory, db, onUse, onGive, onCharge, onAttack, onResource }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [collapsed, setCollapsed] = useState(() => new Set([REST]));
  const items = (inventory ?? []).filter((e) => e && (e.raw || e.isCustom));
  const charges = new Map((catalog.resources ?? []).filter((r) => r.kind === 'charges').map((r) => [r.uid, r]));
  const attacks = new Map((catalog.attacks ?? []).filter((a) => a.kind === 'weapon' && a.uid && !a.cleave).map((a) => [a.uid, a]));
  const presentGroups = GROUP_ORDER.map((g) => ({ key: g, label: items.find((e) => e.group === g)?.groupLabel })).filter((g) => g.label);
  const needle = query.trim().toLowerCase();
  const shown = items
    .filter((e) => group === 'all' || e.group === group)
    .filter((e) => !needle || nameOf(e).toLowerCase().includes(needle))
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || nameOf(a).localeCompare(nameOf(b)));
  const inHand = (e) => !!e.equipped || state?.pactWeapon?.uid === e.uid;
  const arms = shown.filter((e) => attacks.has(e.uid)).sort((a, b) => Number(inHand(b)) - Number(inHand(a)));
  const spends = shown.filter((e) => !attacks.has(e.uid) && (isUsable(e.raw) || charges.has(e.uid)));
  const rest = shown.filter((e) => !arms.includes(e) && !spends.includes(e));
  const belt = [['Weapons', arms], ['To use up', spends], [REST, rest]].filter(([, l]) => l.length);
  const sections = group === 'all' && !needle ? belt : [[null, shown]];
  const toggle = (label) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });

  const whoOf = (entry) => {
    const who = itemWho({ character, derived, raw: entry.raw, uid: entry.uid });
    return who && attacks.has(entry.uid) ? { ...who, attack: attacks.get(entry.uid) } : who;
  };
  const row = (raw) => {
    const pact = state?.pactWeapon?.uid === raw.uid && !/[(]pact weapon[)]$/.test(nameOf(raw));
    const entry = pact ? { ...raw, customName: nameOf(raw) + ' (pact weapon)' } : raw;
    const charge = charges.get(entry.uid);
    const attack = attacks.get(entry.uid);
    const use = isUsable(entry.raw) ? () => onUse(entry) : charge ? () => onCharge(charge) : undefined;
    const rolls = attack ? attackRolls(attack, state, catalog).map((r, i) => ({ ...r, tone: i || use ? undefined : 'primary', run: () => onAttack(attack, r.roll) })) : [];
    const steps = [...(use ? [{ label: 'Use', tone: 'primary', run: use }] : []), ...rolls, ...(onGive ? [{ label: 'Give', run: () => onGive(raw) }] : [])];
    return (
      <ItemRow
        key={entry.uid ?? nameOf(entry)}
        entry={entry}
        thumb={thumbOf(entry, db)}
        readOnly
        onInfo={() => (entry.raw ? showDetailPopup({ entity: itemEntity, raw: entry.raw, db, who: whoOf(entry), status: stateOf(entry), extra: <Held entry={entry} charge={charge ? { left: remainingOf(state, charge.key, charge.max), max: charge.max } : null} />, foil: foilOf(entry.rarity, entry.group), actions: steps.map((x, i) => ({ label: x.label, value: `s${i}`, tone: x.tone })) }).then((v) => steps[Number(String(v ?? '').slice(1) || -1)]?.run()) : onGive?.(raw))}
        onUse={use}
        rolls={rolls}
        usesLeft={charge ? `${remainingOf(state, charge.key, charge.max)}/${charge.max}` : null}
        crystals={charge ? (charge.max <= CRYSTALS ? { of: 'charges', left: remainingOf(state, charge.key, charge.max), max: charge.max } : null) : (entry.quantity ?? 1) <= CRYSTALS && isUsable(entry.raw) ? { of: 'quantity' } : null}
        onUsesLeft={charge && onResource ? () => onResource(charge) : undefined}
      />
    );
  };

  return (
    <div className={styles.tab}>
      <div className={styles.controls}>
        <SearchField placeholder="Search inventory…" value={query} onChange={setQuery} />
        <ListControls
          dataTour={TUT.PLAY_INV_GROUPS}
          filterOptions={[{ value: 'all', label: 'All Items' }, ...presentGroups.map((g) => ({ value: g.key, label: g.label }))]}
          filter={group}
          onFilter={setGroup}
        />
      </div>

      {items.length === 0 && <p className={styles.empty}>No items.</p>}
      {items.length > 0 && shown.length === 0 && <p className={styles.empty}>No items match your search.</p>}

      {shown.length > 0 && sections.map(([label, list]) => {
        const isCollapsed = label != null && collapsed.has(label);
        return (
          <section key={label ?? 'flat'} className={styles.panel}>
            {label && (
              <button type="button" className={styles.panelHead} onClick={() => toggle(label)} aria-expanded={!isCollapsed}>
                <span className={styles.panelTitle}>{label}</span>
                <span className={styles.panelCount}>{list.length}</span>
                <span className={isCollapsed ? `${styles.panelChevron} ${styles.panelChevronClosed}` : styles.panelChevron} aria-hidden="true">
                  <Icon name="chevron" />
                </span>
              </button>
            )}
            <Collapse open={!isCollapsed}>
              <ul className={styles.list}>{list.map(row)}</ul>
            </Collapse>
          </section>
        );
      })}
    </div>
  );
}
