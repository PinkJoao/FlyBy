// =============================================================================
// main: o ponto de entrada, que monta o App com o router
// =============================================================================
// O QUE FAZ
//   Carrega as fontes e o CSS global, aplica o tema gravado (o script inline do
//   index.html já pôs o `data-theme`; aqui entra a cor da barra do sistema) e
//   passa a acompanhar o modo do aparelho para a escolha 'system' (src/theme.js).
//   Liga a roda do mouse nas faixas que rolam de lado (src/wheelScroll.js) e o atalho
//   "/" que foca a busca da tela (src/searchShortcut.js), as janelas acima do teclado do celular (src/keyboard.js) e a conta de uso (src/usage.js).
//   Registra o service worker e o aviso de versão nova (src/appUpdate.js, o
//   UpdateOverlay montado ao lado do App).
//
// DECISÕES E ARMADILHAS
//   - As fontes do tema papel (Cinzel e Alegreya, OFL-1.1, via @fontsource) são
//     importadas para todos, mas o navegador só baixa uma fonte quando algum
//     texto a usa: quem não usa o tema papel não paga nada além do precache da
//     PWA (vite.config.js, só o subconjunto latino).
// -----------------------------------------------------------------------------

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/cinzel/wght.css'
import '@fontsource-variable/alegreya/wght.css'
import '@fontsource-variable/alegreya/wght-italic.css'
import './index.css'
import './motion.css'
import './decor.css'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import UpdateOverlay from './components/common/UpdateOverlay'
import useSettingsStore from './store/settingsStore'
import { applyMotion } from './motion'
import { applyTheme, watchSystemTheme } from './theme'
import { installWheelToHorizontal } from './wheelScroll'
import { installSearchShortcut } from './searchShortcut'
import { installKeyboard } from './keyboard'
import { installAppUpdates } from './appUpdate'
import { startUsage } from './usage'

applyTheme(useSettingsStore.getState().theme)
applyMotion(useSettingsStore.getState().motion)
watchSystemTheme(() => useSettingsStore.getState().theme)
installWheelToHorizontal()
installSearchShortcut()
installKeyboard()
installAppUpdates(registerSW)
startUsage()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
    <UpdateOverlay />
  </StrictMode>,
)
