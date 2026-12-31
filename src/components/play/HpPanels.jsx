// =============================================================================
// HpPanels: os painéis do card de HP do play mode (Heal, Hurt, Hit dice)
// =============================================================================
// O QUE FAZ
//   Os três botões do card de HP aberto abrem um destes, cada um num diálogo do
//   app (playDialogs.jsx):
//   - HealPanel: o número e o tipo da cura: curar o HP, dar HP temporário ou
//     aumentar o HP máximo. Fecha com { kind, amount, replace }.
//   - HurtPanel: o número, o tipo de dano opcional, a salvaguarda de "metade no sucesso" (com o
//     Evasion, nada no sucesso e metade na falha) e se o dano corta também o HP
//     máximo. Fecha com { amount, type, affectMax }.
//   - HitDicePanel: quantos dados de vida rolar para curar; negativo devolve os
//     gastos. Fecha com { count }.
//   - HpPanel: a janela que abre ao tocar nos PV (o tile e o topo do celular): tomar ou curar 1, 5, 10 ou 20 num toque, e a porta para os
//     três de cima. `status` são a concentração e as condições, numa linha, com a CA (`ac`); `top` põe a volta ao alto da página (aberta pela linha do topo). Sem `vitals` (um jogador no papel), só os botões.
//     Fecha com { kind: 'hurt'|'heal', amount } ou { open: 'hurt'|'heal'|'hitDice'|'top' }.
//   Cada um mostra antes o que vai acontecer. O número vem com menos, mais e
//   saltos (AmountStepper): Heal e Hurt de 1 em 1 e saltos de 5 e 10, os dados de
//   vida de 1 em 1.
//
// FUNÇÕES
//   HpPanel(props), HealPanel(props), HurtPanel(props), HitDicePanel(props): os painéis. Quick(props): a fileira de números de um toque.
//   sentence(list): uma lista com maiúscula e ponto. defenseLine(defenses): as defesas do personagem numa linha, para o Hurt.
//
// DECISÕES E ARMADILHAS
//   - Os números de um toque FECHAM a janela: cada um é um evento com Undo, e o resultado se lê nos PV. Não levam tipo de dano; quem tem uma defesa
//     lê a linha dela ali e usa o Hurt, que pergunta o tipo.
//   - O foco e o corte no mínimo são do AmountStepper (o foco só com mouse).
//   - A prévia é uma conta da TELA, curta, para o jogador conferir; o que vale é o
//     evento do engine (playHealth, playRest), que faz a mesma regra.
//   - O tipo de dano do Hurt é OPCIONAL e vazio por padrão (basta o
//     número): tocar um tipo aplica a defesa do personagem (`defenses`, já com a Rage
//     e as condições), e a nota diz quanto fica ("Resistant (halved): 10 becomes 5").
//     As defesas do personagem aparecem numa linha abaixo do título (`defenseLine`), não
//     no tom do Chip: o tom "info" ficava igual ao chip escolhido. A redução fixa (`defenses.reduce`, o
//     Heavy Armor Master) entra na linha e na conta, antes da resistência, como o evento; a do primeiro dano
//     e a do próximo (`cutNext`, o nextCuts de engine/playHealth: Nose for Trouble, Deflect Attacks) também, ou a prévia dizia um número e o evento
//     outro. Sem `defenses` (o
//     membro de um summon), não há tipo.
//   - Temporário não soma (XPHB): o padrão fica com o maior, "replace" força o novo.
//   - Heal e Hurt servem também ao membro de um summon: a mesma regra, o
//     mesmo painel; `maxNote` troca a nota do máximo. "To full" põe no número o que
//     falta para o máximo.
//   - Dados de vida: a maior face primeiro, ao gastar e ao devolver (engine/playRest).
// -----------------------------------------------------------------------------

import PanelFoot from '../common/PanelFoot';
import { useState } from 'react';
import HpBar from '../common/HpBar';
import ActButton from '../common/ActButton';
import { useDialogClose } from '../common/dialogContext';
import SegmentedControl from '../common/SegmentedControl';
import AmountStepper from './AmountStepper';
import AlsoTo from './AlsoTo';
import panel from './PlayPanels.module.css';
import styles from './HpPanels.module.css';
import Button from '../common/Button';
import Toggle from '../common/Toggle';
import Chip from '../common/Chip';
import { traitFor, adjustDamage, saveDamage, reductionFor } from '../../engine/playHealth';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { FALL_TYPE, fallDice, rollFall } from '../../engine/falling';

