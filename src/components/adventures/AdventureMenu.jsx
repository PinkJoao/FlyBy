// =============================================================================
// AdventureMenu: o menu sanduíche das páginas da aventura e da cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O mesmo menu do topo da Home e da ficha (DDL-0367): os itens da página (exportar ou apagar a
//   aventura, apagar a cena) e os de sempre: o glossário, Settings (com a fonte de dados), About e
//   o feedback.
//
// FUNÇÕES
//   AdventureMenu({ items }): o botão do menu; `items` são os da página, antes dos comuns.
//   replayTutorials(): liga e zera os tutoriais.
//
// DECISÕES E ARMADILHAS
//   - Os itens comuns seguem o padrão de menus do app (AppMenus, DDL-0098): Settings abre a janelinha
//     com o SettingsMenu, a mesma da Home e da ficha.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import MenuButton from '../common/MenuButton';
import Icon from '../common/Icon';
import { SettingsMenu } from '../common/AppMenus';
import { buttonClass } from '../common/buttonClass';
import { menu } from '../common/dialog';
import { openGlossary } from '../../store/glossaryStore';
import useTutorialStore from '../../store/tutorialStore';
import { FEEDBACK_URL } from '../../feedback';

/**
 * O menu sanduíche da aventura e da cena.
 * @param {{ items?: Array<object> }} props
 */
export default function AdventureMenu({ items = [] }) {
  const navigate = useNavigate();
  const setTutEnabled = useTutorialStore((s) => s.setEnabled);
  const resetTutorials = useTutorialStore((s) => s.resetSeen);
  const replayTutorials = () => {
    setTutEnabled(true);
    resetTutorials();
  };
  return (
    <MenuButton
      buttonClassName={buttonClass({ icon: true })}
      buttonTitle="Menu"
      items={[
        ...items,
        { label: 'Glossary', sub: 'Search every rule, spell, item and feature', onClick: openGlossary },
        { label: 'Settings', sub: 'Game data, theme, creation guide and tutorials', onClick: () => menu({ title: 'Settings', content: <SettingsMenu onReplayTutorials={replayTutorials} /> }) },
        { label: 'About FlyBy', sub: 'Version, credits and licenses', onClick: () => navigate('/about') },
        { label: 'Feedback / report a bug', sub: 'Sends an e-mail', href: FEEDBACK_URL },
      ]}
    >
      <span aria-hidden="true"><Icon name="menu" /></span>
    </MenuButton>
  );
}
