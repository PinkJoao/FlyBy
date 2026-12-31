// =============================================================================
// SpellsTab: as magias do play mode, no desenho da aba da ficha
// =============================================================================
// O QUE FAZ
//   A aba "Spells" do play mode: o mesmo
//   desenho da aba Spellbook da ficha (o CSS dela, a linha SpellRow, as sub-abas por
//   origem, a busca, os círculos e as seções recolhíveis), mas só para USAR: cada
//   magia preparada tem o "Cast", os espaços ficam à vista no alto (SlotBar) e o filtro por gasto mostra o que dá para lançar com a ação
//   bônus ou a reação (CostFilter). Tocar na linha abre o detalhe da magia. "Show unprepared spells" traz o resto do
//   grimório, só para consulta.
//
// FUNÇÕES
//   rawIndex(origin): as magias cruas da origem derivada, pelo nome.
//   SpellsTab(props): a aba.
//
// DECISÕES E ARMADILHAS
//   - A aba abre em "All": todas as origens juntas, por círculo, cada linha dizendo de onde é (e com a CD dela, se elas diferem);
//     o Cast age na origem da linha (`s.from`).
//   - A magia de área ativa (`activeOf`, engine/playCast.activeZone: Hunger of Hadar, Web, Cordon of
//     Arrows) troca o Cast por "Use", que pergunta: encerrar, lançar de novo ou o dano de novo.
//   - O ritual do grimório que o mago com Ritual Adept não preparou aparece e lança só como ritual
//     (`ritualOnly` do catálogo).
//   - Sem preparar, sem trocar, sem quantidade: isso é
//     da ficha. O gasto é o "Cast"; o ajuste à mão é só o do mestre (abaixo).
//   - A magia vem do catálogo de jogo (o que lança e o que gasta) e a parte "de
//     livro" (arte, escola, tempo, alcance) da origem derivada, pelo nome: a linha é
//     a SpellRow da ficha, que lê o `raw`.
//   - A prévia da magia (o "i") traz o mesmo Cast ou Use da linha no rodapé.
//   - Cada magia leva os gastos com que pode ser lançada, em forma e cor (spellCosts, CostMark): o tempo dela e os das features
//     (Quickened Spell, Mantle of Majesty...). A mesma magia pode ter duas.
//   - Os espaços moram só na faixa do alto (SlotBar): no cabeçalho de cada círculo, o pacto se repetia em todos, e o número era lido como
//     o de magias. Tocar neles abre o ajuste à mão (`onResource`).
//   - Sem espaço nem uso, a magia esmaece e o Cast continua: a janela dele avisa (`canCastNow`). O ritual não conta: custa 10 minutos.
//   - Mystic Arcanum e magia concedida com usos mostram os usos que sobram na linha;
//     o arcanum não é espaço e não aparece no cabeçalho.
//   - A origem de um ITEM (Wand of Web, Ring of Jumping) não está na derivação: a magia crua vem do
//     db (`resolveSpellObj`), o cabeçalho do círculo não mostra os espaços do personagem (o item não os gasta) e a
//     linha mostra as cargas ou os usos por dia que sobram; a etiqueta é o custo ("1 Charge", "At Will", "1/Day"),
//     nunca "Always Prepared".
//   - A origem e o círculo escolhidos e as seções recolhidas são só desta tela.
// -----------------------------------------------------------------------------

import { showSpellSpread, showSpellStat } from '../builder/spellStatDialog';
import { mainNumbers, numberGroups, numberSpread } from '../../engine/spellStats';
import StatStrip from '../common/StatStrip';
import ListControls from '../common/ListControls';
import TabBar from '../common/TabBar';
import TabPanel from '../common/TabPanel';
import SearchField from '../common/SearchField';
import { useState } from 'react';
import { canCastNow, slotPools } from '../../engine/playCast';
import { spellCosts } from '../../engine/playBasicActions';
import { remainingOf } from '../../engine/playState';
import { castingTimeLabel, spellLevelLabel, resolveSpellObj } from '../../engine/spells';
import spellEntity from '../../selector/entities/spell';
import { imgUrl } from '../common/media';
import { showDetailPopup } from '../common/detailPopup';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import { SpellRow } from '../builder/SpellbookTab';
import { ALL, originIcon, originTabs, originTile, spreadCells } from '../builder/originIcon';
import { castWays } from '../../engine/playCast';
import { castLevels, playWho } from '../../engine/spellReading';
import CostFilter from './CostFilter';
import SlotBar from './SlotBar';
import styles from '../builder/SpellbookTab.module.css';
import Toggle from '../common/Toggle';
import { TUT } from '../../tutorial/anchors';
import play from './PlayTabs.module.css';

