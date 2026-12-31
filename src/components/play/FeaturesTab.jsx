// =============================================================================
// FeaturesTab: as features do play mode, agrupadas por tipo
// =============================================================================
// O QUE FAZ
//   A aba "Features" do play mode (resposta P3), no desenho das abas Spells e Inventory. Abre no que dá para usar agora, pelo gasto do turno; as outras vistas são o que volta num
//   descanso, o que está sempre valendo (em cartões) e "By source", a lista inteira: a busca com o alternador Active | Passive e as seções
//   recolhíveis (a classe, a
//   subclasse, as invocações, a espécie, o talento de origem, os talentos). Cada
//   feature mostra o nível, os custos das suas activities e o pool com o que sobra;
//   o botão USA a feature (e pergunta qual activity quando há mais de uma). Tocar no
//   nome abre o texto dela.
//
//   No alto, os botões de origem, os das magias: All, cada classe (com a subclasse), a espécie e os talentos; valem em todas as vistas.
//
// FUNÇÕES
//   costLabel(activation): o rótulo curto de um custo de activity; os tipos são os de
//     `activityActivationTypes` do dnd5e (o "shortRest" do Arcane Recovery saía cru).
//   showFeatureText(feature, onLog): o texto da feature num diálogo, com "Log to
//     history".
//   FeatureRow(props): uma linha (`says`: com a frase do que ela faz; `under`: o gasto que a seção já diz); os botões dela (`buttons`) também vão no rodapé da prévia (`preview`), para
//     usar sem fechar o texto.
//   FeaturesTab(props): a aba; `poolsOf(f)` são os pools da linha, `spentOf(f)` diz se todos acabaram.
//   Panel(props): uma seção que recolhe. SourceView(props): a vista por fonte.
//
// DECISÕES E ARMADILHAS
//   - Cada linha tem o desenho do que a feature faz (FeatureMark), no lugar do emblema da escola nas magias.
//   - A vista fica lembrada no aparelho (settingsStore.featuresView). A busca vale para a vista aberta e oferece "By source", que tem tudo.
//   - O que está sempre valendo não tem botão: cartões com o texto na frente (TraitCard), que só abrem quando ele não cabe.
//   - "After rest" agrupa pelo que devolve o uso (o texto de recoveryText); o Use ali continua, com a pergunta de sempre.
//   - O "Use" do pool sozinho ("Spend one ...") fica aceso com o pool vazio: o `logFeature` do Play.jsx pergunta
//     "Use it anyway?" e o evento marca o que faltou, como os outros caminhos.
//   - A CD de um traço de espécie que o texto deixa o jogador escolher o atributo (`feature.dc`)
//     vai como etiqueta "Save DC" na linha.
//   - O "Use" do Pact of the Blade abre o vínculo (vincular uma arma mágica, conjurar uma ou desfazer;
//     `onPact`, engine/playPact.js): um botão só, no lugar das activities. A feature
//     de arma sem activity (Blessing of the Forge, Hex Warrior) ganha "Use" que marca a arma (`onWeapon`).
//   - O pool vai para a linha pelo NOME do item; quando duas features têm o mesmo nome (a
//     "Channel Divinity" do paladino e a guarda-chuva da subclasse antiga), só a do
//     identificador do pool o mostra.
//   - O que se aprende no descanso longo (`onLearn`, engine/restLearn: o Trance) ganha "Choose" ou "Change" e diz o que vale agora.
//   - O Replicate Magic Item ganha "Create" (`onReplicate`, só com planos conhecidos): escolhe os itens dos planos e
//     os põe no inventário (engine/playInventory.replicateEvent).
//   - A feature que invoca um companheiro (Steel Defender, Primal Companion, Summon
//     Wildfire Spirit; CLASS_SUMMONS em engine/playSummons.js) ganha "Summon".
//   - O Wild Shape ganha "Transform": as formas conhecidas da ficha.
//   - O custo e a recuperação são a Tag, o custo no tom do gasto, o mesmo
//     da aba Actions e dos botões de combate.
//   - USAR é o botão; o pool sem activity (o uso que só a prosa declara)
//     ganha "Use", que gasta um. Tocar nas bolinhas abre o ajuste à mão (tirar ou pôr,
//     o que o mestre tira ou dá, `onResource`): o "sem ajuste"
//     caiu. O engano se desfaz no histórico.
//   - A ação com RECUPERAÇÃO ESPECIAL (Arcane Recovery, Natural Recovery, Font of
//     Magic, engine/playUse) troca o botão pelo "Choose": a escolha dos slots não
//     cabe numa activity.
//   - O custo do turno vem das activities E do texto (`turnCostsOf`): a
//     feature que só a prosa diz que gasta uma ação, bônus ou reação ganha a etiqueta
//     e um "Use" que a leva ao histórico (`onLog`), marcando o gasto do turno. O mesmo
//     "Use" vale para a de gatilho sem custo (Frenzy, Divine Strike). O
//     detalhe de TODA feature tem "Log to history" (a do dado rolado na mesa, a que o
//     app não automatiza). O "Use" do pool sem activity vai pelo mesmo caminho e
//     gasta um.
//   - A feature do registro curado (engine/playFeatureRolls) é ativa: a de
//     extra na rolagem ganha a Tag "In damage rolls" ou "In d20 rolls" (o extra aparece
//     no diálogo da rolagem, para ligar); a de efeito ou de gasto (Reckless Attack,
//     Stunning Strike) usa pelo "Use".
//   - As ações básicas do XPHB não aparecem aqui: moram na aba Actions.
//   - Um pool que nenhuma feature da lista reclama (não deveria haver) aparece numa
//     seção "Resources" no topo, para nunca sumir em silêncio.
//   - O alternador Active | Passive fica na linha da busca e começa em Active:
//    ativa é o que `isActiveFeature` diz (activity, pool, custo do turno,
//     gatilho da prosa) mais o que tem Summon ou Transform. A busca sem resultado no
//     lado escolhido diz quantas batem no outro e troca com um toque. Os pools órfãos só
//     aparecem em Active e em "All". As sub-abas Class, Subclass, Species e Feats que havia aqui saíram: os botões de origem
//     fazem isso em toda vista, e a subclasse segue numa seção própria.
//   - A sub-aba, o alternador e as seções recolhidas são só desta tela.
// -----------------------------------------------------------------------------

