// =============================================================================
// AppMenu: o menu sanduíche do app, o mesmo em todas as telas
// =============================================================================
// O QUE FAZ
//   O botão no alto à direita (DDL-0464). O que é do APP fica sempre em cima, em quatro atalhos na mesma ordem: Glossary, Session,
//   Settings e Help. O que é do que está ABERTO vem embaixo, sob o nome dele, e cada página só passa isso.
//
// FUNÇÕES
//   AppMenu({ subject, items, tour }): `subject` é o nome do que está aberto e `items` as ações dele (as do MenuButton); `tour`
//     põe a âncora do tutorial. Sem ações, só os quatro atalhos.
//   Shortcut({ icon, label, live, onClick }): um atalho; `live` acende o ponto verde.
//
// DECISÕES E ARMADILHAS
//   - Um item fixo novo entra AQUI, e em nenhuma página: antes a parte fixa estava escrita em três menus, com a ordem diferente em
//     cada um. O teste appMenu.test.js recusa uma página sem o AppMenu e um atalho escrito fora dele.
//   - Três perguntas decidem o lugar de uma função: é do app? atalho. É do que está aberto? embaixo, com o nome. É deste momento do
//     jogo (turno, rolagem, PV)? nunca no menu, já tem o lugar dela na tela.
//   - O que apaga é o último, depois de uma linha: na cena, "Delete scene" era o item mais perto do dedo.
//   - As ações de cada coisa moram num lugar só (characterActions, dmActions), lidas também pelo ⋯ dos cards.
//   - Com uma versão nova esperando, o botão ganha um ponto e o menu o "Update now": é o caminho de quem está em combate, numa
//     sessão, ou tocou em "Later" (DDL-0479).
//   - Session vai direto a ler o código quando não há nada a mostrar: nem sessão, nem campanha guardada, nem o lado do mestre.
// -----------------------------------------------------------------------------

import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { applyUpdate, getUpdateState, subscribeUpdate } from '../../appUpdate';
import { openGlossary } from '../../store/glossaryStore';
import useCampaignKeys from '../../store/campaignKeys';
import useSessionStore, { useInSession } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { TUT } from '../../tutorial/anchors';
import SessionPanel from '../session/SessionPanel';
import HelpMenu from './HelpMenu';
import Icon from './Icon';
import MenuButton from './MenuButton';
import SettingsPanel from './SettingsPanel';
import { buttonClass } from './buttonClass';
import { menu } from './dialog';
import styles from './AppMenu.module.css';

/** Um atalho fixo. */
function Shortcut({ icon, label, live = false, onClick }) {
  return (
    <button type="button" role="menuitem" className={live ? `${styles.shortcut} ${styles.live}` : styles.shortcut} data-press onClick={onClick}>
      <Icon name={icon} />
      {label}
    </button>
  );
}

/**
 * O menu do app.
 * @param {{ subject?: string, items?: Array<object>, tour?: boolean }} props
 */
export default function AppMenu({ subject = '', items = [], tour = false }) {
  const navigate = useNavigate();
  const live = useInSession();
  const { ready: fresh } = useSyncExternalStore(subscribeUpdate, getUpdateState);
  const guest = useSessionStore((s) => !!s.guest);
  const known = useCampaignKeys((s) => Object.keys(s.cards).length > 0);
  const dm = useSettingsStore((s) => s.experimental);
  const openSession = () => (live || guest || known || dm ? menu({ title: 'Session', maxWidth: 480, content: <SessionPanel /> }) : navigate('/join'));
  const go = (close, run) => () => {
    close();
    run();
  };
  return (
    <MenuButton
      wide
      buttonClassName={buttonClass({ icon: true })}
      buttonTitle="Menu"
      dataTour={tour ? TUT.SHEET_MENU : undefined}
      items={items}
      top={(close) => (
        <>
          <div className={styles.shortcuts}>
            <Shortcut icon="glossary" label="Glossary" onClick={go(close, openGlossary)} />
            <Shortcut icon="session" label={live ? 'In session' : 'Session'} live={live} onClick={go(close, openSession)} />
            <Shortcut icon="settings" label="Settings" onClick={go(close, () => menu({ title: 'Settings', maxWidth: 720, content: <SettingsPanel /> }))} />
            <Shortcut icon="help" label="Help" onClick={go(close, () => menu({ title: 'Help', content: <HelpMenu /> }))} />
          </div>
          {fresh && (
            <button type="button" role="menuitem" className={styles.fresh} data-press onClick={go(close, () => applyUpdate())}>
              <strong>Update now</strong>
              <span>A new version of FlyBy is here</span>
            </button>
          )}
          {items.length > 0 && subject && <div className={styles.subject} role="presentation">{subject}</div>}
        </>
      )}
    >
      <span aria-hidden="true" className={fresh ? styles.dotted : undefined}><Icon name="menu" /></span>
    </MenuButton>
  );
}
