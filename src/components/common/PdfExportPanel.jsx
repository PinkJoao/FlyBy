// =============================================================================
// PdfExportPanel: as opções da ficha PDF, antes de baixar
// =============================================================================
// O QUE FAZ
//   O corpo do diálogo "Export PDF". No alto, o que quase todo mundo
//   quer: o visual (as três folhinhas do PdfLooks), o papel e o atalho de conteúdo
//   (Compact, Standard, Complete). "Customize" abre o resto: as seções, o detalhe por
//   grupo (desligado, só títulos, completo), o flavour e os campos da página de
//   combate. Cada mudança grava na hora no settingsStore; Export fecha e gera.
//
// FUNÇÕES
//   Seg(props): um controle segmentado (escolha única).
//   Check(props): uma caixa de marcar com rótulo.
//   PdfExportPanel(props): o painel (aberto por showPdfExport, pdfExportDialog.jsx).
//     create(): gera a ficha com o botão trabalhando.
//
// DECISÕES E ARMADILHAS
//   - O atalho "Custom" não é clicável: ele só ACENDE quando as escolhas não
//     batem com nenhum atalho, e então o Customize já vem aberto.
//   - Quem nunca escolheu um visual recebe o do tema em que o app está; tocar numa folhinha é escolher.
//   - A janela fica aberta enquanto a ficha é montada: o botão vira "Creating…" e
//     as opções param de responder. Pronta, ela fecha; se falhar, continua aberta com as mesmas opções.
// -----------------------------------------------------------------------------

import Button from './Button';
import PanelFoot from './PanelFoot';
import { useState } from 'react';
import useSettingsStore from '../../store/settingsStore';
import { applyPreset, presetOf, FEATURE_GROUPS } from '../../pdf/pdfOptions';
import { lookForApp } from '../../pdf/theme';
import PdfLooks from './PdfLooks';
import { useDialogClose } from './dialogContext';
import { problem } from './dialog';
import { pdfProblem } from '../../problems';
import { runShown } from './waiting';
import Collapse from './Collapse';
import SegmentedControl from './SegmentedControl';
import styles from './PdfExportPanel.module.css';
import Toggle from './Toggle';

const FEATURE_LABEL = {
  classFeatures: 'Class features',
  subclassFeatures: 'Subclass features',
  speciesTraits: 'Species traits',
  feats: 'Feats',
};

const DETAIL = [['off', 'Off'], ['titles', 'Titles'], ['full', 'Full text']];

/** Um controle segmentado. */
function Seg({ value, options, onChange, small = false }) {
  return (
    <SegmentedControl
      value={value}
      options={options}
      onChange={onChange}
      size={small ? 'sm' : 'md'}
      role="radiogroup"
    />
  );
}

/** Uma caixa de marcar com rótulo. */
function Check({ checked, label, onChange }) {
  return (
    <Toggle className={styles.check} checked={checked} onChange={onChange} label={label} />
  );
}

/**
 * O painel de opções do PDF.
 * @param {{ onExport: (options: object) => Promise<void>, who: { name: string, sub: string, portrait: string|null, icon: string } }} props
 */
