// =============================================================================
// HelpMenu: a janela Help do menu do app
// =============================================================================
// O QUE FAZ
//   O tutorial da tela aberta, o da sessão (SessionLesson), todos de novo, o feedback e o About.
//
// FUNÇÕES
//   HelpMenu(): a lista.
//     replay(): zera os tutoriais e passa os desta tela; sem nenhum aqui, avisa que eles voltam nas outras.
//
// DECISÕES E ARMADILHAS
//   - "Show me this screen" só aparece quando a tela tem tutorial (toursHere): a lista de personagens não tem.
//   - Ligar e desligar os tutoriais é uma preferência, e mora em Settings > Characters.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FEEDBACK_URL } from '../../feedback';
import { replayAll, startHere, toursHere } from '../../store/tutorialStore';
import { openLesson } from '../session/lessonDialog';
import MenuList from './MenuList';
import { notify } from './notify';

export default function HelpMenu() {
  const navigate = useNavigate();
  const [here] = useState(() => toursHere().length > 0);
  const replay = () => {
    if (!replayAll()) notify('Each screen shows its tutorial again when you open it');
  };
  return (
    <MenuList
      items={[
        ...(here ? [{ label: 'Show me this screen', sub: 'A short walkthrough of what is open now', onClick: startHere }] : []),
        { label: 'How a session works', sub: 'Playing with the phones connected, step by step', onClick: () => openLesson('player') },
        { label: 'Replay all tutorials', sub: 'Each screen shows its own again', onClick: replay },
        { label: 'Send feedback', sub: 'A bug, an idea or a question, on GitHub', href: FEEDBACK_URL },
        { label: 'About FlyBy', sub: 'Version, credits and licenses', onClick: () => navigate('/about') },
      ]}
    />
  );
}
