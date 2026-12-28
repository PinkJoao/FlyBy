// =============================================================================
// ChoiceList: o renderer genérico e recursivo de sub-escolhas
// =============================================================================
// O QUE FAZ
//   Recebe descritores Choice (de parseChoices ou classFeatureChoices) e o
//   choice-bag salvo, e renderiza cada escolha pelo tipo de pool:
//     list e any: as escolhidas e o encaixe do que falta (PickSet, sobre o SelectorPanel).
//     misto (Skilled): um "+ Add" por tipo, com o orçamento compartilhado.
//     expertise: como perícia, restrita às PROFICIENTES.
//     weapon e weaponProf: armas, com o filtro do pool.
//     optional features, sub-features (cards), ability (ASI embutido), select
//       (atributo de conjuração, tamanho), pills (tipos de dano, save), spell.
//     feat: como a optional feature; o talento escolhido RECURSA nas escolhas DELE, dentro do cartão dele.
//     optional feature com escolha própria (os cantrips e rituais do Pact of the
//       Tome): recursa como o talento, DENTRO do cartão da opção (`inner` do PickSet): no fim da
//       lista parecia do encaixe vazio.
//   É um dos dois choke-points do app: deriva o que precisa aqui, em vez
//   de receber por prop de cada chamador.
//
// FUNÇÕES
//   rank(names, name): o lugar na lista de sugestões. suggestClass(pool): a classe do filtro de magias.
//   confirmPrereq(raw, status): confirma ao escolher com pré-requisito falho ou
//     incerto ("confirme com o mestre").
//   normVal(kind, v), isOwned(owned, kind, value): o dedup contra a ficha.
//   ChoiceList(props): a lista.
//   ChoiceRow(props): uma escolha, com título, contador e de onde ela veio (originOf(choice)).
//   TagChoice, OptionalFeatureChoice, FeatureOptionChoice, AbilityChoice,
//     SelectChoice, PillsChoice, SpellChoice, MixedChoice, FeatChoice, PlanChoice: os
//     tipos.
//   entityFor(kind, character, db): a entity de um tipo (a perícia com o bônus desta ficha); optionNoun(label): o que se adiciona.
//   LeanOptions, LeanAbilities, abilityValue, aboutOption(choice, option, db): as mesmas escolhas como cartões, nas páginas do guia.
//   abilityLine(derived, ability), selectHint(choice, current, derived): o contexto de um atributo escolhido.
//   fillAbilities(picks, spec, scores), defaultOption(choice, scores): o valor padrão das
//     escolhas obrigatórias (o ASI pelas notas mais altas, o atributo de conjuração de nota
//     mais alta, o tamanho Medium, senão a primeira opção).
//
// DECISÕES E ARMADILHAS
//   - Toda escolha dá contexto: o seletor explica cada opção, a escolhida diz o que é e abre em
//     detalhe com "Change" e "Remove" (PickSet), e o que não tem texto (o atributo, o tipo de dano) ganha uma linha embaixo.
//   - Escolha OBRIGATÓRIA nunca fica sem valor: o alternador
//     com uma opção acesa mostra que é um controle. Vazia ao aparecer, ela recebe o padrão
//     (fillAbilities, defaultOption) uma vez; o jogador troca à vontade.
//   - A cantrip que uma invocação melhora (`cantripTarget`) usa o painel de magias, restrito às opções
//     que o personagem tem (as cantrips de bruxo que passam no filtro do texto).
//   - A opção repetível (Agonizing Blast, "more than once") entra mais de uma vez; cada ocorrência tem
//     o seu `sub` (`subKeyOf`: "Nome|Fonte#2") e a escolha da cantrip não repete a das outras
//     (`withTargetOptions`, engine/optionTargets). Os chips e o remover vão por posição.
//   - PlanChoice (os planos do Artificer) escolhe ITENS concretos pela entity de
//     item, como a loja: o chip abre o detalhe do item (sintonia, raridade) e o painel só
//     mostra o que `planAllows` aceita. Pílulas não serviam: 56 linhas sem detalhe, e a linha
//     "qualquer item comum" pede um item diferente a cada plano.
//   - DEDUP: `owned` (tudo que a ficha tem) impede escolher duas vezes; talentos
//     `repeatable` escapam. Expertise exclui as que já têm expertise.
//   - `choice.note` (o descritor diz por que a contagem é menor, como a Expertise sem perícia
//     bastante) aparece abaixo do título, no `.hint`.
//   - Tocar numa escolhida abre a descrição dela.
//   - Escolha de mais de um (perícias, idiomas, optional features, magias, o
//     misto) abre o seletor em modo MÚLTIPLO (`multi`): ele segue aberto até a
//     escolha completar, com o "n of total" no título e a faixa do que já foi
//     escolhido. Cada `add` só fecha o painel quando a contagem fecha.
//   - O título é link para a feature que concede a escolha (`ruleEntry`), senão
//     para a regra do KIND (choiceRules); sem regra, texto.
//   - O que pede um pré-requisito que a ficha não cumpre fica numa prateleira fechada no fim (`locked`), com o que falta à vista, em vez de sumir por
//     um filtro; escolher ainda pede confirmação.
//   - `whatIf(entry)` devolve o personagem como ficaria com esta escolha, sem gravar: na lista de fora ele troca o saco pela identidade
//     (engine/whatIf.js); na de dentro, pede à de fora.
//   - As magias que a ficha JÁ tem viram o filtro "Already Prepared"
//     pré-marcado, o badge e a confirmação. Derivado só aqui, e
//     só com um picker de magia por perto (pool `spell`, ou `feat` que pode ter
//     Magic Initiate); a lista aninhada recebe o mapa pronto. Nenhuma origem é
//     excluída: o grant FIXO da mesma entidade ao lado do choose é o caso a avisar.
//   - Trocar a LISTA de magias (spellSet) descarta os picks de magia irmãos;
//    dois chooses irmãos não escolhem a mesma magia.
//   - Sub-feature só de nomes (os 13 tipos de dano da Fiendish Resilience) é uma fila de pílulas, não 13 cartões vazios.
//   - Sub-feature completa colapsa as não escolhidas para o nome; com
//     count 1, tocar noutra troca.
//   - Talento: as `extraCategories` entram atrás do filtro padrão; o
//     pool de Fighting Style concede a feature homônima; `only` restringe nomes;
//     legacy ganha +1 livre; os já tomados somem, salvo o deste slot e os
//     repeatable.
//   - Sub-escolha de optional feature vive em `entry.sub[pick]`, como a do
//     talento; tirar o pick apaga o sub-bag dele. A família é pequena (Pact of
//     the Tome 2024 e 2014, Book of Ancient Secrets, Blessed e Druidic Warrior,
//     todas de magia), mas o caminho é o genérico do parseChoices.
//   - Ferramenta com categoria (anyArtisansTool) restringe ao prefixo do tipo, e
//     pode ser lista (o Monge: artesão OU instrumento). `fromByKind` restringe um
//     dos tipos do pool misto (Cavalier, Samurai).
// -----------------------------------------------------------------------------

