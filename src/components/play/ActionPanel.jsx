// =============================================================================
// ActionPanel: como o personagem vai usar uma ação básica
// =============================================================================
// O QUE FAZ
//   O painel que abre ao tocar num card da aba Actions:
//  o custo (quando há mais de um, como o Dash do ladino), o aviso se ele já foi
//   gasto no turno, e o MEIO: o ataque (Attack, Opportunity Attack, Two-Weapon
//   Fighting), a magia ou o item mágico (Magic), o consumível (Utilize), a perícia
//   (Influence, Study, Search, Hide, Escape a Grapple), o gatilho (Ready). As ações
//   sem meio (Disengage, Dodge, Help...) têm um botão só. O texto da regra fica
//   num "Rules" recolhido. Fecha com { cost, kind, ... } e a tela executa.
//
// FUNÇÕES
//   costSource(c): de onde vem um custo e o que vem junto (o Focus, o Disengage).
//   CostRow(props): uma forma de pagar, em linha grande com rádio e "Used"; exportada
//     para o CostPanel (o gasto de lançar uma magia).
//   Pick(props): uma linha tocável (nome, detalhe, valor à direita).
//   attackDetail(a): o tipo do dano e a maestria. WeaponRow(props): uma arma com os dois botões; o SlotPanel usa a mesma.
//   ActionPanel(props): o painel.
//
// DECISÕES E ARMADILHAS
//   - Cada arma tem dois botões, o ataque e só o dano, como a linha do monstro (attackText): a pergunta "o que rolar" acabou.
//   - A linha do ataque mostra o dano extra da arma (Elemental Weapon) e a Weapon Mastery.
//   - A linha de cada ataque soma os efeitos ligados que são número fixo (`fixedRollBonus`:
//     Archery, o extra da Rage), para dizer o que o diálogo vai rolar.
//   - O painel só ESCOLHE; quem grava é a tela (pages/Play, takeAction), que já
//     sabe rolar, lançar e usar. Assim cada ação reaproveita o fluxo que existe.
//   - O custo começa no primeiro LIVRE; gasto continua escolhível, com aviso.
//   - As formas de pagar são LINHAS grandes com rádio (CostRow), não
//     pílulas: no celular as pílulas com "Bonus Action (Step of the Wind, also
//     Disengage)" ficavam miúdas e difíceis de acertar. O custo em cima, a origem
//     embaixo, "Used" à direita quando aquela parte do turno já foi.
//   - O painel abre para TODA ação: o jogador pode cancelar ou abrir a
//     regra antes; com um custo e um meio só, é um toque no botão.
//   - Two-Weapon Fighting lista só as armas leves equipadas; o Opportunity Attack,
//     só as de corpo a corpo (actionContext).
//   - Magic lista as magias PREPARADAS (o resto do grimório é da ficha), cada uma
//     com o tempo de lançar, mais os itens com carga e os pergaminhos.
//   - Hide é Stealth com CD 15 (XPHB); o painel diz a CD, a mesa decide o resto.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { ACTION_MEANS, ACTION_SKILLS, offhandAttack } from '../../engine/playBasicActions';
import { testBreakdown } from '../../engine/playChecks';
import { isTool } from '../../engine/toolSkills';
import { HOLDS } from '../../engine/unarmed';
import { remainingOf } from '../../engine/playState';
import { attackRolls } from './attackText';
import { formatBonus } from '../../engine/math';
import { SKILL_LABEL } from '../builder/labels';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import Collapse from '../common/Collapse';
import EntryContent from '../common/EntryContent';
import HelpFields from './HelpFields';
import MovePanel from './MovePanel';
import styles from './ActionPanel.module.css';
import econ from './econ.module.css';

const TIME = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction', minute: '1 minute', hour: '1 hour' };
const ECON_NAME = { action: 'action', bonus: 'bonus action', reaction: 'reaction' };

/** De onde vem um custo e o que vem junto ("Cunning Action", "Step of the Wind, also Disengage"). */
function costSource(c) {
  const parts = [c.source && c.source !== 'a spell' ? c.source : null, c.with?.length ? `also ${c.with.join(' and ')}` : null].filter(Boolean);
  return parts.join(', ');
}

/** Uma forma de pagar a ação: linha grande, com o custo, a origem e se já foi gasta. */
export function CostRow({ cost, selected, inCombat, onPick }) {
  const source = costSource(cost);
  const spent = inCombat && !cost.available;
  return (
    <li>
      <button type="button" role="radio" aria-checked={selected} className={[styles.costRow, selected ? styles.costRowOn : null, econ[cost.cost === 'haste' ? 'action' : cost.cost]].filter(Boolean).join(' ')} onClick={onPick}>
        <span className={selected ? `${styles.radio} ${styles.radioOn}` : styles.radio} aria-hidden="true" />
        <span className={styles.pickMain}>
          <span className={styles.pickName}>{cost.label}</span>
          {source && <span className={styles.pickDetail}>{source}</span>}
        </span>
        {spent && <span className={styles.spent}>Used</span>}
      </button>
    </li>
  );
}

