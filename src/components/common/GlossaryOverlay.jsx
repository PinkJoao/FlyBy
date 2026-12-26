// =============================================================================
// GlossaryOverlay: o glossário navegável
// =============================================================================
// O QUE FAZ
//   Aberto pelo "Glossary" dos menus sanduíche (glossaryStore). É o SelectorPanel com uma entity de leitura (`reading`, DDL-0495): nada é escolhido, o texto
//   abre ao lado da lista (no celular, por cima dela) e um termo tocado abre no mesmo lugar, com a volta. As últimas leituras ficam no alto. Montado
//   uma vez no App.
//
// FUNÇÕES
//   makeGlossaryEntity(entries, categories, db): a entity de leitura sobre o índice.
//   GlossaryOverlay(): o overlay.
//
// DECISÕES E ARMADILHAS
//   - A ordem própria do índice (regras primeiro, DDL-0027) é a `naturalSort`: segue sendo a padrão, e é dela que sai a ordem das prateleiras.
//   - A entity é estável por db: o precompute das milhares de entradas roda uma vez por sessão. Uma entrada pode casar várias categorias (DDL-0027).
//   - A linha e o desenho de uma entrada são os da entity dela: a magia tem a cor da magia, o item a arte do item.
// -----------------------------------------------------------------------------

import { useEffect, useMemo } from 'react';
import { useData } from '../../data/dataContext';
import useGlossaryStore from '../../store/glossaryStore';
import useDialogStore from '../../store/dialogStore';
import useSettingsStore from '../../store/settingsStore';
import SelectorPanel from '../../selector/SelectorPanel';
import { featureIcon } from '../../selector/featureIcon';
import { lineOf, textOf, thumbOf } from '../../selector/rowModel';
import { glossaryIndexFor } from './glossaryIndex';
import { conditionIcon } from './conditionIcon';

const PLURAL = {
  'Core Rule': 'Core rules', Skill: 'Skills', Action: 'Actions', Disease: 'Diseases', Condition: 'Conditions', Sense: 'Senses', Status: 'Status', Table: 'Tables',
  'Variant Rule': 'Variant rules', 'Optional Rule': 'Optional rules', 'Variant Optional Rule': 'Variant optional rules', Rule: 'Other rules', Item: 'Items', Species: 'Species',
  Language: 'Languages', Feat: 'Feats', Background: 'Backgrounds', 'Subclass Feature': 'Subclass features', Subclass: 'Subclasses', Spell: 'Spells', 'Class Feature': 'Class features',
  'Feature Option': 'Feature options', 'Weapon Property': 'Weapon properties', Class: 'Classes', 'Weapon Mastery': 'Weapon masteries',
};
const RULE_ICON = { Table: 'viewList', 'Weapon Mastery': 'itemWeapon', 'Weapon Property': 'itemWeapon', Background: 'stepStory' };

/** A entity de leitura sobre o índice. */
function makeGlossaryEntity(entries, categories, db) {
  const order = [...new Set(entries.map((e) => e.categoryLabel))];
  return {
    type: 'glossary',
    title: 'Glossary',
    reading: true,
    naturalSort: { value: 'natural', label: 'Rules first', defaultDir: 'asc', dirLabels: ['Rules first', 'Reversed'] },
    list: () => entries,
    idOf: (e) => e.id,
    precompute: (e) => ({ searchText: e.searchText, filterValues: { category: e.filterCategories, source: e.source ? [e.source] : [] } }),
    filters: [
      { id: 'category', header: 'Category', options: categories },
      { id: 'source', header: 'Source', derive: true },
    ],
    quick: [['category', 'Core Rule'], ['category', 'Condition'], ['category', 'Action'], ['category', 'Spell'], ['category', 'Item'], ['category', 'Feat']],
    shelf: { of: (e) => e.categoryLabel, label: (key) => PLURAL[key] ?? key, order },
    card: (e) => ({ title: e.name, subtitle: e.subtitle || e.source, meta: e.categoryLabel }),
    line: (e) => (e.kind === 'entity' ? lineOf(e.raw, e.entity, db, e.entity.card(e.raw, db)) : null),
    thumb: (e) => {
      if (e.kind === 'entity') return thumbOf(e.raw, e.entity, db);
      const icon = e.category === 'condition' ? conditionIcon(e.name) : (RULE_ICON[e.categoryLabel] ?? featureIcon(e.name, textOf(e)));
      return { src: null, icon, tint: null };
    },
    kicker: (e) => e.categoryLabel,
    target: (e) => (e.kind === 'entity' ? { entity: e.entity, raw: e.raw } : { rule: e.ruleEntry }),
  };
}

export default function GlossaryOverlay() {
  const open = useGlossaryStore((s) => s.open);
  const hide = useGlossaryStore((s) => s.hide);
  const recent = useSettingsStore((s) => s.glossaryRecent);
  const remember = useSettingsStore((s) => s.addGlossaryRecent);
  const { db } = useData();

  const entity = useMemo(() => {
    const { entries, categories } = glossaryIndexFor(db);
    return makeGlossaryEntity(entries, categories, db);
  }, [db]);

  // ATENÇÃO: o Esc só fecha o glossário sem popup por cima; senão fecharia os dois.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (useDialogStore.getState().dialogs.length > 0) return;
      hide();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, hide]);

  if (!open) return null;

  return (
    <SelectorPanel
      entity={entity}
      db={db}
      currentId={null}
      heading="Glossary"
      recent={recent}
      onRead={(e) => e.id && remember(e.id)}
      onClose={hide}
    />
  );
}
