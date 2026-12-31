// =============================================================================
// CastPanel: o diálogo antes de lançar uma magia no play mode
// =============================================================================
// O QUE FAZ
//   Lista as formas de lançar a magia agora (engine/playCast): cada slot de círculo
//   igual ou maior, o pacto, o uso grátis de uma magia concedida, o ritual, o "à
//   vontade". Cada forma mostra o que sobra; a primeira com algo sobrando vem
//   marcada. Fecha com { way, onSelf, summon } (`summon.light` na instância leve), ou null. Quem o abre é o playDialogs.jsx.
//   A magia que invoca (`creatures`, os blocos do bestiário) ganha o bloco "Summon
//   now" (ligado por padrão): a criatura, a forma
//   quando o bloco tem variantes (Air, Land, Water) e quantas. Com mais de quatro
//   criaturas (o Find Familiar) a escolha vai para o painel seletor depois do
//   lançamento (`summon.pick`), como toda escolha de criatura do app. A magia sem bloco que
//   fica em campo (`light`, Spiritual Weapon, Mage Hand) ganha "Track
//   it in Summons", também ligado por padrão. A magia de transformação (`transform`) ganha "I transform myself" (ligado só no Shapechange, que é sempre em si).
//   `onSelf` existe para a magia com efeito curado que pode ou não incluir quem
//   lança (Bless, Shield of Faith): a caixa "It includes me" liga o efeito.
//
// FUNÇÕES
//   CastPanel(props): o conteúdo do diálogo.
//     submit(e): fecha com a forma escolhida.
//
// DECISÕES E ARMADILHAS
//   - `shots` ({ aim, of(level) }) põe os projéteis da magia na mesma janela, com quem cada um atinge (ShotField); `byHand` pede a janela de cada ataque.
//   - `level` é o círculo que a janela da magia já escolheu ("Cast at level 5"): a forma dele vem marcada.
//   - Uma forma sem nada sobrando continua escolhível (liberdade com aviso);
//     a tela pergunta antes de gravar.
//   - Lançar uma magia de concentração com outra ativa avisa aqui que a anterior
//     termina.
// -----------------------------------------------------------------------------

import PanelFoot from '../common/PanelFoot';
import AimField from './AimField';
import ShotField from './ShotField';
import { useEffect, useRef, useState } from 'react';
import { castWays, fitShots } from '../../engine/playCast';
import { limitText } from '../../engine/gifts';
import { spellModifier } from '../../engine/playEffects';
import { useDialogClose } from '../common/dialogContext';
import styles from './PlayPanels.module.css';
import Button from '../common/Button';
import Toggle from '../common/Toggle';
import SegmentedControl from '../common/SegmentedControl';
import AmountStepper from './AmountStepper';
import { creatureStats } from '../../engine/creature';

/**
 * O conteúdo do diálogo de lançar.
 * @param {{ catalog: object, state: object, origin: object, spell: object, creatures?: object[] }} props
 */