/** Uma linha tocável. */
function Pick({ name, detail, value, onPick }) {
  return (
    <li>
      <button type="button" className={styles.pick} onClick={onPick}>
        <span className={styles.pickMain}>
          <span className={styles.pickName}>{name}</span>
          {detail && <span className={styles.pickDetail}>{detail}</span>}
        </span>
        {value != null && <span className={styles.pickValue}>{value}</span>}
      </button>
    </li>
  );
}

const attackDetail = (a) => [...new Set([...(a.damage?.types ?? []).slice(0, 1), ...(a.damage?.extra ?? []).map((x) => x.type)])].concat(a.mastery ? [`mastery ${a.mastery}`] : []).filter(Boolean).join(', ');

/** Uma arma, com o botão de atacar e o de só o dano; o golpe desarmado também agarra e empurra. */
export function WeaponRow({ attack, detail = null, catalog, state, disabled = false, onRoll }) {
  const holds = attack.kind === 'unarmed' && !attack.form ? HOLDS : [];
  const about = [detail, attackDetail(attack)].filter(Boolean).join(' · ');
  return (
    <li className={styles.weapon}>
      <span className={styles.pickMain}>
        <span className={styles.pickName}>{attack.name}</span>
        {about && <span className={styles.pickDetail}>{about}</span>}
      </span>
      <span className={styles.weaponRolls}>
        {attackRolls(attack, state, catalog).map((r, i) => (
          <Button key={r.roll} size="sm" variant={i ? 'default' : 'primary'} disabled={disabled} onClick={() => onRoll(r.roll)} title={r.title}>{r.label}</Button>
        ))}
        {holds.map((h) => <Button key={h.id} size="sm" disabled={disabled} onClick={() => onRoll(h.id)}>{h.label}</Button>)}
      </span>
    </li>
  );
}

/**
 * O painel de uma ação.
 * @param {{ item: object, ctx: object, catalog: object, state: object, rule: object|null }} props
 */