import Pips from '../common/Pips';
import TabBar from '../common/TabBar';
import TabPanel from '../common/TabPanel';
import SearchField from '../common/SearchField';
import { Fragment, useState } from 'react';
import { featureCosts, featureSources, isActiveFeature } from '../../engine/playFeatures';
import { remainingOf } from '../../engine/playState';
import { recoveryText } from '../../engine/playCatalog';
import { specialRecovery } from '../../engine/playUse';
import { ask } from '../common/dialog';
import { showFeatureText } from './featureText';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import Button from '../common/Button';
import Tag from '../common/Tag';
import CostMark from '../common/CostMark';
import FeatureMark from '../common/FeatureMark';
import TraitCard from '../common/TraitCard';
import { optionBlurb } from '../../selector/blurb';
import useSettingsStore from '../../store/settingsStore';
import SegmentedControl from '../common/SegmentedControl';
import { TUT } from '../../tutorial/anchors';
import { isSummonFeature } from '../../engine/playSummons';
import { featureRollOf } from '../../engine/playFeatureRolls';
import { weaponRuleOf } from '../../engine/playWeapons';
import { transformRuleOf } from '../../engine/playForms';
import { learnedNow, restProficiencies } from '../../engine/restLearn';
import { SKILL_LABEL } from '../builder/labels';
import { ALL, originTabs } from '../builder/originIcon';
import styles from '../builder/SpellbookTab.module.css';
import play from './PlayTabs.module.css';

const COST_LABELS = {
  action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction', minute: 'Minute', hour: 'Hour', day: 'Day', special: 'Special',
  shortRest: 'Short Rest', longRest: 'Long Rest', encounter: 'Encounter', turnStart: 'Turn Start', turnEnd: 'Turn End',
  legendary: 'Legendary', mythic: 'Mythic', lair: 'Lair', none: '',
};