const HEAL_KINDS = [
  { value: 'heal', label: 'Heal' },
  { value: 'temp', label: 'Temporary' },
  { value: 'max', label: 'Max HP' },
];

const NO_HP = { current: 0, max: 0, temp: 0 };
const HP_JUMPS = [5, 10];
const HP_QUICK = [1, 5, 10, 20];

const TRAIT_NOTE = { immune: 'Immune', resist: 'Resistant (halved)', vulnerable: 'Vulnerable (doubled)', 'resist+vulnerable': 'Resistant and vulnerable' };

/** "Concentration on Haste, Poisoned." */
const sentence = (list) => `${list.join(', ').replace(/^./, (c) => c.toUpperCase())}.`;

/** As defesas do personagem numa linha ("Resistant: bludgeoning, piercing, slashing"). */
function defenseLine(defenses) {
  const parts = [['Immune', defenses?.immune], ['Resistant', defenses?.resist], ['Vulnerable', defenses?.vulnerable]]
    .filter(([, list]) => list?.length)
    .map(([word, list]) => `${word}: ${list.join(', ')}`);
  for (const r of defenses?.reduce ?? []) parts.push(`${r.label}: -${r.amount} ${r.types.join(', ')}`);
  return parts.join(' · ');
}

/** Os quatro números de um toque. */
function Quick({ title, sign, tone, disabled, onPick }) {
  return (
    <div className={panel.field}>
      <span className={panel.label}>{title}</span>
      <div className={styles.quick}>
        {HP_QUICK.map((n) => (
          <button key={n} type="button" className={`${styles.quickBtn} ${styles[tone]}`} disabled={disabled} onClick={() => onPick(n)} aria-label={`${title} ${n}`}>
            {sign}{n}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Os PV num lugar só: os números de um toque e os painéis completos.
 * @param {{ vitals: { current: number, max: number, temp: number }|null, defenses?: object, dice?: string|null|false }} props
 */
export function HpPanel({ vitals, defenses = null, dice = null, status = [], ac = null, top = false, also = null }) {
  const close = useDialogClose();
  const [more, setMore] = useState([]);
  return (
    <div className={panel.form}>
      <div className={styles.big}>
        {vitals ? <span><strong>{vitals.current}</strong> / {vitals.max}{vitals.temp ? ` · ${vitals.temp} temporary` : ''}</span> : <span>On their paper sheet</span>}
        {vitals && <HpBar v={vitals} />}
      </div>
      {(ac != null || status.length > 0) && <span className={panel.note}>{[ac != null && `Armor Class ${ac}.`, status.length > 0 && sentence(status)].filter(Boolean).join(' ')}</span>}
      <AlsoTo list={also} value={more} onChange={setMore} />
      <Quick title="Take damage" sign="-" tone="hurt" disabled={!more.length && !!vitals && !vitals.current && !vitals.temp} onPick={(amount) => close({ kind: 'hurt', amount, also: more })} />
      {defenses && defenseLine(defenses) && <span className={panel.note}>{defenseLine(defenses)}. Hurt asks the type.</span>}
      <Quick title="Regain hit points" sign="+" tone="heal" disabled={!more.length && !!vitals && vitals.current >= vitals.max} onPick={(amount) => close({ kind: 'heal', amount, also: more })} />
      <div className={styles.more}>
        <ActButton icon="hurt" tone="hurt" label="Hurt" onClick={() => close({ open: 'hurt', also: more })} title="Any number, with a damage type, a save or a lower maximum" />
        <ActButton icon="heal" tone="heal" label="Heal" onClick={() => close({ open: 'heal', also: more })} title="Any number, temporary hit points or a higher maximum" />
        {dice !== false && <ActButton icon="hitDice" label="Hit dice" value={dice} onClick={() => close({ open: 'hitDice' })} title="Spend hit dice to heal, or give spent ones back" />}
      </div>
      {top && <Button block onClick={() => close({ open: 'top' })}>Back to the top</Button>}
    </div>
  );
}

/**
 * O painel de cura: HP, temporário ou máximo.
 * @param {{ vitals: { current: number, max: number, temp: number }, maxNote?: string }} props
 */
export function HealPanel({ vitals: known, maxNote = 'Like Aid: lasts until your next Long Rest.', also = null, alsoAt = [] }) {
  const close = useDialogClose();
  const [more, setMore] = useState(alsoAt);
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState('heal');
  const [replace, setReplace] = useState(false);
  const vitals = known ?? NO_HP;
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  const missing = Math.max(0, vitals.max - vitals.current);

  let preview;
  if (kind === 'heal') preview = `${vitals.current} to ${Math.min(vitals.max, vitals.current + n)} hit points`;
  else if (kind === 'temp') preview = `Temporary ${vitals.temp} to ${replace ? n : Math.max(vitals.temp, n)}${!replace && vitals.temp > n && n ? ' (you keep the higher)' : ''}`;
  else preview = `Maximum ${vitals.max} to ${vitals.max + n}, current ${vitals.current} to ${vitals.current + n}`;

  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (n > 0) close({ kind, amount: n, replace, also: more });
      }}
    >
      {known && <p className={styles.now}>{vitals.current} / {vitals.max} HP{vitals.temp ? ` · ${vitals.temp} temporary` : ''}</p>}
      <AmountStepper value={amount} onChange={setAmount} jumps={HP_JUMPS} />
      <AlsoTo list={also} value={more} onChange={setMore} badge={() => (n > 0 ? { text: `+${n}`, tone: 'heal' } : null)} />
      <SegmentedControl
        block
        ariaLabel="Kind of healing"
        value={kind}
        options={HEAL_KINDS}
        onChange={setKind}
      />
      {kind === 'heal' && missing > 0 && (
        <Button size="sm" variant="link" className={styles.full} onClick={() => setAmount(String(missing))}>
          To full (+{missing})
        </Button>
      )}
      {kind === 'temp' && (
        <Toggle checked={replace} onChange={setReplace} label="Replace even if lower" />
      )}
      {kind === 'max' && <p className={panel.note}>{maxNote}</p>}
      {known && n > 0 && <p className={styles.preview}>{preview}</p>}
      <PanelFoot>
        <Button type="submit" variant="primary" disabled={n <= 0}>Apply</Button>
      </PanelFoot>
    </form>
  );
}

/**
 * O painel de dano: o número, o tipo opcional (com `defenses`) e se corta o máximo.
 * @param {{ vitals: { current: number, max: number, temp: number }, defenses?: object }} props
 */
export function HurtPanel({ vitals: known, defenses = null, evasion = false, cutNext = null, mercy = false, also = null, alsoAt = [] }) {
  const close = useDialogClose();
  const [more, setMore] = useState(alsoAt);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('');
  const [affectMax, setAffectMax] = useState(false);
  const [save, setSave] = useState('none');
  const [feet, setFeet] = useState(null);
  const [fell, setFell] = useState(0);
  const [spare, setSpare] = useState(false);
  const vitals = known ?? NO_HP;
  const typed = Math.max(0, Math.floor(Number(amount) || 0));
  const trait = defenses ? traitFor({ defenses }, type) : null;
  const cut = defenses ? reductionFor({ defenses }, type) : null;
  const first = Math.max(0, saveDamage(typed, save, evasion) - (cut?.amount ?? 0));
  const next = cutNext?.(first) ?? { left: first, cuts: [] };
  const n = adjustDamage(next.left, trait);
  const cutNote = [cut && `${cut.label} (-${cut.amount})`, ...next.cuts.map((c) => `${c.label} (-${c.amount})`)].filter(Boolean).join(', ');
  const toTemp = Math.min(vitals.temp, n);
  const toHp = Math.min(n - toTemp, vitals.current);
  const max = affectMax ? Math.max(0, vitals.max - (n - toTemp)) : vitals.max;
  const current = Math.min(vitals.current - toHp, max);
  const downs = mercy && !!known && toHp > 0 && current === 0;
  const rollIt = () => {
    setAmount(String(rollFall(feet)));
    setType(FALL_TYPE);
    setFell(Math.floor(Number(feet)));
  };

  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (typed > 0) close({ amount: typed, type, affectMax, save: save === 'none' ? null : save, evasion, fell, mercy: spare && downs, also: more });
      }}
    >
      {known && <p className={styles.now}>{vitals.current} / {vitals.max} HP{vitals.temp ? ` · ${vitals.temp} temporary` : ''}</p>}
      <AmountStepper value={amount} onChange={setAmount} jumps={HP_JUMPS} />
      <AlsoTo list={also} value={more} onChange={setMore} badge={(t) => (typed > 0 ? { text: `-${adjustDamage(saveDamage(typed, save), t.defenses ? traitFor({ defenses: t.defenses }, type) : null)}`, tone: 'hurt' } : null)} />
      {defenses && (feet == null
        ? <Button variant="link" onClick={() => setFeet('10')}>From a fall</Button>
        : (
          <div className={panel.field}>
            <span className={panel.label}>Height of the fall, in feet</span>
            <AmountStepper value={feet} onChange={setFeet} unit={10} jumps={[10, 30]} label="Feet fallen" autoFocus={false} />
            <Button onClick={rollIt} disabled={!fallDice(feet)}>{fallDice(feet) ? `Roll ${fallDice(feet)}` : 'Under 10 feet: no damage'}</Button>
            <span className={panel.note}>1d6 for every 10 feet, up to 20d6. Taking the damage also means landing Prone.</span>
          </div>
        ))}
      {defenses && (
        <div className={panel.field}>
          <span className={panel.label}>Damage type (optional)</span>
          {defenseLine(defenses) && <span className={panel.note}>{defenseLine(defenses)}</span>}
          <div className={panel.chips}>
            {DAMAGE_TYPES.map((t) => (
              <Chip key={t} active={type === t} onClick={() => setType(type === t ? '' : t)}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {defenses && (
        <div className={panel.field}>
          <span className={panel.label}>Save for half damage</span>
          {evasion && <span className={panel.note}>Evasion: no damage on a success, half on a failure</span>}
          <SegmentedControl block ariaLabel="Save for half damage" value={save} onChange={setSave} options={[['none', 'No save'], ['saved', 'Saved'], ['failed', 'Failed']]} />
        </div>
      )}
      {downs && <Toggle checked={spare} onChange={setSpare} label="Knock out" hint="A melee attack can leave it at 1 HP and Unconscious" />}
      <Toggle checked={affectMax} onChange={setAffectMax} label="Also lowers the hit point maximum" />
      {(trait || cutNote || save !== 'none') && typed > 0 && <p className={panel.note}>{trait ? TRAIT_NOTE[trait] : cutNote || 'After the save'}: {typed} becomes {n}</p>}
      {known && typed > 0 && (
        <p className={styles.preview}>
          {toTemp ? `${toTemp} from temporary, ` : ''}{vitals.current} to {current} hit points{affectMax ? `, maximum ${vitals.max} to ${max}` : ''}
        </p>
      )}
      <PanelFoot>
        <Button type="submit" variant="danger" disabled={typed <= 0}>Apply</Button>
      </PanelFoot>
    </form>
  );
}

/**
 * O painel dos dados de vida: positivo rola e cura, negativo devolve.
 * @param {{ dice: { faces: number, max: number, left: number }[], vitals: object }} props
 */
export function HitDicePanel({ dice, vitals }) {
  const close = useDialogClose();
  const [count, setCount] = useState('1');
  const n = Math.trunc(Number(count) || 0);
  const left = dice.reduce((s, d) => s + d.left, 0);
  const spent = dice.reduce((s, d) => s + d.max - d.left, 0);

  let preview = '';
  if (n > 0) preview = n > left ? `Only ${left} left to spend` : `Rolls ${n} and heals (${vitals.current} / ${vitals.max} now)`;
  else if (n < 0) preview = -n > spent ? `Only ${spent} spent to recover` : `Recovers ${-n} spent`;

  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (n !== 0) close({ count: n });
      }}
    >
      <p className={styles.now}>{dice.map((d) => `${d.left}/${d.max} d${d.faces}`).join(' · ') || 'No hit dice'}</p>
      <AmountStepper value={count} onChange={setCount} min={null} label="Hit dice" />
      <p className={panel.note}>Each die heals its roll plus your Constitution modifier (at least 1). A negative number gives spent dice back.</p>
      {preview && <p className={styles.preview}>{preview}</p>}
      <PanelFoot>
        <Button type="submit" variant="primary" disabled={n === 0}>{n < 0 ? 'Recover' : 'Roll'}</Button>
      </PanelFoot>
    </form>
  );
}