export default function ActionPanel({ item, ctx, catalog, state, rule }) {
  const close = useDialogClose();
  const firstFree = item.costs.findIndex((c) => c.available);
  const [costIdx, setCostIdx] = useState(firstFree >= 0 ? firstFree : 0);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [trigger, setTrigger] = useState('');
  const cost = item.costs[costIdx];
  const done = (rest) => close({ cost, ...rest });
  const plan = ACTION_MEANS[item.name] ?? 'mark';
  const means = plan === 'help' && !ctx.help ? 'mark' : plan;
  const readied = state.combat?.used?.readied ?? null;

  const twoWeapons = item.name === 'Two-Weapon Fighting';
  const attacks = item.name === 'Opportunity Attack' ? ctx.melee : twoWeapons ? ctx.light : [...ctx.attacks, ctx.improvised].filter(Boolean);
  const free = twoWeapons && attacks.some((a) => String(a.mastery ?? '').toLowerCase() === 'nick');

  return (
    <div className={styles.panel}>
      {item.costs.length > 1 && (
        <div className={styles.group}>
          <h3 className={styles.heading}>How do you pay for it?</h3>
          <ul className={styles.list} role="radiogroup" aria-label="Cost">
            {item.costs.map((c, i) => (
              <CostRow key={`${c.cost}-${c.source}-${i}`} cost={c} selected={i === costIdx} inCombat={!!state.combat} onPick={() => setCostIdx(i)} />
            ))}
          </ul>
        </div>
      )}
      {state.combat && cost && !cost.available && ECON_NAME[cost.cost] && !free && <p className={styles.warn}>Your {ECON_NAME[cost.cost]} is already used this turn.</p>}
      {free && <p className={styles.note}>With a Nick weapon, the extra attack is part of the Attack action, once per turn.</p>}
      {cost?.note && <p className={styles.note}>{cost.source}: {cost.note}.</p>}
      {item.attacks && item.attacks.done < item.attacks.max && (
        <p className={styles.note}>Attack {item.attacks.done + 1} of {item.attacks.max}: part of the same Attack action.</p>
      )}
      {twoWeapons && <p className={styles.note}>The extra attack adds no ability modifier to its damage, unless you have the Two-Weapon Fighting style.</p>}

      {means === 'attack' && (
        <ul className={styles.list}>
          {attacks.map((a) => (
            <WeaponRow key={a.key} attack={twoWeapons ? { ...offhandAttack(a, catalog), name: a.name } : a} catalog={catalog} state={state} onRoll={(roll) => done({ kind: 'attack', attack: a, roll })} />
          ))}
        </ul>
      )}

      {means === 'magic' && (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => {
            const here = ctx.spells.filter(({ spell }) => spell.level === lv);
            if (!here.length) return null;
            return (
              <div key={lv} className={styles.group}>
                <h3 className={styles.heading}>{lv === 0 ? 'Cantrips' : `Level ${lv}`}</h3>
                <ul className={styles.list}>
                  {here.map(({ origin, spell }) => (
                    <Pick key={spell.key} name={spell.name} detail={[TIME[spell.time] ?? spell.time, origin.label].filter(Boolean).join(' · ')} onPick={() => done({ kind: 'spell', origin, spell })} />
                  ))}
                </ul>
              </div>
            );
          })}
          {(ctx.charged.length > 0 || ctx.scrolls.length > 0) && (
            <div className={styles.group}>
              <h3 className={styles.heading}>Magic items</h3>
              <ul className={styles.list}>
                {ctx.charged.map((r) => (
                  <Pick key={r.key} name={r.item ?? r.name} detail="Uses a charge" value={`${remainingOf(state, r.key, r.max)}/${r.max}`} onPick={() => done({ kind: 'charge', resource: r })} />
                ))}
                {ctx.scrolls.map((e) => (
                  <Pick key={e.uid ?? e.raw.name} name={e.raw.name} detail="Read the scroll" value={`x${e.quantity ?? 1}`} onPick={() => done({ kind: 'item', entry: e })} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {means === 'item' && (
        <ul className={styles.list}>
          {ctx.usable.map((e) => (
            <Pick key={e.uid ?? e.raw.name} name={e.raw.name} detail="Uses one up" value={`x${e.quantity ?? 1}`} onPick={() => done({ kind: 'item', entry: e })} />
          ))}
          {ctx.gear.map((e) => (
            <Pick key={e.uid ?? e.raw.name} name={e.raw.name} detail={isTool(e.raw.name) ? 'Roll a check with it' : 'You keep it'} value={(e.quantity ?? 1) > 1 ? `x${e.quantity}` : null} onPick={() => done({ kind: 'gear', entry: e })} />
          ))}
        </ul>
      )}

      {means === 'skill' && (
        <ul className={styles.list}>
          {(ACTION_SKILLS[item.name] ?? []).map((skill) => (
            <Pick
              key={skill}
              name={SKILL_LABEL[skill] ?? skill}
              detail={item.name === 'Hide' ? 'DC 15' : null}
              value={formatBonus(testBreakdown(catalog, state, { type: 'skill', id: skill }).total)}
              onPick={() => done({ kind: 'skill', skill, name: `${item.name}: ${SKILL_LABEL[skill] ?? skill}${item.name === 'Hide' ? ' (DC 15)' : ''}` })}
            />
          ))}
        </ul>
      )}

      {means === 'help' && <HelpFields help={ctx.help} catalog={catalog} state={state} onDone={(r) => done({ kind: 'help', ...r })} />}

      {means === 'dash' && (
        <MovePanel dash {...ctx.move} cost={null} onDone={(move) => done({ kind: 'dash', move })} />
      )}

      {means === 'ready' &&
        (readied ? (
          <>
            <p className={styles.note}>Readied: {readied}</p>
            <Button variant="primary" block onClick={() => done({ kind: 'readiedReaction' })}>
              The trigger happened: use your reaction
            </Button>
          </>
        ) : (
          <>
            <label className={styles.field}>
              <span>What are you waiting for?</span>
              <input className={styles.input} value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="When the door opens, I attack" />
            </label>
            <Button variant="primary" block onClick={() => done({ kind: 'ready', trigger })}>
              Ready
            </Button>
          </>
        ))}

      {means === 'endConcentration' && (
        <Button variant="danger" block onClick={() => done({ kind: 'endConcentration' })}>
          End concentration{state.concentration?.name ? ` on ${state.concentration.name}` : ''}
        </Button>
      )}

      {means === 'mark' && (
        <Button variant="primary" block onClick={() => done({ kind: 'mark' })}>
          Take the {item.name} action
        </Button>
      )}

      {rule?.entries?.length > 0 && (
        <>
          <Button variant="link" className={styles.rulesHead} onClick={() => setRulesOpen((v) => !v)} aria-expanded={rulesOpen}>
            {rulesOpen ? 'Hide the rules' : 'Rules'}
          </Button>
          <Collapse open={rulesOpen}>
            <div className={styles.rules}>
              <EntryContent entries={rule.entries} />
            </div>
          </Collapse>
        </>
      )}
    </div>
  );
}