/** O rótulo curto de um custo de activity ("Bonus Action", "1 Minute"). */
function costLabel(activation) {
  const base = COST_LABELS[activation?.type] ?? String(activation?.type ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
  if (['minute', 'hour'].includes(activation?.type)) return `${activation.value ?? 1} ${base}${(activation.value ?? 1) > 1 ? 's' : ''}`;
  return base;
}


/** Uma feature: nome, nível e custos; o pool e o botão de usar ao lado. */
function FeatureRow({ feature, action, pools, catalog, state, onUse, onSpecial, onLog, onSummon, onTransform, onResource, onPact, onWeapon, onReplicate, onLearn, learn = null, says = false, under = null }) {
  const activities = action?.activities ?? [];
  const special = action ? specialRecovery(action, catalog) : null;
  const turn = featureCosts(feature, action);
  const costs = [
    ...new Map([
      ...turn.map((type) => [costLabel({ type }), type]),
      ...activities.filter((a) => costLabel(a.activation)).map((a) => [costLabel(a.activation), a.activation.type]),
    ]).entries(),
  ];
  const recovery = pools.map((p) => recoveryText(p.recovery)).find(Boolean);
  const pactUse = onPact && /^pact of the blade$/i.test(feature.name);
  const weaponUse = onWeapon && !activities.length && weaponRuleOf(feature.name)?.source === 'feature';
  const use = async () => {
    if (pactUse) return onPact(feature);
    if (weaponUse) return onWeapon(feature, lone?.key ?? null);
    if (special) return onSpecial(action, special);
    if (activities.length === 1) return onUse(action, activities[0]);
    const id = await ask({
      title: feature.name,
      message: 'Which use?',
      actions: activities.map((a) => ({ label: costLabel(a.activation) ? `${a.name || feature.name} (${costLabel(a.activation)})` : a.name || feature.name, value: a.id })),
    });
    const activity = activities.find((a) => a.id === id);
    if (activity) onUse(action, activity);
  };
  const lone = !activities.length && pools.length === 1 ? pools[0] : null;
  const textOnly = !activities.length && !pools.length && (turn.length > 0 || !!feature.trigger || (!!feature.roll && feature.roll !== 'passive')) && !special;
  const rider = feature.roll === 'rider' ? featureRollOf(feature.name) : null;
  const buttons = [
    ...((activities.length > 0 || pactUse || weaponUse) ? [{ key: 'use', label: special ? 'Choose' : 'Use', run: use, title: `Use ${feature.name}` }] : []),
    ...(onTransform && transformRuleOf(feature.name)?.kind === 'wildShape' ? [{ key: 'transform', label: 'Transform', run: () => onTransform(feature), title: 'Assume one of your known forms' }] : []),
    ...(onSummon && isSummonFeature(feature.name) ? [{ key: 'summon', label: 'Summon', run: () => onSummon(feature), title: `Summon with ${feature.name}` }] : []),
    ...(onReplicate && /^replicate magic item$/i.test(feature.name) ? [{ key: 'replicate', label: 'Create', run: onReplicate, title: 'Create magic items from your plans (Long Rest)' }] : []),
    ...(learn ? [{ key: 'learn', label: learn.now ? 'Change' : 'Choose', run: () => onLearn(learn.rule), title: `Choose what ${feature.name} teaches you until your next long rest` }] : []),
    ...(lone && !weaponUse ? [{ key: 'lone', label: 'Use', run: () => onLog?.(feature, lone.key), disabled: !onLog, title: `Spend one ${lone.name}` }] : []),
    ...(textOnly && onLog ? [{ key: 'log', label: 'Use', run: () => onLog(feature), title: `Log ${feature.name} to the history`, logs: true }] : []),
  ];
  const preview = () => {
    const live = buttons.filter((b) => !b.disabled);
    showFeatureText(feature, live.some((b) => b.logs) ? null : onLog, live.map((b) => ({ label: b.label, run: b.run })));
  };
  return (
    <li className={`${styles.row} ${play.roomy}`}>
      <button type="button" className={styles.rowHit} onClick={preview} title={`About ${feature.name}`}>
        <FeatureMark name={feature.name} entries={feature.entries} />
        <span className={styles.rowText}>
          <span className={styles.rowName}>
            {feature.name}
            {costs.filter(([, type]) => type !== under).map(([label, type]) => <Fragment key={label}> <CostMark cost={type} label={label} /></Fragment>)}
          </span>
          <span className={styles.rowSub}>
            {!says && feature.level > 0 && <span className={styles.rowMetaLine}>Level {feature.level}</span>}
            {learn?.now && <Tag tone="info" wrap>{learn.now}</Tag>}
            {recovery && <Tag wrap>{recovery}</Tag>}
            {feature.dc != null && <Tag>{`Save DC ${feature.dc}`}</Tag>}
            {rider && <Tag tone="info">{rider.on.includes('damage') ? (rider.on.length > 1 ? 'In d20 and damage rolls' : 'In damage rolls') : 'In d20 rolls'}</Tag>}
          </span>
          {says && <span className={play.says} data-entries>{optionBlurb(feature)}</span>}
        </span>
      </button>
      <div className={styles.rowSide}>
        {pools.map((p) => (
          <button key={p.key} type="button" className={play.adjust} onClick={() => onResource?.(p)} disabled={!onResource} title={`${p.name}: change by hand`}>
            <Pips left={remainingOf(state, p.key, p.max)} max={p.max} />
          </button>
        ))}
        {buttons.map((b) => (
          <Button key={b.key} size="sm" variant="primary" onClick={b.run} disabled={b.disabled} title={b.title}>
            {b.label}
          </Button>
        ))}
      </div>
    </li>
  );
}

/** Uma seção que recolhe. */
function Panel({ label, mark, count, collapsed, onToggle, children, dataTour }) {
  return (
    <section className={styles.panel} data-tour={dataTour}>
      <button type="button" className={styles.panelHead} onClick={onToggle} aria-expanded={!collapsed}>
        {mark}
        <span className={styles.panelTitle}>{label}</span>
        <span className={styles.panelCount}>{count}</span>
        <span className={collapsed ? `${styles.panelChevron} ${styles.panelChevronClosed}` : styles.panelChevron} aria-hidden="true">
          <Icon name="chevron" />
        </span>
      </button>
      <Collapse open={!collapsed}>{children}</Collapse>
    </section>
  );
}

/** A lista inteira, por fonte: Active e Passive, e uma seção por classe, subclasse, espécie ou talento. */
function SourceView({ features, orphans, needle, search, activeOf, row, collapsed, toggle }) {
  const [mode, setMode] = useState('active');
  const matches = features.filter((f) => (!needle || f.name.toLowerCase().includes(needle)));
  const shown = matches.filter((f) => activeOf(f) === (mode === 'active'));
  const other = matches.length - shown.length;
  const otherMode = mode === 'active' ? 'passive' : 'active';
  const sections = [...new Set(shown.map((f) => f.section))].map((s) => [s, shown.filter((f) => f.section === s)]);
  return (
    <>
      <div className={styles.controls}>
        {search}
        <SegmentedControl
          ariaLabel="Active or passive features"
          value={mode}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'passive', label: 'Passive' },
          ]}
          onChange={setMode}
        />
      </div>

      {orphans.length > 0 && mode === 'active' && !needle && (
        <Panel label="Resources" count={orphans.length} collapsed={collapsed.has('Resources')} onToggle={() => toggle('Resources')}>
          <ul className={styles.list}>{orphans.map((f) => row(f))}</ul>
        </Panel>
      )}

      {shown.length === 0 && (
        <p className={styles.empty}>
          {needle ? `No ${mode} features match your search.` : `No ${mode} features here.`}
          {other > 0 && (
            <>
              {' '}
              <Button variant="link" onClick={() => setMode(otherMode)}>
                Show {other} {otherMode}
              </Button>
            </>
          )}
        </p>
      )}

      {sections.map(([label, list]) => (
        <Panel key={label} label={label} count={list.length} collapsed={collapsed.has(label)} onToggle={() => toggle(label)}>
          <ul className={styles.list}>{list.map((f) => row(f))}</ul>
        </Panel>
      ))}
    </>
  );
}