export default function CastPanel({ catalog, state, origin, spell, level = null, creatures = [], light = false, transform = null, stores = [], aim = null, give = null, spent = null, shots = null }) {
  const close = useDialogClose();
  const ways = castWays(catalog, state, spell);
  const open = (w) => w.left == null || w.left > 0;
  const first = ways.find((w) => w.level === level && open(w)) ?? ways.find((w) => w.level === level) ?? ways.find(open) ?? ways[0];
  const [pick, setPick] = useState(first?.id ?? null);
  const effect = spellModifier(spell, catalog);
  const [onSelf, setOnSelf] = useState(false);
  const field = give?.aim ?? aim;
  const [at, setAt] = useState(field?.picked ?? shots?.aim.picked ?? []);
  const [full, setFull] = useState(true);
  const [byHand, setByHand] = useState(false);
  const volley = shots?.of(ways.find((w) => w.id === pick)?.level ?? spell.level) ?? null;
  const aimed = volley ? fitShots(at, volley.count, full) : at;
  const reach = give ? give.at(ways.find((w) => w.id === pick)?.level ?? spell.level) : null;
  const [summonOn, setSummonOn] = useState(creatures.length > 0 || light);
  const [selfOn, setSelfOn] = useState(transform?.kind === 'shapechange');
  const [creatureIdx, setCreatureIdx] = useState(0);
  const creature = creatures[creatureIdx] ?? null;
  const variants = creature ? creatureStats(creature, { spellLevel: spell.level }).variants : [];
  const [variant, setVariant] = useState(null);
  const chosenVariant = variants.includes(variant) ? variant : variants[0] ?? null;
  const [count, setCount] = useState('1');
  const [storeOn, setStoreOn] = useState(false);
  const [storeUid, setStoreUid] = useState(stores[0]?.uid ?? null);
  const picked = ways.find((w) => w.id === pick);
  const slotWay = !!picked?.key && (picked.key === 'pact' || picked.key.startsWith('slot:'));
  const fits = slotWay ? stores.filter((s) => s.room >= picked.level && s.maxLevel >= picked.level) : [];
  const store = fits.find((s) => s.uid === storeUid) ?? fits[0] ?? null;
  const btnRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => btnRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, []);

  /** Fecha com a forma escolhida. */
  const submit = (e) => {
    e.preventDefault();
    const way = ways.find((w) => w.id === pick);
    const many = creatures.length > 4;
    const summon = summonOn && many ? { pick: true, count: Math.max(1, Number(count) || 1) }
      : summonOn && creature ? { creature, variant: chosenVariant, count: Math.max(1, Number(count) || 1) }
        : summonOn && light ? { light: true } : null;
    if (way) close({ way, at: aimed, byHand, onSelf, summon, transform: !!transform && selfOn, store: storeOn && store ? store : null });
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.note}>
        {origin.label}
        {spell.mechanics?.save && origin.saveDc != null ? ` · DC ${origin.saveDc}` : ''}
        {spell.mechanics?.attack && origin.attackBonus != null ? ` · attack ${origin.attackBonus >= 0 ? '+' : ''}${origin.attackBonus}` : ''}
      </p>
      {spent && /^(slot|pact)/.test(ways.find((w) => w.id === pick)?.key ?? '') && <p className={styles.warn}>You already spent a spell slot this turn, on {spent}: the rule allows one per turn.</p>}
      {spell.concentration && state.concentration && (
        <p className={styles.warn}>Casting it ends your concentration on {state.concentration.name}.</p>
      )}
      <div className={styles.options} role="radiogroup" aria-label="How to cast">
        {ways.map((w) => (
          <label key={w.id} className={pick === w.id ? `${styles.option} ${styles.optionOn}` : styles.option}>
            <input type="radio" name="way" checked={pick === w.id} onChange={() => setPick(w.id)} />
            <span className={styles.optionText}>{w.label}</span>
            {w.left != null && <span className={w.left > 0 ? styles.left : `${styles.left} ${styles.short}`}>{w.left} left</span>}
          </label>
        ))}
      </div>
      {effect && !effect.self && !give && (
        <Toggle checked={onSelf} onChange={setOnSelf} label={`It includes me (${effect.modifier.label} applies to my rolls)`} />
      )}
      {creatures.length > 0 && (
        <div className={styles.summon}>
          <Toggle checked={summonOn} onChange={setSummonOn} label="Summon now" hint={creatures.length > 4 ? 'You choose the creature next; it appears in the Summons tab' : 'The creature appears in the Summons tab'} />
          {summonOn && creatures.length > 1 && creatures.length <= 4 && (
            <SegmentedControl block ariaLabel="Creature" value={creatureIdx} onChange={setCreatureIdx} options={creatures.map((c, i) => [i, c.name])} />
          )}
          {summonOn && variants.length > 0 && (
            <SegmentedControl block size="sm" ariaLabel="Form" value={chosenVariant} onChange={setVariant} options={variants.map((v) => [v, v])} />
          )}
          {summonOn && <span className={styles.label}>How many</span>}
          {summonOn && <AmountStepper value={count} onChange={setCount} min={1} label="How many" autoFocus={false} />}
        </div>
      )}
      {transform && !give && (
        <div className={styles.summon}>
          <Toggle checked={selfOn} onChange={setSelfOn} label="I transform myself" hint="Choose the form next; your stats change to it" />
        </div>
      )}
      {light && (
        <div className={styles.summon}>
          <Toggle checked={summonOn} onChange={setSummonOn} label="Track it in Summons" hint="A card to move it, repeat it and see when it ends" />
        </div>
      )}
      {fits.length > 0 && (
        <div className={styles.summon}>
          <Toggle checked={storeOn} onChange={setStoreOn} label={`Store it in ${store?.name ?? 'an item'}`} hint="The slot is spent; the spell has no other effect and waits in the item" />
          {storeOn && fits.length > 1 && (
            <SegmentedControl block size="sm" ariaLabel="Item" value={store?.uid} onChange={setStoreUid} options={fits.map((s) => [s.uid, s.name])} />
          )}
        </div>
      )}
      {field && <AimField aim={field.label ? { ...field, label: limitText(reach) } : field} value={at} onChange={setAt} />}
      {volley && <ShotField shots={volley} targets={shots.aim.targets} value={aimed} onChange={(keys) => { setAt(keys); setFull(keys.length === volley.count); }} />}
      {volley && aimed.length > 0 && aimed.length < volley.count && <p className={styles.warn}>{`${volley.count - aimed.length} ${volley.noun}${volley.count - aimed.length > 1 ? 's have' : ' has'} no target and will not fire.`}</p>}
      {volley && spell.mechanics?.attack && <Toggle size="sm" checked={byHand} onChange={setByHand} label="Open each roll" hint={`For cover or a bonus on a ${volley.noun}`} />}
      {reach && at.length > reach.limit && <p className={styles.warn}>At this level it reaches {reach.limit} creature{reach.limit > 1 ? 's' : ''}; you chose {at.length}.</p>}

      <PanelFoot>
        <Button onClick={() => close(null)}>Cancel</Button>
        <Button ref={btnRef} type="submit" variant="primary" disabled={!pick}>{storeOn && store ? 'Store' : 'Cast'}</Button>
      </PanelFoot>
    </form>
  );
}