export default function PdfExportPanel({ onExport, who }) {
  const opts = useSettingsStore((s) => s.pdf);
  const look = opts.themeChosen ? opts.theme : lookForApp(document.documentElement.dataset.theme);
  const setOpts = useSettingsStore((s) => s.setPdfOptions);
  const close = useDialogClose();
  const preset = presetOf(opts);
  const [open, setOpen] = useState(preset === 'custom');
  const [busy, setBusy] = useState(false);

  /** Gera a ficha com o botão trabalhando; pronta, fecha a janela. */
  const create = async () => {
    setBusy(true);
    try {
      await runShown(() => onExport({ ...opts, theme: look }));
    } catch (e) {
      setBusy(false);
      console.error('Failed to create the PDF', e);
      await problem(pdfProblem(e));
      return;
    }
    close();
  };

  const patch = (key, sub, value) => setOpts({ ...opts, [key]: { ...opts[key], [sub]: value } });

  return (
    <div className={styles.panel}>
      <div className={styles.panel} inert={busy}>
        <PdfLooks value={look} who={who} busy={busy} onChange={(v) => setOpts({ ...opts, theme: v, themeChosen: true })} />
        <p className={styles.look}>
          {look === 'white' && 'Plain white, the lightest on ink.'}
          {look === 'parchment' && 'Warm paper with aged edges.'}
          {look === 'dark' && 'Made for screens. Printing it takes a lot of ink.'}
        </p>
        <div className={styles.row}>
          <span className={styles.label}>Paper</span>
          <Seg value={opts.pageSize} options={[['A4', 'A4'], ['LETTER', 'Letter']]} onChange={(v) => setOpts({ ...opts, pageSize: v })} />
        </div>
        <div className={styles.row}>
          <span className={styles.label}>Content</span>
          <Seg
            value={preset}
            options={[['compact', 'Compact'], ['standard', 'Standard'], ['complete', 'Complete'], ['custom', 'Custom', true]]}
            onChange={(v) => setOpts(applyPreset(opts, v))}
          />
        </div>
        <p className={styles.hint}>
          {preset === 'compact' && 'Feature names, the spell table and item names: a few pages for the table.'}
          {preset === 'standard' && 'Full feature and spell text, magic item text and the species and subclass lore.'}
          {preset === 'complete' && 'Every description, spell cards and lore: a full reference, many pages at high level.'}
          {preset === 'custom' && 'Your own mix, below.'}
        </p>

        <Button variant="link" className={styles.more} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide options' : 'Customize'}
        </Button>
        <Collapse open={open}>
          <div className={styles.custom}>
            <h4 className={styles.heading}>Sections</h4>
            <div className={styles.checks}>
              <Check checked={opts.sections.combat} label="Combat page" onChange={(v) => patch('sections', 'combat', v)} />
              <Check checked={opts.sections.features} label="Features & traits" onChange={(v) => patch('sections', 'features', v)} />
              <Check checked={opts.sections.spells} label="Spellcasting" onChange={(v) => patch('sections', 'spells', v)} />
              <Check checked={opts.sections.creatures} label="Summons & forms" onChange={(v) => patch('sections', 'creatures', v)} />
              <Check checked={opts.sections.inventory} label="Equipment" onChange={(v) => patch('sections', 'inventory', v)} />
              <Check checked={opts.sections.biography} label="Biography" onChange={(v) => patch('sections', 'biography', v)} />
              <Check checked={opts.notes} label="My notes" onChange={(v) => setOpts({ ...opts, notes: v })} />
            </div>

            <h4 className={styles.heading}>Detail</h4>
            {FEATURE_GROUPS.map((g) => (
              <div key={g} className={styles.row}>
                <span className={styles.label}>{FEATURE_LABEL[g]}</span>
                <Seg small value={opts.detail[g]} options={DETAIL} onChange={(v) => patch('detail', g, v)} />
              </div>
            ))}
            <div className={styles.row}>
              <span className={styles.label}>Spells</span>
              <Seg small value={opts.detail.spells} options={[['table', 'Table'], ['cards', 'Table + cards']]} onChange={(v) => patch('detail', 'spells', v)} />
            </div>
            <div className={styles.row}>
              <span className={styles.label}>Items</span>
              <Seg small value={opts.detail.items} options={[['names', 'Names'], ['magic', 'Magic text'], ['all', 'All text']]} onChange={(v) => patch('detail', 'items', v)} />
            </div>

            <h4 className={styles.heading}>Flavor text</h4>
            <div className={styles.checks}>
              <Check checked={opts.flavor.species} label="Species lore" onChange={(v) => patch('flavor', 'species', v)} />
              <Check checked={opts.flavor.classes} label="Class introduction" onChange={(v) => patch('flavor', 'classes', v)} />
              <Check checked={opts.flavor.subclasses} label="Subclass introduction" onChange={(v) => patch('flavor', 'subclasses', v)} />
              <Check checked={opts.flavor.items} label="Item lore" onChange={(v) => patch('flavor', 'items', v)} />
            </div>

            <h4 className={styles.heading}>Combat page</h4>
            <div className={styles.checks}>
              <Check checked={opts.fields.portrait} label="Portrait" onChange={(v) => patch('fields', 'portrait', v)} />
              <Check checked={opts.fields.skills} label="Skills" onChange={(v) => patch('fields', 'skills', v)} />
              <Check checked={opts.fields.attacks} label="Attacks" onChange={(v) => patch('fields', 'attacks', v)} />
              <Check checked={opts.fields.resources} label="Resources (uses to tick)" onChange={(v) => patch('fields', 'resources', v)} />
              <Check checked={opts.fields.proficiencies} label="Proficiencies" onChange={(v) => patch('fields', 'proficiencies', v)} />
              <Check checked={opts.fields.tableBoxes} label="Boxes for play (HP, saves, notes)" onChange={(v) => patch('fields', 'tableBoxes', v)} />
            </div>
          </div>
        </Collapse>
      </div>

      <PanelFoot>
        <Button disabled={busy} onClick={() => close()}>Cancel</Button>
        <Button variant="primary" busy={busy} busyLabel="Creating…" onClick={create}>Export PDF</Button>
      </PanelFoot>
    </div>
  );
}
