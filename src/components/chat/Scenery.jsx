// =============================================================================
// Scenery: a imagem da cena e as que o mestre deixou à mão, num botão
// =============================================================================
// O QUE FAZ
//   O símbolo da montanha, dos dois lados. No mestre, a janela tem a imagem da cena, as fixadas e as que só ele vê, e
//   cada uma aberta em tela cheia pode ser mostrada, fixada ou virar a da cena. O jogador abre as duas primeiras partes, quando quiser.
//
// FUNÇÕES
//   DmScenery({ scene, adventure, onScene, float }): o do mestre; `onScene(patch)` grava a cena. PlayerScenery({ characterId, float }): o do jogador, ou nada sem
//     imagem nenhuma. `float`: o do pé do celular (CombatControls), no lugar do botão do topo do chat.
//   Por dentro: SceneryButton({ float, groups, actions, note }): o botão e a janela; Thumbs({ group, open }): as miniaturas de uma parte.
//
// DECISÕES E ARMADILHAS
//   - Nada vai sozinho aos jogadores: uma imagem guardada na cena pode ser um segredo. Só "Use as scene", "Pin" e "Show to the players" mostram.
//   - A imagem não leva nome: o da cena pode contar o que ainda não aconteceu.
//   - Uma imagem apagada da cena continua fixada: quem a fixou a tira dali.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import useScenery from '../../hooks/useScenery';
import useAdventureStore from '../../store/adventureStore';
import { showImageViewer } from '../../store/imageViewerStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { notify } from '../common/notify';
import PreviewLayer from '../common/PreviewLayer';
import controls from '../play/CombatControls.module.css';
import styles from './Chat.module.css';

/** Uma parte da janela. */
function Thumbs({ group, open }) {
  return (
    <section>
      <h3 className={styles.shelfTitle}>{group.title}</h3>
      {group.pics.length ? (
        <div className={styles.thumbs}>
          {group.pics.map((src, i) => (
            <button key={src} type="button" className={styles.pic} onClick={() => open(src)} aria-label={`${group.title}: open picture ${i + 1}`}>
              <img src={src} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      ) : <p className={styles.shelfNone}>{group.none}</p>}
    </section>
  );
}

function SceneryButton({ float, groups, actions = null, note = null }) {
  const [open, setOpen] = useState(false);
  const all = [...new Set(groups.flatMap((g) => g.pics))];
  const view = (src) => showImageViewer(all.map((s, i) => ({ src: s, alt: `Picture ${i + 1}` })), all.indexOf(src), actions);
  const tap = () => (!actions && all.length === 1 ? view(all[0]) : setOpen(true));
  return (
    <>
      {float ? (
        <span className={controls.pod}>
          <button type="button" className={`${controls.btn} ${controls.cmd}`} onClick={tap} aria-label="Scenery" title="Scenery"><Icon name="scenery" /></button>
        </span>
      ) : <Button icon onClick={tap} title="Scenery" aria-label="Scenery"><Icon name="scenery" /></Button>}
      {open && (
        <PreviewLayer title="Scenery" maxWidth={560} onClose={() => setOpen(false)}>
          <div className={styles.shelves}>
            {note && <p className={styles.shelfNone}>{note}</p>}
            {groups.filter((g) => g.pics.length || g.none).map((g) => <Thumbs key={g.title} group={g} open={view} />)}
          </div>
        </PreviewLayer>
      )}
    </>
  );
}

export function DmScenery({ scene, adventure, onScene, float = false }) {
  const campaign = useAdventureStore((s) => s.campaigns.find((c) => c.id === adventure.campaignId));
  const save = useAdventureStore((s) => s.save);
  const pinned = adventure.pinned ?? [];
  const rest = [...new Set([...scene.images, ...adventure.images, ...(campaign?.images ?? [])])].filter((src) => src !== scene.scenery && !pinned.includes(src));
  const pin = (list, said) => {
    save({ ...adventure, pinned: list });
    notify(said);
  };
  const actions = [
    { label: 'Use as scene', when: (im) => im.src !== scene.scenery, onClick: ({ src }) => { onScene({ scenery: src }); notify('This is the scene now'); } },
    { label: 'Clear the scene picture', when: (im) => im.src === scene.scenery, onClick: () => onScene({ scenery: null }) },
    { label: 'Pin', when: (im) => !pinned.includes(im.src), onClick: ({ src }) => pin([...pinned, src], 'Pinned: the players can open it any time') },
    { label: 'Unpin', when: (im) => pinned.includes(im.src), onClick: ({ src }) => pin(pinned.filter((x) => x !== src), 'Unpinned') },
  ];
  const groups = [
    { title: 'This scene', pics: scene.scenery ? [scene.scenery] : [], none: 'None yet. Open a picture and tap "Use as scene".' },
    { title: 'Pinned', pics: pinned, none: 'None yet. The players open the pinned ones whenever they want.' },
    { title: 'Only you see these', pics: rest, none: 'No other picture. Add them in the Story tab of the scene, the adventure or the campaign.' },
  ];
  return <SceneryButton float={float} groups={groups} actions={actions} />;
}

export function PlayerScenery({ characterId, float = false }) {
  const list = useScenery(characterId);
  if (!list.length) return null;
  const groups = [
    { title: 'This scene', pics: list.filter((p) => p.now).map((p) => p.pic) },
    { title: 'Pinned by the DM', pics: list.filter((p) => p.pinned).map((p) => p.pic) },
  ];
  return <SceneryButton float={float} groups={groups} />;
}
