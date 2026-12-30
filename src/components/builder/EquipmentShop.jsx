// =============================================================================
// EquipmentShop: a loja de itens: a lista, a quantidade, a bolsa e o carrinho
// =============================================================================
// O QUE FAZ
//   Abre o SelectorPanel com a entity da loja (selector/shopEntity.js) e preenche os encaixes dele:
//     renderRowEnd: o "+" da linha, que vira a quantidade (0 a tira do carrinho). Numa linha de variantes juntas ele abre o detalhe.
//     renderExtra: qual das variantes ("+1 Weapon": a espada, a adaga...), quando a linha junta várias.
//     change: o que muda ao usar o item (CA, ataque, dano, carga).
//     renderFooter: no detalhe, o contador, o total e "Buy", que compra direto e fecha.
//     renderBottomBar: a bolsa e o que sobra, sempre à vista, e o carrinho (ajustar, remover, ver, esvaziar, comprar tudo).
//
// FUNÇÕES
//   idOf(raw), gpText(copper): id e "15 gp".
//   KindPicker({ raw, picked, onPick, derived }): as variantes de uma linha juntada.
//   Purse({ balance, cost, units, open, onToggle }): a barra do pé.
//   EquipmentShop(props): a loja.
//
// DECISÕES E ARMADILHAS
//   - Comprar aplica inventário e moeda num ÚNICO save (`onPurchase`): dois
//     setters sobre o mesmo `character` da closure se pisariam. O Builder faz o
//     MERGE de stacks. Falta de dinheiro pede confirmação.
//   - O preço é o listado OU o derivado (item mágico).
//   - Aberta de DENTRO de um contêiner (`containerUid`), o comprado nasce guardado
//     nele; vai na própria entrada para o merge comparar o destino (senão a corda
//     comprada com a mochila aberta empilharia na corda solta).
//   - A entity é a mesma enquanto a loja está aberta: refazê-la a cada ajuste do carrinho voltaria a lista ao começo.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import SelectorPanel from '../../selector/SelectorPanel';
import Stepper from '../common/Stepper';
import { AddButton } from '../../selector/SelectorRow';
import { variantsOf } from '../../selector/entities/joinedItem';
import { makeShopEntity } from '../../selector/shopEntity';
import { isTrained, itemChanges } from '../../engine/whatIf';
import Chip from '../common/Chip';
import { derivedOf } from './derivedOf';
import { createInventoryItem } from '../../schema/character';
import { toCopper, toGp, fromCopper } from '../../engine/currency';
import { itemValue } from '../../engine/magicItemPrice';
import { confirm } from '../common/dialog';
import styles from './EquipmentShop.module.css';
import { useBackLayer } from '../../hooks/useBack';
import Icon from '../common/Icon';
import Button from '../common/Button';
import { FootStepper, FootValue } from '../common/PreviewFoot';

const idOf = (raw) => `${raw.name}|${raw.source}`;

/** Um valor em cobre como texto em gp. */
function gpText(copper) {
  return `${(copper / 100).toLocaleString('en-US')} gp`;
}

/** Qual das variantes: as que se sabe usar primeiro. */
function KindPicker({ raw, picked, onPick, derived }) {
  const all = variantsOf(raw);
  const known = all.filter((v) => isTrained(derived, v));
  const rest = all.filter((v) => !known.includes(v));
  const chips = (list) => (
    <div className={styles.kinds}>
      {list.map((v) => <Chip key={v.name} active={picked?.name === v.name} onClick={() => onPick(v)}>{v._baseName ?? v.name}</Chip>)}
    </div>
  );
  return (
    <section className={styles.kindBox}>
      <h3>Which one?</h3>
      {chips(known.length ? known : rest)}
      {known.length > 0 && rest.length > 0 && <><h4>Not trained</h4>{chips(rest)}</>}
    </section>
  );
}