const VIEWS = [
  { id: 'ready', label: 'Ready' },
  { id: 'rest', label: 'After rest' },
  { id: 'always', label: 'Always on' },
  { id: 'source', label: 'By source' },
];
const COST_SECTIONS = [['action', 'Action'], ['bonus', 'Bonus Action'], ['reaction', 'Reaction']];
const FREE = 'No turn cost';
const EMPTY = {
  ready: 'Nothing to use right now. What you spent is in "After rest".',
  rest: 'Nothing spent. Every use is ready.',
  always: 'Nothing is always on.',
};

const EMPTY_FROM = {
  ready: (name) => `Nothing from ${name} to use right now.`,
  rest: (name) => `Nothing spent from ${name}. Every use is ready.`,
  always: (name) => `Nothing from ${name} is always on.`,
};

/**
 * A aba de features do jogo.
 * @param {{ catalog: object, state: object, onUse: Function, onSpecial: Function, onLog?: Function, onResource?: Function }} props
 */
export default function FeaturesTab({ catalog, state, onUse, onSpecial, onLog, onSummon, onTransform, onResource, onPact, onWeapon, onReplicate, onLearn }) {
  const view = useSettingsStore((s) => s.featuresView);
  const setView = useSettingsStore((s) => s.setFeaturesView);
  const [query, setQuery] = useState('');
  const [fromKey, setFromKey] = useState(ALL);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const features = catalog.featureList ?? [];
  const learns = new Map(onLearn ? restProficiencies(catalog).map((rule) => {
    const now = learnedNow(state.modifiers, rule.feature);
    return [rule.feature, { rule, now: now && [...[...now.skills, ...now.expertise].map((k) => SKILL_LABEL[k] ?? k), ...now.weapons, ...now.tools].join(', ') }];
  }) : []);
  const pools = (catalog.resources ?? []).filter((r) => r.kind === 'pool');
  const actions = new Map((catalog.actions ?? []).map((a) => [a.key, a]));
  const claimed = new Set(features.map((f) => f.name));
  const orphans = pools.filter((p) => !claimed.has(p.item)).map((p) => ({ key: p.key, name: p.name, level: null, entries: [], pool: p }));
  const poolsOf = (f) => {
    if (f.pool) return [f.pool];
    const same = pools.filter((p) => p.item === f.name);
    if (features.filter((x) => x.name === f.name).length < 2) return same;
    const ident = f.actionKey.replace(/^action:/, '');
    return same.filter((p) => p.key === `pool:${ident}` || p.key.startsWith(`pool:${ident}:`));
  };
  const needle = query.trim().toLowerCase();
  const activeOf = (f) =>
    !!f.pool || isActiveFeature(f, actions.get(f.actionKey), poolsOf(f)) || isSummonFeature(f.name) || transformRuleOf(f.name)?.kind === 'wildShape'
    || (!!onReplicate && /^replicate magic item$/i.test(f.name)) || learns.has(f.name);
  const spentOf = (f) => {
    const mine = poolsOf(f).filter((p) => p.max > 0);
    return mine.length > 0 && mine.every((p) => remainingOf(state, p.key, p.max) <= 0);
  };
  const toggle = (label) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  const rowProps = { catalog, state, onUse, onSpecial, onLog, onSummon, onTransform, onResource, onPact, onWeapon, onReplicate, onLearn };
  const row = (f, says = false, under = null) => <FeatureRow key={f.key} feature={f} action={actions.get(f.actionKey) ?? null} pools={poolsOf(f)} learn={learns.get(f.name) ?? null} says={says} under={under} {...rowProps} />;

  if (!features.length && !orphans.length) return <p className={styles.empty}>This character has no features.</p>;

  const sources = featureSources(features);
  const from = sources.length > 1 ? sources.find((s) => s.key === fromKey) ?? null : null;
  const mine = from ? features.filter((f) => f.from?.key === from.key) : features;
  const loose = from ? [] : orphans;
  const all = [...loose, ...mine].filter((f) => !needle || f.name.toLowerCase().includes(needle));
  const active = all.filter(activeOf);
  const ready = active.filter((f) => !spentOf(f));
  const spent = active.filter(spentOf);
  const always = all.filter((f) => !activeOf(f));
  const costOf = (f) => {
    const costs = [...featureCosts(f, actions.get(f.actionKey)), ...(actions.get(f.actionKey)?.activities ?? []).map((a) => a.activation?.type)];
    return COST_SECTIONS.find(([key]) => costs.includes(key))?.[1] ?? FREE;
  };
  const restOf = (f) => poolsOf(f).map((p) => recoveryText(p.recovery)).find(Boolean) ?? 'When the DM says';
  const groups = (list, keyOf, order) => [...new Set([...order, ...list.map(keyOf)])].map((k) => [k, list.filter((f) => keyOf(f) === k)]).filter(([, l]) => l.length);
  const sections = view === 'ready' ? groups(ready, costOf, [...COST_SECTIONS.map(([, label]) => label), FREE]) : view === 'rest' ? groups(spent, restOf, []) : [];
  const search = <SearchField placeholder="Search features…" value={query} onChange={setQuery} />;
  const searchAll = () => {
    setFromKey(ALL);
    setView('source');
  };
  const bare = view === 'always' ? !always.length : view !== 'source' && !sections.length;

  return (
    <div className={styles.tab}>
      {sources.length > 1 && (
        <TabBar variant="sub" fill items={originTabs(sources)} active={from?.key ?? ALL} onChange={setFromKey} ariaLabel="Feature sources" data-tour={TUT.PLAY_FEATURES_SOURCES} />
      )}
      <TabBar
        variant="sub"
        fill
        items={VIEWS.map((v) => ({ ...v, count: v.id === 'rest' && spent.length ? spent.length : undefined }))}
        active={view}
        onChange={setView}
        ariaLabel="Features to show"
        data-tour={TUT.PLAY_FEATURES_CONTROLS}
      />
      <TabPanel active={`${from?.key ?? ALL}|${view}`} order={[ALL, ...sources.map((s) => s.key)].flatMap((k) => VIEWS.map((v) => `${k}|${v.id}`))}>
        <div className={play.view} data-tour={TUT.PLAY_FEATURES_LIST}>
          {view === 'source' ? (
            <SourceView features={mine} orphans={loose} needle={needle} search={search} activeOf={activeOf} row={row} collapsed={collapsed} toggle={toggle} />
          ) : (
            <>
              <div className={styles.controls}>{search}</div>
              {bare && (
                <p className={styles.empty}>
                  {needle ? `No match here${from ? ` for ${from.label}` : ''}. ` : `${from ? EMPTY_FROM[view](from.label) : EMPTY[view]} `}
                  {needle && <Button variant="link" onClick={searchAll}>Search every feature</Button>}
                </p>
              )}
              {sections.map(([label, list]) => {
                const cost = COST_SECTIONS.find(([, name]) => name === label)?.[0];
                return (
                  <Panel key={label} label={label} mark={cost ? <CostMark cost={cost} label="" /> : null} count={list.length} collapsed={collapsed.has(label)} onToggle={() => toggle(label)}>
                    <ul className={styles.list}>{list.map((f) => row(f, true, view === 'ready' ? cost : null))}</ul>
                  </Panel>
                );
              })}
              {view === 'always' && always.length > 0 && (
                <div className={play.cards}>
                  {always.map((f) => <TraitCard key={f.key} name={f.name} entries={f.entries ?? []} note={f.section} onOpen={() => showFeatureText(f, onLog, [])} />)}
                </div>
              )}
            </>
          )}
        </div>
      </TabPanel>
    </div>
  );
}