import SegmentedControl from '../common/SegmentedControl';
import ChoiceChips from '../common/ChoiceChips';
import { useEffect, useMemo, useState } from 'react';
import { parseChoices, LEGACY_ABILITY_CHOICE, weaponFilterAllows } from '../../engine/choices';
import { resolveFeat, resolveOptionalFeature } from '../../engine/resolve';
import { isRepeatableOption, subKeyOf, withTargetOptions } from '../../engine/optionTargets';
import { preparedElsewhere } from '../../engine/spellcasting';
import { skillCode } from '../../engine/classData';
import { spellChoosePredicate } from '../../engine/spells';
import { totalLevel } from '../../schema/character';
import spellEntity, { makeSpellEntity } from '../../selector/entities/spell';
import { prereqContext, prereqStatus } from '../../engine/prereq';
import { useLean, useOffer } from '../wizard/leanPicks';
import { flatText } from '../../selector/blurb';
import { featureIcon } from '../../selector/featureIcon';
import { lineOfPick, suggestedNames } from '../../engine/guidePicks';
import { formatBonus } from '../../engine/math';
import { showAbility } from './abilityAbout';
import OptionCards from './OptionCards';
import PickSet from './PickSet';
import { changeLines, derivedOf } from './derivedOf';
import CastingClass from './CastingClass';
import { followsSlots } from '../../engine/grantedSpells';
import { withReplaced } from '../../engine/whatIf';
import { choicesComplete } from '../wizard/createGuideContext';
import Button from '../common/Button';
import Chip from '../common/Chip';
import EntryContent from '../common/EntryContent';
import { showRulePopup } from '../common/RulePopup';
import { makeFeatEntity, FEAT_CATEGORY_TITLE, hasFreeLegacyBonus } from '../../selector/entities/feat';
import skillEntity, { makeSkillEntity } from '../../selector/entities/skill';
import toolEntity from '../../selector/entities/tool';
import languageEntity from '../../selector/entities/language';
import weaponEntity from '../../selector/entities/weapon';
import itemEntity from '../../selector/entities/item';
import { planAllows } from '../../engine/classFeatureChoices';
import { makeOptionalFeatureEntity } from '../../selector/entities/optionalfeature';
import { SKILL_LABEL, ABILITY_FULL } from './labels';
import { damageExamples, kindRuleEntry } from './choiceRules';
import { confirm } from '../common/dialog';
import styles from './ChoiceList.module.css';

const ADD_ENTITY = {
  skill: skillEntity,
  tool: toolEntity,
  language: languageEntity,
  expertise: skillEntity,
  weapon: weaponEntity,
  weaponProf: weaponEntity,
  cantripTarget: spellEntity,
};
const OWNED_KEY = { skill: 'skills', tool: 'tools', language: 'languages', expertise: 'expertise' };

function confirmPrereq(raw, status) {
  const message =
    status === 'bad'
      ? `${raw.name} has prerequisites your character does not meet. Select it anyway?`
      : `${raw.name} has prerequisites that cannot be checked automatically. Confirm with your Dungeon Master. Select it anyway?`;
  return confirm({ title: 'Prerequisite not met', message, confirmLabel: 'Select anyway' });
}

const SKILL_LIKE = new Set(['skill', 'expertise']);