/** A bolsa e o carrinho, no pé. */
function Purse({ balance, cost, units, open, onToggle }) {
  const left = balance - cost;
  return (
    <div data-purse="" className={styles.purse}>
      <span className={styles.purseIcon} aria-hidden="true"><Icon name="itemTreasure" /></span>
      <span className={styles.purseText}>
        <b>{gpText(balance)}</b>
        <small className={left < 0 ? styles.short : undefined}>
          {units ? (left < 0 ? `${gpText(-left)} short` : `${gpText(left)} left after this`) : 'in your purse'}
        </small>
      </span>
      {units > 0 && (
        <Button variant="primary" aria-expanded={open} aria-label={`Cart: ${units} for ${gpText(cost)}`} onClick={onToggle}>
          <Icon name="cart" /> {units} for {gpText(cost)}
          <span className={open ? `${styles.cartChevron} ${styles.cartChevronUp}` : styles.cartChevron} aria-hidden="true"><Icon name="chevronUp" /></span>
        </Button>
      )}
    </div>
  );
}

/**
 * A loja (o comprado nasce no contêiner, se houver).
 * @param {object} props
 * @param {string} [props.containerUid]
 * @param {string} [props.label]
 */
export default function EquipmentShop({ character, db, onPurchase, containerUid = null, label = 'Shop' }) {
  const valueOf = (raw) => itemValue(raw, db);
  const costCopper = (raw, qty) => (valueOf(raw) ?? 0) * qty;
  const [open, setOpen] = useState(false);
  const [kinds, setKinds] = useState({});
  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  useBackLayer(cartOpen, () => setCartOpen(false));

  const derived = derivedOf(character, db);
  // ATENÇÃO: refeita só ao abrir ou ao mudar a ficha; ela é a identidade da lista.
  const entity = useMemo(() => (open ? makeShopEntity(db, { character, derived }) : null), [open, db, character, derived]);
  const pickOf = (raw) => (variantsOf(raw) ? kinds[idOf(raw)] ?? null : raw);

  const cartQty = (raw) => cart[idOf(raw)]?.qty ?? 0;
  const setCartQty = (raw, n) => {
    const qty = Math.max(0, Math.floor(n) || 0);
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[idOf(raw)];
      else next[idOf(raw)] = { raw, qty };
      return next;
    });
  };

  const cartEntries = () => Object.values(cart);
  const cartUnits = cartEntries().reduce((n, e) => n + e.qty, 0);
  const cartTotalCopper = cartEntries().reduce((n, e) => n + costCopper(e.raw, e.qty), 0);

  const emptyCart = () => {
    setCart({});
    setCartOpen(false);
  };

  const balance = toCopper(character.currency);
  const purchase = async (entries, verb) => {
    const cost = entries.reduce((n, e) => n + costCopper(e.raw, e.qty), 0);
    const unpriced = entries.filter((e) => valueOf(e.raw) == null);
    if (unpriced.length) {
      const ok = await confirm({
        title: 'No listed price',
        message: `${unpriced.map((e) => e.raw.name).join(', ')} ${unpriced.length > 1 ? 'have' : 'has'} no listed price. Add anyway?`,
        confirmLabel: 'Add anyway',
      });
      if (!ok) return false;
    }
    if (cost > balance) {
      const ok = await confirm({
        title: 'Not enough gold',
        message: `${verb} costs ${gpText(cost)}. Your character only has ${toGp(character.currency).toLocaleString('en-US')} gp. ${verb} anyway?`,
        confirmLabel: 'Buy anyway',
      });
      if (!ok) return false;
    }
    const items = entries.map((e) => ({
      ...createInventoryItem(e.raw.name, e.raw.source),
      quantity: e.qty,
      container: containerUid,
    }));
    onPurchase(items, fromCopper(Math.max(0, balance - cost)));
    return true;
  };

  const buyNow = async (raw) => {
    const qty = Math.max(1, cartQty(raw));
    if (await purchase([{ raw, qty }], `${qty}× ${raw.name}`)) {
      setCartQty(raw, 0);
      setOpen(false);
      setCartOpen(false);
    }
  };

  const checkout = async () => {
    const entries = cartEntries();
    if (!entries.length) return;
    if (await purchase(entries, 'Your cart')) {
      setCart({});
      setCartOpen(false);
      setOpen(false);
    }
  };

  const renderFooter = (raw) => {
    const item = pickOf(raw);
    if (!item) return <Button disabled>Choose which one first</Button>;
    const qty = cartQty(item);
    const buyQty = Math.max(1, qty);
    return (
      <>
        <FootStepper
          value={qty}
          min={0}
          maxDigits={4}
          onChange={(n) => setCartQty(item, n)}
          ariaLabel={`Quantity of ${item.name}`}
        />
        <FootValue label="Total" value={valueOf(item) != null ? gpText(costCopper(item, buyQty)) : '-'} />
        <Button variant="primary" onClick={() => buyNow(item)}>
          Buy
        </Button>
      </>
    );
  };

  const renderRowEnd = (raw, { open: look }) => {
    if (variantsOf(raw)) {
      const units = variantsOf(raw).reduce((n, v) => n + cartQty(v), 0);
      return (
        <>
          {units > 0 && <span className={styles.inCart}>{units}</span>}
          <AddButton label={`a kind of ${raw.name}`} onClick={() => look(raw)} />
        </>
      );
    }
    const qty = cartQty(raw);
    return qty > 0
      ? <Stepper value={qty} min={0} maxDigits={4} onChange={(n) => setCartQty(raw, n)} ariaLabel={`Quantity of ${raw.name}`} />
      : <AddButton label={raw.name} onClick={() => setCartQty(raw, 1)} />;
  };

  const renderExtra = (raw) => variantsOf(raw) && (
    <KindPicker raw={raw} derived={derived} picked={kinds[idOf(raw)]} onPick={(v) => setKinds((prev) => ({ ...prev, [idOf(raw)]: v }))} />
  );
  const change = (raw) => (pickOf(raw) ? itemChanges(character, db, pickOf(raw), derived).filter((l) => variantsOf(raw) || !/^Your /.test(l.label)) : []);

  const renderBottomBar = ({ setPreview }) => {
    return (
      <div className={styles.cartWrap}>
        {cartOpen && cartUnits > 0 && (
          <>
            <div className={styles.cartBackdrop} onClick={() => setCartOpen(false)} />
            <div className={styles.cartSheet} role="dialog" aria-label="Shopping cart">
              <div className={styles.cartSheetHead}>
                <span className={styles.cartSheetTitle}>Cart</span>
                <Button variant="danger" size="sm" onClick={emptyCart}>Empty cart</Button>
              </div>
              <ul className={`${styles.cartList} fade-scroll`}>
                {cartEntries().map(({ raw, qty }) => (
                  <li key={idOf(raw)} className={styles.cartRow}>
                    <button
                      type="button"
                      className={styles.cartRowInfo}
                      onClick={() => { setPreview(raw); setCartOpen(false); }}
                      title={`Preview ${raw.name}`}
                    >
                      <span className={styles.cartRowName}>{raw.name}</span>
                      <span className={styles.cartRowPrice}>
                        {valueOf(raw) != null ? `${gpText(valueOf(raw))} each` : 'no price'}
                      </span>
                    </button>
                    <Stepper value={qty} min={0} maxDigits={4} onChange={(n) => setCartQty(raw, n)} ariaLabel={`Quantity of ${raw.name}`} />
                    <span className={styles.cartRowLine}>
                      {valueOf(raw) != null ? gpText(costCopper(raw, qty)) : '-'}
                    </span>
                  </li>
                ))}
              </ul>
              <div className={styles.cartSheetFoot}>
                <FootValue label="Total" value={gpText(cartTotalCopper)} />
                <Button variant="primary" onClick={checkout}>
                  Buy {cartUnits} item{cartUnits > 1 ? 's' : ''}
                </Button>
              </div>
            </div>
          </>
        )}
        <Purse balance={balance} cost={cartTotalCopper} units={cartUnits} open={cartOpen} onToggle={() => setCartOpen((o) => !o)} />
      </div>
    );
  };

  return (
    <>
      <Button variant="primary" onPage className={styles.shopBtn} onClick={() => setOpen(true)}>
        <Icon name="cart" /> {label}
      </Button>
      {entity && (
        <SelectorPanel
          entity={entity}
          heading="Shop"
          db={db}
          currentId={null}
          onClose={() => setOpen(false)}
          renderFooter={renderFooter}
          renderRowEnd={renderRowEnd}
          renderExtra={renderExtra}
          change={change}
          renderBottomBar={renderBottomBar}
        />
      )}
    </>
  );
}