const SHAPED = new Set(['action', 'bonus', 'reaction']);

/** As magias cruas da origem derivada, pelo nome (com granted e castType). */
function rawIndex(origin) {
  const out = new Map();
  for (const s of [...(origin?.cantrips ?? []), ...(origin?.prepared ?? []), ...(origin?.unprepared ?? []), ...(origin?.arcanumSpells ?? [])]) if (s.raw) out.set(s.raw.name, { ...s, granted: false });
  for (const s of origin?.alwaysPrepared ?? []) if (s.raw) out.set(s.raw.name, s);
  return out;
}

/**
 * A aba de magias do jogo.
 * @param {{ catalog: object, state: object, derived: object, db: object, onCast: Function, activeOf?: Function, onUse?: Function, cast?: { id: any, spellKey: string }|null }} props
 */
export default function SpellsTab({ catalog, state, derived, db, onCast, onResource, activeOf = () => false, onUse = null, cast = null }) {
  const origins = (catalog.spells ?? []).filter((o) => o.spells.length);
  const [originKey, setOriginKey] = useState(ALL);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [cost, setCost] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const single = origins.length === 1 ? origins[0] : origins.find((o) => o.key === originKey) ?? null;
  const view = single?.key ?? ALL;
  const shown = single ? [single] : origins;
  const sourceOf = (o) => (derived?.spellcasting?.origins ?? []).find((x) => x.key === o.key);
  const raws = new Map(shown.map((o) => [o.key, rawIndex(sourceOf(o))]));
  const entryOf = (s) => raws.get(s.from.key)?.get(s.name)
    ?? (s.from.kind === 'item'
      ? { raw: resolveSpellObj(db, s.name, s.source), castType: s.stored ? `Stored, level ${s.stored.level}` : s.chargeKey ? 'resource' : s.castType, uses: s.chargeKey ? s.chargeCost : s.count ?? (s.castType === 'daily' ? 1 : null) }
      : null);

  if (!origins.length) return <p className={styles.empty}>This character has no spells.</p>;

  const needle = query.trim().toLowerCase();
  const every = shown.flatMap((o) => o.spells.map((s) => ({ ...s, own: s, from: o })));
  const here = every.filter((s) => (showAll || s.prepared !== false || s.ritualOnly) && entryOf(s)?.raw);
  const costsOf = (s) => spellCosts(s, catalog).map((c) => c.cost);
  const costs = [...new Set(here.flatMap(costsOf))];
  const paid = costs.includes(cost) ? cost : 'all';
  const visible = here
    .filter((s) => paid === 'all' || costsOf(s).includes(paid))
    .filter((s) => !needle || s.name.toLowerCase().includes(needle))
    .filter((s) => category === 'all' || s.level === category)
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  const levels = [...new Set(here.map((s) => s.level))].sort((a, b) => a - b);
  const sections = levels.filter((lv) => category === 'all' || lv === category).map((lv) => [lv, visible.filter((s) => s.level === lv)]).filter(([, list]) => list.length);
  const toggle = (lv) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(lv)) next.delete(lv);
      else next.add(lv);
      return next;
    });
  const signed = (n) => (n >= 0 ? `+${n}` : String(n));
  const mixed = !single && numberGroups(origins).length > 1;
  const spread = single ? null : numberSpread(origins);
  const cells = spread ? spreadCells(spread, () => showSpellSpread(spread.classes, setOriginKey)) : mainNumbers(shown.map((o) => ({ ...(sourceOf(o) ?? {}), key: o.key, kind: o.kind, label: o.label, saveDc: o.saveDc, attackBonus: o.attackBonus })), derived?.proficiencyBonus)
    .flatMap((g) => {
      if (g.name) return [originTile(g, setOriginKey)];
      const { origin: o, numbers } = g;
      const source = sourceOf(o);
      const cell = (key, label, value) => {
        const stat = source && numbers.find((n) => n.key === key);
        return { key: `${o.key}|${key}`, label, value, title: stat ? `What ${label} means` : undefined, onClick: stat ? () => showSpellStat({ stat, origin: source, db }) : undefined };
      };
      return [
        o.saveDc != null ? cell('dc', 'Save DC', o.saveDc) : null,
        o.attackBonus != null ? cell('atk', 'Attack', signed(o.attackBonus)) : null,
      ].filter(Boolean);
    });

  const pools = single?.kind === 'item' ? [] : slotPools(catalog, state);

  return (
    <div className={styles.tab}>
      {origins.length > 1 && (
        <TabBar
          variant="sub"
          fill
          items={originTabs(origins)}
          active={view}
          onChange={setOriginKey}
          ariaLabel="Spell origins"
        />
      )}

      <TabPanel active={view} order={[ALL, ...origins.map((o) => o.key)]}>
        {cells.length > 0 && <StatStrip cells={cells} />}
        {pools.length > 0 && <SlotBar pools={pools} onPool={onResource} dataTour={TUT.PLAY_SPELLS_SLOTS} />}

        <div className={styles.controls}>
          <SearchField placeholder="Search spells…" value={query} onChange={setQuery} />
          <ListControls
            filterOptions={[{ value: 'all', label: 'All spells' }, ...levels.map((lv) => ({ value: lv, label: spellLevelLabel(lv) }))]}
            filter={category}
            onFilter={setCategory}
          />
        </div>
        <CostFilter costs={costs} value={paid} onChange={setCost} />

        {sections.length === 0 && <p className={styles.empty}>{needle ? 'No spells match your search.' : here.length ? 'No spells with this cost and level.' : 'No prepared spells here.'}</p>}

        {sections.map(([lv, list]) => {
          const isCollapsed = collapsed.has(lv);
          return (
            <section key={lv} className={styles.panel}>
              <div className={styles.panelHead} onClick={() => toggle(lv)}>
                <button type="button" className={play.headToggle} aria-expanded={!isCollapsed}>
                  <span className={styles.panelTitle}>{spellLevelLabel(lv)}</span>
                </button>
                <span className={isCollapsed ? `${styles.panelChevron} ${styles.panelChevronClosed}` : styles.panelChevron} aria-hidden="true">
                  <Icon name="chevron" />
                </span>
              </div>
              <Collapse open={!isCollapsed}>
                <ul className={styles.list}>
                  {list.map((s) => {
                    const entry = { ...entryOf(s), prepared: s.prepared };
                    const { from: origin, own } = s;
                    const usesKey = s.uses ?? s.chargeKey ?? null;
                    const uses = usesKey ? (catalog.resources ?? []).find((r) => r.key === usesKey) : null;
                    return (
                      <SpellRow
                        key={s.key}
                        entry={entry}
                        origin={origin}
                        from={single ? null : { label: origin.label, icon: originIcon(origin), saveDc: mixed ? origin.saveDc : null, attack: mixed ? origin.attackBonus : null }}
                        showLevel={false}
                        spent={s.prepared !== false && !canCastNow(catalog, state, s)}
                        arcanum={!!s.arcanum}
                        flash={cast?.spellKey === s.key ? cast.id : null}
                        thumb={imgUrl(spellEntity.fluff(entry.raw, db)?.images?.[0]?.href)}
                        onInfo={() => {
                          const label = onUse && activeOf(s) ? 'Use' : 'Cast';
                          const off = s.prepared === false && !s.ritualOnly && !(onUse && activeOf(s));
                          const using = !!onUse && activeOf(s);
                          const levels = using || origin.kind === 'item' ? null : castLevels(entry.raw);
                          const first = levels ? castWays(catalog, state, s).find((w) => w.left == null || w.left > 0)?.level ?? s.level : null;
                          const actions = (n) => [{ label: levels ? `Cast at level ${n ?? s.level}` : label, value: { level: n }, tone: 'primary' }];
                          showDetailPopup({ entity: spellEntity, raw: entry.raw, db, who: playWho(origin, derived, catalog.stats?.level ?? derived?.level ?? 1), level: first, status: s.prepared === false ? 'Not prepared' : origin.label, actions: off ? [] : actions })
                            .then((v) => v && (using ? onUse(origin, own) : onCast(origin, own, null, levels ? v.level : null)));
                        }}
                        onCast={() => (onUse && activeOf(s) ? onUse(origin, own) : onCast(origin, own))}
                        castLabel={onUse && activeOf(s) ? 'Use' : 'Cast'}
                        castDisabled={s.prepared === false && !s.ritualOnly && !(onUse && activeOf(s))}
                        usesLeft={uses ? `${remainingOf(state, uses.key, uses.max)}/${uses.max}` : null}
                        costTags={spellCosts(s, catalog).map((c) => ({
                          key: `${c.cost}|${c.source ?? ''}`,
                          label: SHAPED.has(c.cost) || c.source ? c.label : castingTimeLabel(entry.raw) || c.label,
                          tone: c.cost,
                          source: c.source,
                          title: c.source ? `${c.label} with ${c.source}${c.spend ? ` (${c.spend.amount} ${c.spend.name})` : ''}` : `Cast as ${c.label}`,
                        }))}
                      />
                    );
                  })}
                </ul>
              </Collapse>
            </section>
          );
        })}

        <div data-tour={TUT.PLAY_SPELLS_TOGGLE}><Toggle className={play.toggle} checked={showAll} onChange={setShowAll} label="Show unprepared spells" /></div>
      </TabPanel>
    </div>
  );
}