/** O nome no singular do que se escolhe ("Eldritch Invocations" vira "invocation"). */
function optionNoun(label) {
  const words = String(label ?? '').replace(/[(].*$/, '').trim().split(/\s+/);
  return (words.pop() ?? 'option').toLowerCase().replace(/([^s])s$/, '$1') || 'option';
}

/** Normaliza um valor para comparação (perícia em código, o resto em minúsculas). */
function normVal(kind, v) {
  return SKILL_LIKE.has(kind) ? v : String(v).toLowerCase();
}

/** O valor já está na ficha? */
function isOwned(owned, kind, value) {
  return owned?.[OWNED_KEY[kind]]?.has(normVal(kind, value)) ?? false;
}

export default function ChoiceList({ choices, bag, onChange, db, owned, character, spellsOwned, whatIf }) {
  const needsSpellsOwned =
    !spellsOwned &&
    !!character &&
    !!db &&
    (choices ?? []).some((c) => c.pool?.type === 'spell' || c.pool?.type === 'feat');
  const derivedSpellsOwned = useMemo(
    () => (needsSpellsOwned ? preparedElsewhere(derivedOf(character, db)?.spellcasting?.origins) : null),
    [needsSpellsOwned, character, db],
  );
  const owns = spellsOwned ?? derivedSpellsOwned;

  if (!choices?.length) return null;

  const bagWith = (id, entry) => {
    const next = { ...(bag ?? {}) };
    const prev = bag?.[id];
    if (entry == null) delete next[id];
    else next[id] = entry;
    if ((entry?.kind === 'spellSet' || prev?.kind === 'spellSet') && prev?.picks?.[0] !== entry?.picks?.[0]) {
      const prefix = id.slice(0, id.lastIndexOf('spellSet-'));
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${prefix}spell-`) && next[k]?.kind === 'spell') delete next[k];
      }
    }
    return next;
  };
  const simulate = whatIf ?? ((next) => withReplaced(character, bag, next));

  const spellPicksElsewhere = (id) => {
    const out = new Set();
    for (const [k, e] of Object.entries(bag ?? {})) {
      if (k === id || e?.kind !== 'spell') continue;
      for (const p of e.picks ?? []) out.add(p);
    }
    return out;
  };

  return (
    <div className={styles.list}>
      {choices.map((c) => (
        <ChoiceRow
          key={c.id}
          choice={c}
          entry={bag?.[c.id]}
          onChange={(e) => onChange(bagWith(c.id, e))}
          whatIf={(e) => simulate(bagWith(c.id, e))}
          db={db}
          owned={owned}
          character={character}
         
          siblingSpellPicks={c.pool?.type === 'spell' ? spellPicksElsewhere(c.id) : null}
          spellsOwned={owns}
        />
      ))}
    </div>
  );
}

/** De onde a escolha veio: a feature, se o título não a diz, e o nível. */
function originOf(choice) {
  const name = choice.feature?.name ?? choice.grantedBy;
  const said = name && String(choice.label).toLowerCase().includes(name.toLowerCase());
  return [name && !said ? name : null, choice.level > 1 && choice.level < 21 && !/\blevel \d/i.test(choice.label) ? `Level ${choice.level}` : null].filter(Boolean).join(', ');
}

function ChoiceRow({ choice, entry, onChange, db, owned, character, siblingSpellPicks, spellsOwned, whatIf }) {
  const picks = entry?.picks ?? [];
  const lean = useLean();

  const ruleEntry = choice.ruleEntry ?? kindRuleEntry(db, choice.kind);

  const from = originOf(choice);
  let counter = `${picks.length}/${choice.count}`;
  if (choice.pool.type === 'spellAbility' || choice.pool.type === 'size' || choice.pool.type === 'spellSet') counter = null;
  else if (choice.pool.type === 'ability') {
    const alts = choice.pool.alternatives;
    const alt = entry?.alt ?? (alts.length === 1 ? 0 : null);
    counter = alt == null ? null : `${picks.length}/${alts[alt].count}`;
  }

  return (
    <div className={styles.choice}>
      {!lean && <div className={styles.head}>
        {ruleEntry ? (
          <button type="button" className={styles.labelLink} onClick={() => showRulePopup(ruleEntry)}>
            {choice.label}
          </button>
        ) : (
          <span className={styles.label}>{choice.label}</span>
        )}
        {counter && <span className={styles.counter}>{counter}</span>}
        {from && <span className={styles.from} data-entries>{from}</span>}
      </div>}
      {choice.note && <div className={styles.hint}>{choice.note}</div>}
      {choice.pool.type === 'feat' ? (
        <FeatChoice choice={choice} entry={entry} picks={picks} onChange={onChange} db={db} owned={owned} character={character} spellsOwned={spellsOwned} whatIf={whatIf} />
      ) : choice.pool.type === 'optionalfeature' ? (
        <OptionalFeatureChoice choice={choice} entry={entry} picks={picks} onChange={onChange} db={db} owned={owned} character={character} spellsOwned={spellsOwned} whatIf={whatIf} />
      ) : choice.pool.type === 'featureoption' && choice.pool.options.every((o) => !o.entries?.length) ? (
        <PillsChoice choice={choice} picks={picks} onChange={onChange} db={db} />
      ) : choice.pool.type === 'featureoption' ? (
        <FeatureOptionChoice choice={choice} picks={picks} onChange={onChange} />
      ) : choice.pool.type === 'ability' ? (
        <AbilityChoice choice={choice} entry={entry} picks={picks} onChange={onChange} character={character} db={db} />
      ) : choice.pool.type === 'spellAbility' || choice.pool.type === 'size' || choice.pool.type === 'spellSet' ? (
        <SelectChoice choice={choice} picks={picks} onChange={onChange} character={character} db={db} />
      ) : choice.pool.type === 'spell' ? (
        <SpellChoice character={character} choice={choice} picks={picks} onChange={onChange} db={db} siblingPicks={siblingSpellPicks} spellsOwned={spellsOwned} />
      ) : choice.pool.type === 'plan' ? (
        <PlanChoice choice={choice} picks={picks} onChange={onChange} db={db} character={character} />
      ) : PILL_KINDS.has(choice.kind) ? (
        <PillsChoice choice={choice} picks={picks} onChange={onChange} db={db} />
      ) : choice.pool.type === 'any' && Array.isArray(choice.pool.of) ? (
        <MixedChoice choice={choice} picks={picks} onChange={onChange} db={db} owned={owned} character={character} whatIf={whatIf} />
      ) : (
        <TagChoice choice={choice} picks={picks} onChange={onChange} db={db} owned={owned} character={character} whatIf={whatIf} />
      )}
    </div>
  );
}

/** O rótulo do que se adiciona. */
const ADD_LABEL = { expertise: 'skill', weaponProf: 'weapon', cantripTarget: 'cantrip' };

/** A entity de um tipo, com o bônus desta ficha nas perícias. */
function entityFor(kind, character, db) {
  return SKILL_LIKE.has(kind) ? makeSkillEntity(derivedOf(character, db), kind === 'expertise') : ADD_ENTITY[kind];
}

/** Escolha pelo SelectorPanel: as escolhidas e o encaixe do que falta. */
function TagChoice({ choice, picks, onChange, db, owned, character, whatIf }) {
  const kind = choice.kind;
  const entity = useMemo(() => entityFor(kind, character, db), [kind, character, db]);
  const skillLike = SKILL_LIKE.has(kind);
  const allowed =
    choice.pool.type === 'list'
      ? new Set(choice.pool.options.map((o) => String(o.value).toLowerCase()))
      : null;
  const valueOf = (raw) => (skillLike ? skillCode(raw.name) : raw.name);
  const labelOf = (v) => (skillLike ? (SKILL_LABEL[v] ?? v) : v);
  const all = useMemo(() => entity?.list(db) ?? [], [entity, db]);

  const nextOf = (raw, swap) => {
    const value = valueOf(raw);
    if (picks.includes(value)) return null;
    if (swap != null) return { kind, picks: picks.map((p) => (p === swap ? value : p)) };
    return picks.length < choice.count ? { kind, picks: [...picks, value] } : null;
  };
  const put = (raw, { swap }) => {
    const next = nextOf(raw, swap);
    if (next) onChange(next);
    return !!next;
  };
  const excluded = (raw) => {
    const v = valueOf(raw);
    if (allowed && !allowed.has(String(v).toLowerCase())) return true;
    if (picks.includes(v)) return true;
    if (kind === 'tool' && choice.pool.category && choice.pool.category.length) {
      const cats = Array.isArray(choice.pool.category) ? choice.pool.category : [choice.pool.category];
      if (!cats.includes(String(raw.type ?? '').split('|')[0])) return true;
    }
    if ((kind === 'weaponProf' || kind === 'weapon') && !weaponFilterAllows(choice.pool.weaponFilter, raw)) return true;
    return isOwned(owned, kind, v);
  };

  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map((v) => ({ key: v, label: labelOf(v), kind, entity, raw: all.find((r) => valueOf(r) === v) ?? null }))}
      adders={entity ? [{ key: kind, label: `Add ${ADD_LABEL[kind] ?? kind}`, entity, exclude: excluded }] : []}
      onPick={put}
      change={skillLike ? (raw, { swap }) => changeLines(character, whatIf(nextOf(raw, swap) ?? { kind, picks }), db) : null}
      onRemove={(value) => onChange({ kind, picks: picks.filter((p) => p !== value) })}
    />
  );
}

/** Escolha de optional features (invocations, metamagic...), recursiva nas sub-escolhas. */
function OptionalFeatureChoice({ choice, entry, picks, onChange, db, owned, character, spellsOwned, whatIf }) {
  const ctx = useMemo(() => (character ? prereqContext(character, { db }) : null), [character, db]);
  const entity = useMemo(() => makeOptionalFeatureEntity(choice.pool.featureType, choice.label, ctx), [choice.pool.featureType, choice.label, ctx]);

  const nameOf = (id) => id.split('|')[0];
  const repeatable = (id) => isRepeatableOption(resolveOptionalFeature(db, id));
  const keys = picks.map((_, i) => subKeyOf(picks, i));
  /** Grava os picks novos, cada um com o `sub` da posição de onde veio (`from`, -1 para o novo). */
  const written = (next, from) => {
    const old = entry?.sub ?? {};
    const sub = {};
    next.forEach((id, i) => {
      const bag = from[i] >= 0 ? old[keys[from[i]]] : null;
      if (bag) sub[subKeyOf(next, i)] = bag;
    });
    return { kind: 'optionalfeature', picks: next, ...(Object.keys(sub).length ? { sub } : {}) };
  };
  const positions = picks.map((_, i) => i);
  const remove = (key) => {
    const index = keys.indexOf(key);
    if (index < 0) return;
    onChange(written(picks.filter((_, i) => i !== index), positions.filter((i) => i !== index)));
  };
  /** A escolha com esta opção dentro, ou null se ela não cabe. */
  const nextOf = (raw, swap) => {
    const id = `${raw.name}|${raw.source}`;
    if (picks.includes(id) && !repeatable(id)) return null;
    const index = swap != null ? keys.indexOf(swap) : -1;
    if (index >= 0) return written(picks.map((p, i) => (i === index ? id : p)), positions.map((i) => (i === index ? -1 : i)));
    return picks.length < choice.count ? written([...picks, id], [...positions, -1]) : null;
  };
  const put = async (raw, { swap }) => {
    const next = nextOf(raw, swap);
    if (!next) return false;
    if (ctx) {
      const status = prereqStatus(raw, ctx);
      if ((status === 'bad' || status === 'unknown') && !(await confirmPrereq(raw, status))) return false;
    }
    onChange(next);
    return true;
  };
  const withSub = (key, subBag) => ({ kind: 'optionalfeature', picks, sub: { ...(entry?.sub ?? {}), [key]: subBag } });
  const level = character ? totalLevel(character) : Infinity;
  /** As escolhas que uma opção abre, { inner, done }: moram dentro do cartão dela. */
  const innerOf = (id, i) => {
    const key = keys[i];
    const raw = resolveOptionalFeature(db, id);
    const taken = keys.filter((k, j) => j !== i && picks[j] === id).flatMap((k) => entry?.sub?.[k]?.cantripTarget?.picks ?? []);
    const choices = raw ? withTargetOptions(parseChoices(raw, { level, bag: entry?.sub?.[key] ?? null }), { character, db, taken }) : [];
    if (!choices.length) return {};
    const inner = (
      <ChoiceList
        choices={choices}
        bag={entry?.sub?.[key] ?? {}}
        db={db}
        owned={owned}
        character={character}
       
        spellsOwned={spellsOwned}
        onChange={(subBag) => onChange(withSub(key, subBag))}
        whatIf={(subBag) => whatIf(withSub(key, subBag))}
      />
    );
    return { inner, done: choicesComplete(choices, entry?.sub?.[key] ?? {}, db, level) };
  };

  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map((id, i) => ({ key: keys[i], label: nameOf(id), kind: 'optionalfeature', entity, raw: resolveOptionalFeature(db, id) ?? null, ...innerOf(id, i) }))}
      adders={[{
        key: 'optionalfeature',
        label: `Add ${optionNoun(choice.label)}`,
        entity,
        locked: ctx ? (raw) => prereqStatus(raw, ctx) === 'bad' : null,
        exclude: (raw) => picks.includes(`${raw.name}|${raw.source}`) && !isRepeatableOption(raw),
      }]}
      onPick={put}
      change={(raw, { swap }) => changeLines(character, whatIf(nextOf(raw, swap) ?? entry), db)}
      onRemove={remove}
    />
  );
}

/** Escolha de sub-feature: cards selecionáveis até `count`. */
function FeatureOptionChoice({ choice, picks, onChange }) {
  const lean = useLean();
  const toggle = (value) => {
    if (picks.includes(value)) {
      onChange({ kind: 'featureoption', picks: picks.filter((p) => p !== value) });
    } else if (picks.length < choice.count) {
      onChange({ kind: 'featureoption', picks: [...picks, value] });
    } else if (choice.count === 1) {
      onChange({ kind: 'featureoption', picks: [value] });
    }
  };

  const complete = picks.length >= choice.count;

  if (lean) {
    const rows = choice.pool.options.map((o) => ({ key: o.value, name: o.label, line: lineOfPick(o.label) ?? flatText(o.entries), icon: featureIcon(o.label, flatText(o.entries)), on: picks.includes(o.value), about: o.entries?.length ? () => showRulePopup({ name: o.label, entries: o.entries }) : null }));
    return <LeanOptions choice={choice} rows={rows} left={choice.count - picks.length} onToggle={toggle} />;
  }

  return (
    <div className={styles.optionCards}>
      {choice.pool.options.map((opt) => {
        const selected = picks.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            className={selected ? `${styles.optionCard} ${styles.optionCardSel}` : styles.optionCard}
            onClick={() => toggle(opt.value)}
            aria-pressed={selected}
          >
            <span className={styles.optionName}>{opt.label}</span>
            {(!complete || selected) && (
              <span className={styles.optionDesc}>
                <EntryContent entries={opt.entries} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** As opções fixas como cartões do guia, com a sugestão da classe. */
function LeanOptions({ choice, rows, left = 0, best = null, onToggle }) {
  const lean = useLean();
  const names = suggestedNames(choice.kind, lean.classId);
  const pick = best ? rows.find((r) => r.key === best) : [...rows].sort((a, b) => rank(names, a.name) - rank(names, b.name))[0];
  useOffer(pick && (best || rank(names, pick.name) < names.length) ? { names: [pick.name], why: pick.line, run: pick.on ? null : () => onToggle(pick.key) } : null);
  return <OptionCards rows={rows} label={choice.label} missing={left > 0} onToggle={onToggle} />;
}

const rank = (names, name) => (names.includes(name) ? names.indexOf(name) : names.length);

/** Os atributos do guia: um toque dá o bônus maior, dois dividem. */
function LeanAbilities({ alts, picks, set, derived, character }) {
  const from = [...new Set(alts.flatMap((a) => a.from))];
  const most = Math.max(...alts.map((a) => a.count));
  const mine = picks.map((p) => p.ability);
  const [full, setFull] = useState(false);
  const put = (list) => {
    const at = alts.findIndex((a) => a.count === list.length && list.every((x) => a.from.includes(x)));
    const alt = at >= 0 ? at : alts.findIndex((a) => a.count === most);
    set({ kind: 'ability', alt, picks: list.map((ability) => ({ ability, amount: alts[alt].amount })) });
  };
  const toggle = (a) => {
    setFull(false);
    if (mine.includes(a)) return put(mine.filter((x) => x !== a));
    if (mine.length < most) return put([...mine, a]);
    if (most === 1) return put([a]);
    return setFull(true);
  };
  const best = [...from].sort((x, y) => (character?.scores?.[y] ?? 0) - (character?.scores?.[x] ?? 0))[0];
  const rows = from.map((a) => {
    const got = picks.find((p) => p.ability === a);
    return { key: a, name: ABILITY_FULL[a], icon: ABILITY_ICON[a], line: got ? `+${got.amount} from this` : 'Tap to raise it', on: !!got, value: abilityValue(derived, a), about: () => showAbility(a) };
  });
  const least = Math.min(...alts.map((a) => a.count));
  useOffer({ names: [ABILITY_FULL[best]], why: 'It is your highest score of these, and most of what you do uses it.', run: least === 1 && !(mine.length === 1 && mine[0] === best) ? () => put([best]) : null });
  const split = alts.length > 1 ? 'One tap raises one score a lot. Two taps raise two a little.' : `Pick ${most}.`;
  return (
    <OptionCards rows={rows} label="Abilities" missing={!alts.some((a) => a.count === mine.length)} onToggle={toggle} note={full ? `That is all ${most}. Tap one of yours to let it go.` : split} />
  );
}

/** O texto de uma opção sem entity: o dela, ou a regra do tipo da escolha. */
function aboutOption(choice, option, db) {
  const entry = option.entries?.length ? { name: option.label, entries: option.entries } : kindRuleEntry(db, choice.kind) ?? kindRuleEntry(db, choice.pool.type);
  return entry ? () => showRulePopup(entry) : null;
}

/** A nota e o modificador, à direita do cartão. */
const abilityValue = (derived, a) => (derived?.scores?.[a] == null ? null : <>{derived.scores[a]}<small>{formatBonus(derived.modifiers?.[a] ?? 0)}</small></>);

/** Completa os atributos de um ASI pelas notas mais altas do personagem, sem repetir. */
function fillAbilities(picks, spec, scores) {
  const next = picks.slice(0, spec.count);
  const used = new Set(next.map((p) => p.ability));
  const ranked = [...spec.from].sort((x, y) => (scores?.[y] ?? 0) - (scores?.[x] ?? 0));
  for (const ability of ranked) {
    if (next.length >= spec.count) break;
    if (!used.has(ability)) {
      next.push({ ability, amount: spec.amount });
      used.add(ability);
    }
  }
  return next;
}

/** O valor padrão de uma escolha obrigatória: o atributo de nota mais alta, o tamanho Medium, ou a primeira opção. */
function defaultOption(choice, scores) {
  const options = (choice.pool.options ?? []).map((o) => o.value);
  if (!options.length) return null;
  if (choice.pool.type === 'size') return options.includes('M') ? 'M' : options[0];
  if (choice.pool.type === 'spellAbility') return [...options].sort((x, y) => (scores?.[y] ?? 0) - (scores?.[x] ?? 0))[0];
  return options[0];
}

/** O ASI embutido num talento. */
function AbilityChoice({ choice, entry, picks, onChange, character, db }) {
  const alts = choice.pool.alternatives;
  const alt = entry?.alt ?? (alts.length === 1 ? 0 : null);
  const spec = alt != null ? alts[alt] : null;
  const lean = useLean();

  useEffect(() => {
    const a = alt ?? 0;
    const s = alts[a];
    if (!s || (alt != null && (picks.length >= s.count || (lean && entry)))) return;
    onChange({ kind: 'ability', alt: a, picks: fillAbilities(picks, s, character?.scores) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alt, picks.length]);

  const altLabel = (a) => `+${a.amount} to ${a.count === 1 ? 'one' : a.count === 2 ? 'two' : a.count} ${a.count === 1 ? 'ability' : 'abilities'}`;
  const setAlt = (i) => onChange({ kind: 'ability', alt: i, picks: fillAbilities([], alts[i], character?.scores) });
  const setAbility = (slot, ability) => {
    const next = picks.slice(0, spec.count);
    next[slot] = ability ? { ability, amount: spec.amount } : null;
    onChange({ kind: 'ability', alt, picks: next.filter(Boolean) });
  };
  const used = new Set(picks.map((p) => p.ability));
  const totals = picks.map((p) => abilityLine(derivedOf(character, db), p.ability)).filter(Boolean);
  if (lean) return <LeanAbilities alts={alts} picks={picks} set={onChange} derived={derivedOf(character, db)} character={character} />;

  return (
    <div className={styles.abilityChoice}>
      {alts.length > 1 && (
        <SegmentedControl
          block
          ariaLabel="How the boosts split"
          value={alt}
          options={alts.map((a, i) => [i, altLabel(a)])}
          onChange={setAlt}
        />
      )}
      {spec && (
        <div className={styles.abilityRows}>
          {Array.from({ length: spec.count }).map((_, i) => {
            const current = picks[i]?.ability ?? '';
            return (
              <div className={styles.abilityRow} key={i}>
                <span className={styles.abilityAmount}>+{spec.amount}</span>
                <ChoiceChips
                  clearable={false}
                  ariaLabel="Ability"
                  value={current}
                  onChange={(v) => setAbility(i, v)}
                  options={spec.from.map((a) => ({ value: a, label: ABILITY_FULL[a] ?? a, disabled: used.has(a) && a !== current }))}
                />
              </div>
            );
          })}
        </div>
      )}
      {totals.length > 0 && <p className={styles.hint}>With this: {totals.join(', ')}.</p>}
    </div>
  );
}

/** "Dexterity 17 (+3)", pela ficha. */
function abilityLine(derived, ability) {
  const score = derived?.scores?.[ability];
  if (score == null) return null;
  const mod = derived.modifiers?.[ability] ?? 0;
  return `${ABILITY_FULL[ability] ?? ability} ${score} (${mod < 0 ? mod : `+${mod}`})`;
}

/** O contexto de um valor escolhido: { text, better }, a nota do atributo de conjuração e o atributo que tem uma maior. */
function selectHint(choice, current, derived) {
  if (choice.pool.type !== 'spellAbility' || !current) return null;
  const line = abilityLine(derived, current);
  if (!line) return null;
  const mods = derived.modifiers ?? {};
  const best = (choice.pool.options ?? []).map((o) => o.value).sort((a, b) => (mods[b] ?? 0) - (mods[a] ?? 0))[0];
  const higher = (mods[best] ?? 0) > (mods[current] ?? 0);
  return {
    text: `These spells use it to attack and to be resisted. ${line}${higher ? `, and your ${abilityLine(derived, best)} is higher` : ', your highest of these'}.`,
    better: higher ? best : null,
  };
}

/** Um valor num select (atributo de conjuração, tamanho). */
function SelectChoice({ choice, picks, onChange, character, db }) {
  const current = picks[0] ?? '';
  const lean = useLean();
  useEffect(() => {
    const value = current ? null : defaultOption(choice, character?.scores);
    if (value) onChange({ kind: choice.kind, picks: [value] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);
  const placeholder =
    choice.pool.type === 'size' ? 'Choose size…'
    : choice.pool.type === 'spellSet' ? 'Choose spell list…'
    : 'Choose ability…';
  const set = (v) => onChange(v ? { kind: choice.kind, picks: [v] } : null);
  const derived = derivedOf(character, db);
  const hint = selectHint(choice, current, derived);
  if (lean) {
    const spell = choice.pool.type === 'spellAbility';
    const rows = choice.pool.options.map((o) => ({
      key: o.value,
      name: o.label,
      on: o.value === current,
      icon: spell ? ABILITY_ICON[o.value] ?? 'proficiency' : choice.pool.type === 'size' ? 'person' : featureIcon(o.label, ''),
      line: spell ? 'Your attack and save numbers use it.' : choice.pool.type === 'size' ? SIZE_LINE[o.value] : lineOfPick(o.label),
      value: spell ? abilityValue(derived, o.value) : null,
      about: spell ? () => showAbility(o.value) : aboutOption(choice, o, db),
    }));
    const best = spell ? [...rows].sort((a, b) => (derived?.modifiers?.[b.key] ?? 0) - (derived?.modifiers?.[a.key] ?? 0))[0]?.key : choice.pool.type === 'size' ? 'M' : null;
    return <LeanOptions choice={choice} rows={rows} best={rows.some((r) => r.key === best) ? best : null} onToggle={(v) => v !== current && set(v)} />;
  }
  return (
    <div className={styles.abilityRows}>
      <div className={styles.abilityRow}>
        <ChoiceChips clearable={false} ariaLabel={placeholder.replace(/…$/, '')} value={current} onChange={set} options={choice.pool.options} />
      </div>
      {hint && <p className={styles.hint}>{hint.text}</p>}
      {hint?.better && <Button size="sm" className={styles.better} onClick={() => set(hint.better)}>Use {ABILITY_FULL[hint.better]}</Button>}
    </div>
  );
}

const PILL_KINDS = new Set(['resist', 'immune', 'vulnerable', 'save', 'damageType']);

const ABILITY_ICON = { str: 'abilityStr', dex: 'abilityDex', con: 'abilityCon', int: 'abilityInt', wis: 'abilityWis', cha: 'abilityCha' };
const SIZE_LINE = { S: 'Two to four feet. You fit where the others do not.', M: 'Four to seven feet. You look most people in the eye.' };

const DAMAGE_KINDS = new Set(['resist', 'immune', 'vulnerable', 'damageType']);

/** Lista curta sem entity, em pills de toggle. */
function PillsChoice({ choice, picks, onChange, db }) {
  const labelOf = (v) => choice.pool.options.find((o) => o.value === v)?.label ?? v;
  const toggle = (value) => {
    if (picks.includes(value)) {
      onChange({ kind: choice.kind, picks: picks.filter((p) => p !== value) });
    } else if (picks.length < choice.count) {
      onChange({ kind: choice.kind, picks: [...picks, value] });
    } else if (choice.count === 1) {
      onChange({ kind: choice.kind, picks: [value] });
    }
  };
  const examples = DAMAGE_KINDS.has(choice.kind) || choice.kind === 'featureoption' ? damageExamples(db) : {};
  const about = picks.map((v) => (examples[String(v).toLowerCase()] ? `${labelOf(v)}: ${examples[String(v).toLowerCase()]}` : null)).filter(Boolean);
  return (
    <>
      <div className={styles.pillsWrap}>
        {choice.pool.options.map((opt) => {
          const selected = picks.includes(opt.value);
          return (
            <Chip key={opt.value} active={selected} onClick={() => toggle(opt.value)}>
              {opt.label}
            </Chip>
          );
        })}
      </div>
      {about.length > 0 && <p className={styles.hint}>{about.join('. ')}.</p>}
    </>
  );
}

/** Os planos do Replicate Magic Item: itens concretos pelo seletor de itens. */
function PlanChoice({ choice, picks, onChange, db, character }) {
  const all = useMemo(() => itemEntity.list(db), [db]);
  const put = (raw, { swap }) => {
    const id = itemEntity.idOf(raw);
    if (picks.includes(id)) return false;
    if (swap != null) onChange({ kind: 'plan', picks: picks.map((p) => (p === swap ? id : p)) });
    else if (picks.length < choice.count) onChange({ kind: 'plan', picks: [...picks, id] });
    else return false;
    return true;
  };
  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map((id) => ({ key: id, label: id.split('|')[0], kind: 'plan', entity: itemEntity, raw: all.find((r) => itemEntity.idOf(r) === id) ?? null }))}
      adders={[{ key: 'plan', label: 'Add plan', heading: 'Choose Plan', entity: itemEntity, exclude: (raw) => picks.includes(itemEntity.idOf(raw)) || !planAllows(choice.pool, raw) }]}
      onPick={put}
      onRemove={(id) => onChange({ kind: 'plan', picks: picks.filter((p) => p !== id) })}
    />
  );
}

/** A classe das magias que a escolha aceita, para a sugestão do guia. */
const suggestClass = (pool) => /class=([a-z]+)/i.exec(pool?.filter ?? '')?.[1]?.toLowerCase() ?? null;

/** Escolha de magia de um `additionalSpells`. */
function SpellChoice({ choice, picks, onChange, db, siblingPicks, spellsOwned, character }) {
  const entity = useMemo(() => makeSpellEntity(db, { preparedElsewhere: spellsOwned }), [db, spellsOwned]);
  const eligible = useMemo(() => spellChoosePredicate(choice.pool, db), [choice.pool, db]);
  const all = useMemo(() => entity.list(db), [entity, db]);

  const rawOf = (id) => {
    const [name, source] = id.split('|');
    return all.find((s) => s.name === name && (!source || s.source === source)) ?? null;
  };
  const put = async (raw, { swap }) => {
    const id = `${raw.name}|${raw.source}`;
    if (picks.includes(id) || siblingPicks?.has(id)) return false;
    if (swap == null && picks.length >= choice.count) return false;
    const from = spellsOwned?.get(raw.name.toLowerCase());
    if (from) {
      const ok = await confirm({
        title: 'Add this spell?',
        message: `You already have ${raw.name} from ${from}. Add it anyway?`,
        confirmLabel: 'Add anyway',
      });
      if (!ok) return false;
    }
    onChange({ kind: 'spell', picks: swap != null ? picks.map((p) => (p === swap ? id : p)) : [...picks, id] });
    return true;
  };

  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map((id) => ({ key: id, label: id.split('|')[0], kind: 'spell', entity, raw: rawOf(id) }))}
      adders={[{
        key: 'spell',
        label: 'Add spell',
        entity,
        classId: suggestClass(choice.pool),
        initialFilterState: (spellsOwned?.size ?? 0) > 0 ? { owned: { yes: 'exclude' } } : undefined,
        exclude: (raw) => {
          const id = `${raw.name}|${raw.source}`;
          return !eligible(raw) || picks.includes(id) || (siblingPicks?.has(id) ?? false);
        },
      }]}
      onPick={put}
      onRemove={(id) => onChange({ kind: 'spell', picks: picks.filter((p) => p !== id) })}
    />
  );
}

/** Pool misto: um encaixe por tipo, com o orçamento comum. */
function MixedChoice({ choice, picks, onChange, db, owned, character, whatIf }) {
  const entities = useMemo(() => Object.fromEntries(choice.pool.of.map((k) => [k, entityFor(k, character, db)])), [choice.pool.of, character, db]);
  const valueOf = (kind, raw) => (kind === 'skill' ? skillCode(raw.name) : raw.name);
  const labelFor = (p) => (p.kind === 'skill' ? (SKILL_LABEL[p.value] ?? p.value) : p.value);
  const nextOf = (raw, { adder, swap }) => {
    const value = valueOf(adder, raw);
    if (picks.some((p) => p.value === value)) return null;
    const pick = { kind: adder, value };
    if (swap != null) return { kind: choice.kind, picks: picks.map((p) => (p.value === swap ? pick : p)) };
    return picks.length < choice.count ? { kind: choice.kind, picks: [...picks, pick] } : null;
  };
  const put = (raw, how) => {
    const next = nextOf(raw, how);
    if (next) onChange(next);
    return !!next;
  };

  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map((p) => {
        const entity = entities[p.kind] ?? ADD_ENTITY[p.kind];
        return { key: p.value, label: labelFor(p), kind: p.kind, adder: p.kind, entity, raw: entity?.list(db).find((r) => valueOf(p.kind, r) === p.value) ?? null };
      })}
      adders={choice.pool.of.filter((k) => entities[k]).map((kind) => ({
        key: kind,
        label: `Add ${kind}`,
        entity: entities[kind],
        exclude: (raw) => {
          const v = valueOf(kind, raw);
          const from = choice.fromByKind?.[kind];
          if (from && !from.includes(v)) return true;
          return picks.some((p) => p.value === v) || isOwned(owned, kind, v);
        },
      }))}
      onPick={put}
      change={(raw, how) => (how.adder === 'skill' ? changeLines(character, whatIf(nextOf(raw, how) ?? { kind: choice.kind, picks }), db) : [])}
      onRemove={(value) => onChange({ kind: choice.kind, picks: picks.filter((p) => p.value !== value) })}
    />
  );
}

/** Escolha de talento, recursiva nas sub-escolhas dele. */
function FeatChoice({ choice, entry, picks, onChange, db, owned, character, spellsOwned, whatIf }) {
  const cats = choice.pool.category ?? ['O'];
  const extraCats = choice.pool.extraCategories ?? [];
  const granted = cats.some((c) => c.startsWith('FS')) ? ['Fighting Style'] : [];
  const ctx = character ? prereqContext(character, { db, grantedFeatures: granted }) : null;
  const featEntity = makeFeatEntity(
    [...cats, ...extraCats],
    FEAT_CATEGORY_TITLE[cats[0]] ?? 'Feat',
    ctx,
    choice.pool.only ?? null,
    { categoryFilter: extraCats.length > 0 },
  );
  const level = character ? totalLevel(character) : Infinity;
  const idOf = (raw) => `${raw.name}|${raw.source}`;

  const withPicks = (next) => {
    const sub = Object.fromEntries(Object.entries(entry?.sub ?? {}).filter(([id]) => next.includes(id)));
    return { kind: 'feat', picks: next, sub };
  };
  const withSub = (featId, subBag) => ({ kind: 'feat', picks, sub: { ...(entry?.sub ?? {}), [featId]: subBag } });
  const nextOf = (raw, swap) => {
    const id = idOf(raw);
    if (picks.includes(id)) return null;
    if (swap != null) return withPicks(picks.map((p) => (p === swap ? id : p)));
    return picks.length < choice.count ? withPicks([...picks, id]) : null;
  };
  const put = async (raw, { swap }) => {
    const next = nextOf(raw, swap);
    if (!next) return false;
    const status = ctx ? prereqStatus(raw, ctx) : 'ok';
    if ((status === 'bad' || status === 'unknown') && !(await confirmPrereq(raw, status))) return false;
    onChange(next);
    return true;
  };
  const itemOf = (featId) => {
    const raw = resolveFeat(db, featId) ?? null;
    const bag = entry?.sub?.[featId] ?? {};
    const inside = raw ? [...parseChoices(raw, { level, bag }), ...(hasFreeLegacyBonus(raw) ? [LEGACY_ABILITY_CHOICE] : [])] : [];
    return {
      key: featId,
      label: featId.split('|')[0],
      kind: 'feat',
      entity: featEntity,
      raw,
      done: choicesComplete(inside, bag, db, level),
      inner: inside.length || followsSlots(raw) ? (
        <div className={styles.list}>
          <ChoiceList
            choices={inside}
            bag={bag}
            db={db}
            owned={owned}
            character={character}
            spellsOwned={spellsOwned}
            onChange={(subBag) => onChange(withSub(featId, subBag))}
            whatIf={(subBag) => whatIf(withSub(featId, subBag))}
          />
          <CastingClass raw={raw} bag={bag} character={character} db={db} onChange={(subBag) => onChange(withSub(featId, subBag))} />
        </div>
      ) : null,
    };
  };

  return (
    <PickSet
      choiceId={choice.id}
      db={db}
      character={character}
      count={choice.count}
      items={picks.map(itemOf)}
      adders={[{
        key: 'feat',
        label: 'Add feat',
        entity: featEntity,
        initialFilterState: extraCats.length > 0 ? { category: Object.fromEntries(cats.map((c) => [c, 'include'])) } : undefined,
        locked: ctx ? (raw) => prereqStatus(raw, ctx) === 'bad' : null,
        exclude: (raw) => picks.includes(idOf(raw)) || (!raw.repeatable && (owned?.feats?.has(idOf(raw)) ?? false)),
      }]}
      onPick={put}
      change={(raw, { swap }) => changeLines(character, whatIf(nextOf(raw, swap) ?? entry), db)}
      onRemove={(id) => onChange(withPicks(picks.filter((p) => p !== id)))}
    />
  );
}
