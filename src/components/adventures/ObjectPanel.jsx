// =============================================================================
// ObjectPanel: um objeto que os jogadores podem quebrar
// =============================================================================
// O QUE FAZ
//   Pergunta o nome, o material, o tamanho e se é frágil, e mostra a CA e os PV que as tabelas da regra dão.
//
// FUNÇÕES
//   ObjectPanel(): fecha com o bloco (engine/objects), ou null.
//
// DECISÕES E ARMADILHAS
//   - Os números podem mudar depois, na ficha em Build, como os de qualquer criatura do mestre.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import Chip from '../common/Chip';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import { MATERIALS, SIZES, objectBlock } from '../../engine/objects';
import panel from '../play/PlayPanels.module.css';
import edit from './CreatureEditPanels.module.css';

export default function ObjectPanel() {
  const close = useDialogClose();
  const [name, setName] = useState('');
  const [material, setMaterial] = useState('wood');
  const [size, setSize] = useState('M');
  const [sturdy, setSturdy] = useState(true);
  const block = objectBlock({ name, material, size, sturdy });
  return (
    <form
      className={panel.form}
      onSubmit={(e) => {
        e.preventDefault();
        close(block);
      }}
    >
      <label className={panel.field}>
        <span className={panel.label}>Name</span>
        <input className={edit.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Locked door" />
      </label>
      <div className={panel.field}>
        <span className={panel.label}>Made of</span>
        <div className={panel.chips}>
          {MATERIALS.map((m) => <Chip key={m.id} active={material === m.id} onClick={() => setMaterial(m.id)}>{m.label}</Chip>)}
        </div>
      </div>
      <div className={panel.field}>
        <span className={panel.label}>Size</span>
        <SegmentedControl block ariaLabel="Size" value={size} onChange={setSize} options={SIZES.map((s) => [s.id, s.label])} />
        <span className={panel.note}>Like {SIZES.find((s) => s.id === size).like}. Split anything bigger into Large parts.</span>
      </div>
      <SegmentedControl block ariaLabel="How it holds up" value={sturdy ? 'sturdy' : 'fragile'} onChange={(v) => setSturdy(v === 'sturdy')} options={[['fragile', 'Fragile'], ['sturdy', 'Resilient']]} />
      <p className={panel.note}>AC {block.ac[0]}, {block.hp.average} HP, immune to Poison and Psychic damage.</p>
      <PanelFoot>
        <Button onClick={() => close(null)}>Cancel</Button>
        <Button type="submit" variant="primary">Put it in the scene</Button>
      </PanelFoot>
    </form>
  );
}
