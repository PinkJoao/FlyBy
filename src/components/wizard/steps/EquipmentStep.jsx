// =============================================================================
// EquipmentStep: o equipamento inicial
// =============================================================================
// O QUE FAZ
//   Um cartão por opção da classe, com o nome pelo que ela faz e a CA que ela dá. Escolher grava o inventário e a carteira e
//   marca `meta.startingKit`. O que a opção deixa a escolher (o instrumento do Bardo) vem na página seguinte.
//
// FUNÇÕES
//   itemLabel(it): "8 Javelins". typeOf(it, db), armorOf(opt, db): o tipo do item e o da armadura da opção; kitName(opt, db): "Heavy and strong".
//   samePicks(db, option, character): os picks "same as above" já preenchidos.
//   withKit(character, opt, db, picks): o personagem com a opção. openBag(...): a janela com tudo o que vem na bolsa.
//   Kits(props): os cartões. EquipmentStep(props): a parada.
//
// DECISÕES E ARMADILHAS
//   - Os picks vivem em `meta.startingKitPicks`, e trocar de kit os descarta.
//   - Com um background pronto, cada opção de itens leva também o kit dele, e a de ouro os 50 GP. A opção A vem marcada.
//   - Um item "same as above" já escolhido na origem não ganha página: a pergunta já foi respondida.
//   - A CA do cartão é a do motor, com a bolsa já no corpo: nenhuma conta mora aqui.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { resolveClassObj } from '../../../engine/resolve';
import { backgroundOf } from '../../../engine/backgrounds';
import { collectChoicePicks } from '../../../engine/choices';
import { resolveItemObj } from '../../../engine/items';
import { isGoldOnlyOption, kitChooseAllows, kitChooseLabel, optionGoldGp, parseStartingEquipment, startingKitCurrency, startingKitInventory } from '../../../engine/startingEquipment';
import itemEntity from '../../../selector/entities/item';
import { derivedOf } from '../../builder/derivedOf';
import OptionCards from '../../builder/OptionCards';
import { classIdOf } from '../../builder/originSetup';
import PickCards from '../../builder/PickCards';
import Button from '../../common/Button';
import { menu } from '../../common/dialog';
import { showDetailPopup } from '../../common/detailPopup';
import { useGuidePage } from '../guidePages';
import { useOffer } from '../leanPicks';
import Question from '../Question';
import styles from './steps.module.css';

const NAMES = { HA: 'Heavy and strong', MA: 'Sturdy and steady', LA: 'Light and quick' };
const ICONS = { HA: 'itemArmor', MA: 'itemArmor', LA: 'featBow' };
const MOST = 4;

const itemLabel = (it) => (it.quantity > 1 ? `${it.quantity} ${it.name}s` : it.name);
const typeOf = (it, db) => String(resolveItemObj(db, it.name, it.source)?.type ?? '').split('|')[0];
const armorOf = (opt, db) => opt.items.map((it) => typeOf(it, db)).find((t) => NAMES[t]);
const kitName = (opt, db) => (isGoldOnlyOption(opt) ? 'Just the gold' : NAMES[armorOf(opt, db)] ?? 'Packed and ready');

/** Os picks "same as above" já preenchidos com a ferramenta escolhida na origem. */
function samePicks(db, option, character) {
  const known = [character.origin?.choices, character.classes?.[0]?.choices].flatMap((bag) => collectChoicePicks(bag, 'tool')).map((t) => String(t).toLowerCase());
  const raws = known.map((name) => itemEntity.list(db).find((r) => r.name.toLowerCase() === name)).filter(Boolean);
  return Object.fromEntries((option.chooses ?? []).flatMap((ch, i) => {
    const raw = ch.sameAsTool && raws.find((r) => kitChooseAllows(ch, r));
    return raw ? [[i, [`${raw.name}|${raw.source}`]]] : [];
  }));
}

/** O personagem com esta opção. */
const withKit = (character, opt, db, picks) => ({
  ...character,
  inventory: startingKitInventory(opt, db, picks),
  currency: startingKitCurrency(opt),
  meta: { ...character.meta, startingKit: opt.key, startingKitPicks: picks },
});

/** Tudo o que vem na bolsa; tocar num item abre o texto dele. */
function openBag(opt, db) {
  const list = (title, bg) => {
    const items = opt.items.filter((it) => !!it.bg === bg);
    const more = (opt.chooses ?? []).filter((ch) => !!ch.bg === bg);
    if (!items.length && !more.length) return null;
    return (
      <section>
        <h3>{title}</h3>
        <ul>
          {items.map((it) => {
            const raw = resolveItemObj(db, it.name, it.source);
            return <li key={it.name}>{raw ? <Button variant="link" onClick={() => showDetailPopup({ entity: itemEntity, raw, db })}>{itemLabel(it)}</Button> : itemLabel(it)}</li>;
          })}
          {more.map((ch) => <li key={kitChooseLabel(ch)}>{kitChooseLabel(ch)}</li>)}
        </ul>
      </section>
    );
  };
  const gold = isGoldOnlyOption(opt);
  const gp = (opt.valueCp + (opt.backgroundCp ?? 0)) / 100;
  menu({
    title: gold ? 'Just the gold' : 'In the bag',
    maxWidth: 440,
    content: (
      <div className={styles.bag}>
        {list('From your class', false)}
        {opt.background && list(`From being ${/^[aeiou]/i.test(opt.background) ? 'an' : 'a'} ${opt.background}`, true)}
        {opt.special.length > 0 && <p>{opt.special.join(', ')}</p>}
        {gold && <p>Nothing is packed for you. Buy your armor and weapons in the shop, on the Inventory tab of the sheet.</p>}
        {gp > 0 && <p>{gp} GP to spend{gold && opt.background ? `, plus 50 GP from being ${/^[aeiou]/i.test(opt.background) ? 'an' : 'a'} ${opt.background}` : ''}</p>}
      </div>
    ),
  });
}

