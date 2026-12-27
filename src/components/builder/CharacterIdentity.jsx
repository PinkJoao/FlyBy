// =============================================================================
// CharacterIdentity: retrato, nome e classe da página do personagem
// =============================================================================
// O QUE FAZ
//   O bloco de identidade do topo da página, o MESMO nos modos ficha e
//   jogo: o retrato (adicionar por upload, URL ou imagem colada, ver em tela cheia,
//   trocar, baixar, remover), o nome editável e a linha da classe. À direita fica um lugar vazio
//   (`slotRef`) onde cada modo põe o seu controle: o nível na ficha, os descansos no
//   jogo.
//
// FUNÇÕES
//   CharacterIdentity(props): o bloco.
//     rename(name), openViewer(): o nome e o retrato em tela cheia; trocar o retrato é do usePortraitPicker, o mesmo do guia.
//   portraitFilename(name, src): o nome do arquivo para baixar o retrato.
//   downloadPortrait(src, filename): baixa o retrato (data-URL ou de outro domínio).
//
// DECISÕES E ARMADILHAS
//   - `lifeRef` é o lugar sobre o retrato em que o modo jogo põe os golpes, as marcas e os medalhões (PortraitLife). Em Build ele fica vazio.
//   - O retrato grava o crédito do artista (`portraitCredit`, portraitChoice):
//     link do Reddit colado vira a imagem com o autor; upload e imagem colada o
//     zeram. O visualizador mostra "Art: u/autor" e "View post".
//   - Nome e retrato são editáveis nos dois modos: não mudam a jogatina, e travar
//     no modo jogo só obrigaria a trocar de modo para corrigir um nome.
//   - O bloco vive na pages/Character, FORA do conteúdo de cada modo: não remonta na
//     troca, então nunca anima nem pisca.
//   - O desenho é o IdentityBlock, o mesmo do FlyBy do mestre; o CSS é o da ficha (Builder.module.css).
//   - Retrato: o upload vira data-URL redimensionada; a URL da web é guardada
//     direto (como o seletor de imagem do Foundry).
//   - Padrões do app: escolher a imagem é o diálogo padrão
//     (showImageSource, o mesmo da imagem de item), e ver em tela cheia é o
//     ImageViewer global com Change, Download e Remove. Antes eram um overlay e um
//     visualizador próprios, com X redondo e margens diferentes do resto.
//   - Download de retrato que é URL de OUTRO domínio: o navegador ignora o
//     atributo `download` e o link levava a aba do app para a imagem. downloadPortrait
//     baixa o arquivo (direto ou pelo cache wsrv.nl, fetchImageBlob, porque o
//     i.pinimg.com não manda CORS) e salva com o nome do personagem; se nada der,
//     abre numa aba nova.
//   - Sugestões de retrato (a faixa no escolhedor e a galeria): a faixa entra como
//     `extra` no showImageSource e abre a galeria completa.
//   - Imagem COLADA: com o escolhedor aberto, o Ctrl+V de uma imagem em qualquer
//     lugar a usa (ImageSourcePanel); no celular, o campo de URL é editável e recebe
//     a imagem do teclado (ImageUrlField). As duas vão pelo caminho do upload.
// -----------------------------------------------------------------------------

import { useData } from '../../data/dataContext';
import { speciesText } from '../../engine/names';
import { useCards } from '../../store/campaignKeys';
import { showImageViewer } from '../../store/imageViewerStore';
import { fetchImageBlob } from '../../data/imageProxy';
import { portraitViewerImage } from '../common/portraitChoice';
import { usePortraitPicker } from '../common/usePortraitPicker';
import { TUT } from '../../tutorial/anchors';
import ClassLine from './ClassLine';
import IdentityBlock from './IdentityBlock';
import styles from '../../pages/Builder.module.css';
import { portraitIcon } from '../common/portraitIcon';
import { classHue } from '../home/classHue';

/**
 * O bloco de identidade.
 * @param {{ character: object, save: Function, slotRef: Function, lifeRef?: Function }} props
 */
export default function CharacterIdentity({ character, save, slotRef, lifeRef }) {
  const cards = useCards(character.id);
  const picker = usePortraitPicker(character, save);

  const { db } = useData();
  const nameless = !character.meta.name || character.meta.name === 'New Character';

  const rename = (name) => save({ ...character, meta: { ...character.meta, name } });

  const openViewer = () => {
    const src = character.meta.portrait;
    const link = character.meta.portraitCredit?.link;
    showImageViewer([portraitViewerImage(character.meta)], 0, [
      ...(link ? [{ label: 'View post', onClick: () => window.open(link, '_blank', 'noopener') }] : []),
      { label: 'Change', onClick: picker.open },
      { label: 'Download', onClick: () => downloadPortrait(src, portraitFilename(character.meta.name, src)) },
      { label: 'Remove', tone: 'danger', onClick: picker.clear },
    ]);
  };

  return (
    <>
      <IdentityBlock
        tour={TUT.SHEET_IDENTITY}
        image={character.meta.portrait}
        imageAlt="Portrait"
        icon={portraitIcon(character)}
        imageTitle={character.meta.portrait ? 'View portrait' : 'Add a portrait'}
        onImage={character.meta.portrait ? openViewer : picker.open}
        hue={classHue(character)}
        seed={character.id}
        life={<div ref={lifeRef} />}
        name={character.meta.name}
        onName={rename}
        placeholder="Character name"
        dice={{ species: speciesText(character), db, quiet: !nameless, centered: 'phone', size: 28 }}
        sub={<><ClassLine character={character} />{cards.map((c) => ` · ${c.name}`).join('')}</>}
      >
        <div ref={slotRef} className={styles.levelSlot} data-tour={TUT.SHEET_LEVEL} />
      </IdentityBlock>

      {picker.extra}
    </>
  );
}

/** O nome do arquivo para baixar o retrato. */
function portraitFilename(name, src) {
  let ext = 'png';
  if (/^data:/.test(src)) {
    const mime = String(src).slice(5, String(src).indexOf(';'));
    ext = (mime.split('/')[1] || 'png').replace('jpeg', 'jpg');
  } else {
    const m = String(src).match(/\.([a-zA-Z0-9]{2,4})(?:[?#]|$)/);
    if (m) ext = m[1].toLowerCase();
  }
  const base = (name || 'character').trim().replace(/[^\w-]+/g, '-').toLowerCase() || 'character';
  return `${base}-portrait.${ext}`;
}

/** Baixa o retrato: data-URL direto; de outro domínio, pelo arquivo (direto ou wsrv.nl), senão abre numa aba. */
async function downloadPortrait(src, filename) {
  const save = (href) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  if (/^(data|blob):/.test(src)) {
    save(src);
    return;
  }
  try {
    const href = URL.createObjectURL(await fetchImageBlob(src));
    save(href);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch {
    window.open(src, '_blank', 'noopener,noreferrer');
  }
}
