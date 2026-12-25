// =============================================================================
// CreatureRow: a linha de uma criatura numa lista do mestre
// =============================================================================
// O QUE FAZ
//   O token, o nome com as etiquetas, uma linha de detalhe e o ⋯, com o CSS da lista da Home.
//
// FUNÇÕES
//   CreatureRow({ art, name, sub, tags, onOpen, menu, motionKey }): `tags`: os textos das etiquetas; `motionKey`: o id da useListMotion.
// -----------------------------------------------------------------------------

import roster from '../../pages/Home.module.css';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import Tag from '../common/Tag';
import Token from '../common/Token';
import { buttonClass } from '../common/buttonClass';
import styles from './AdventureTabs.module.css';

export default function CreatureRow({ art, name, sub, tags = [], onOpen, menu, motionKey }) {
  return (
    <li className={roster.card} data-motion-key={motionKey}>
      <button type="button" className={roster.cardMain} data-press onClick={onOpen}>
        <Token art={art} size={44} />
        <span className={roster.info}>
          <span className={styles.titleRow}>
            <span className={roster.name}>{name || 'Unnamed'}</span>
            {tags.map((t) => <Tag key={t}>{t}</Tag>)}
          </span>
          <span className={`${roster.sub} ${roster.subPlain}`}>{sub}</span>
        </span>
      </button>
      {menu && (
        <div className={roster.cardActions}>
          <MenuButton buttonClassName={buttonClass({ icon: true, size: 'sm' })} buttonTitle="Options" items={menu}>
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      )}
    </li>
  );
}