/** Os cartões das opções. */
function Kits({ options, selected, character, db, onSelect }) {
  const acOf = (opt) => derivedOf(withKit(character, opt, db, {}), db)?.armorClass?.total ?? null;
  const rows = options.map((opt) => {
    const gold = isGoldOnlyOption(opt);
    const own = opt.items.filter((it) => !it.bg);
    const words = own.slice(0, MOST).map(itemLabel).join(', ');
    return {
      key: opt.key,
      name: kitName(opt, db),
      icon: gold ? 'itemTreasure' : ICONS[armorOf(opt, db)] ?? 'stepGear',
      line: gold ? `${optionGoldGp(opt)} GP to spend in the shop${opt.background ? `, plus 50 GP from being ${/^[aeiou]/i.test(opt.background) ? 'an' : 'a'} ${opt.background}` : ''}` : `${words}${own.length > MOST ? ' and more' : ''}`,
      on: selected?.key === opt.key,
      about: () => openBag(opt, db),
      value: gold ? null : <>{acOf(opt)}<small>AC</small></>,
    };
  });
  const best = [...options].filter((o) => !isGoldOnlyOption(o)).sort((a, b) => (acOf(b) ?? 0) - (acOf(a) ?? 0))[0];
  useOffer(best ? { names: [kitName(best, db)], why: options.length > 2 ? 'It is the hardest to hit of these.' : 'Everything your class needs, with nothing to buy.', run: selected?.key === best.key ? null : () => onSelect(best) } : null);
  return (
    <OptionCards rows={rows} label="Starting gear" missing={!selected && options.length > 0} onToggle={(key) => key !== selected?.key && onSelect(options.find((o) => o.key === key))} />
  );
}

export default function EquipmentStep({ character, db, onChange }) {
  const cls = character.classes?.[0] ?? null;
  const classObj = cls?.classId ? resolveClassObj(db, cls.classId, cls.source) : null;
  const bg = backgroundOf(character, db);
  const options = classObj ? parseStartingEquipment(db, classObj, bg) : [];
  const selected = options.find((o) => o.key === character.meta?.startingKit) ?? null;
  const picks = character.meta?.startingKitPicks ?? {};
  const asks = (selected?.chooses ?? []).map((choose, index) => ({ choose, index })).filter(({ choose, index }) => !(choose.sameAsTool && samePicks(db, selected, character)[index]));
  const page = useGuidePage(1 + asks.length, ['Gear', ...asks.map(({ choose }) => kitChooseLabel(choose).replace(/ of your choice.*$/, ''))]);

  const select = (opt) => onChange(withKit(character, opt, db, samePicks(db, opt, character)));
  const first = bg && !selected ? options.find((o) => !isGoldOnlyOption(o)) : null;
  useEffect(() => {
    if (first) select(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first?.key]);

  if (page === 0) {
    return (
      <Question
        title="What do you carry?"
        lead={options.length ? 'Your class packs a bag for you.' : cls?.classId ? 'This class packs no bag, so you keep your starting gold.' : 'Choose a class first to see its starting equipment.'}
        need={selected || !options.length ? null : 'Choose your gear'}
        help="Armor sets how hard you are to hit: that is the number on the right. A weapon sets the dice you roll when you do the hitting. You can buy, sell and swap everything later."
        classId={classIdOf(character)}
      >
        <Kits {...{ options, selected, character, db }} onSelect={select} />
      </Question>
    );
  }

  const { choose, index } = asks[page - 1];
  const mine = picks[index] ?? [];
  const all = itemEntity.list(db);
  const label = kitChooseLabel(choose).replace(/ of your choice.*$/, '');
  const put = (list) => {
    const next = { ...picks, [index]: list };
    onChange({ ...character, inventory: startingKitInventory(selected, db, next), meta: { ...character.meta, startingKitPicks: next } });
  };
  return (
    <Question
      key={index}
      title="Which one is yours?"
      lead={`Your bag has room for ${choose.quantity > 1 ? choose.quantity : 'one'}: ${label.toLowerCase()}.`}
      need={mine.length < choose.quantity ? 'Choose one of them' : null}
      help="They all do the same job. Pick the one that looks like you."
      classId={classIdOf(character)}
    >
      <PickCards
        db={db}
        character={character}
        count={choose.quantity}
        items={mine.map((id) => ({ key: id, label: id.split('|')[0], kind: 'tool', entity: itemEntity, raw: all.find((r) => itemEntity.idOf(r) === id) ?? null }))}
        adders={[{ key: 'tool', label: `Choose ${label.toLowerCase()}`, entity: itemEntity, exclude: (raw) => !kitChooseAllows(choose, raw) || mine.includes(`${raw.name}|${raw.source}`) }]}
        onPick={(raw, { swap }) => {
          const id = `${raw.name}|${raw.source}`;
          put(swap ? mine.map((m) => (m === swap ? id : m)) : [...mine, id]);
          return true;
        }}
        onRemove={(id) => put(mine.filter((m) => m !== id))}
      />
    </Question>
  );
}
