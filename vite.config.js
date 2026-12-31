// =============================================================================
// vite.config: configuração do Vite e do Vitest
// =============================================================================
// O QUE FAZ
//   O plugin do React com o React Compiler (via babel), a PWA (vite-plugin-pwa), os pedaços em que o app sai e a configuração
//   de teste do Vitest. Referência:
//   https://vite.dev/config/ e https://vite-pwa-org.netlify.app/
//
// FUNÇÕES
//   part(name, test, priority, more): um pedaço do app; `$initial` é só o que abre com ele.
//
// DECISÕES E ARMADILHAS
//   - O app sai em pedaços por camada, do que menos muda ao que mais muda: uma versão nova baixa só os que mudaram. Medido em
//     quatro versões seguidas: de 1,44 MB para 0,26 a 0,86 MB. Três peças juntas: os pedaços (`PARTS`), o mapa de importação
//     (`chunkImportMap`: um pedaço cita o outro por um nome fixo, e a mudança de um não troca o nome dos demais) e
//     `minifyInternalExports` desligado (os nomes curtos das exportações mudavam em arquivos que não mudaram).
//   - A prioridade maior leva também as dependências: a ordem de PARTS vai das bibliotecas às telas, senão um pedaço de baixo
//     importaria um de cima.
//   - Duas páginas: a do app e a `move.html`, que recebe quem vem do endereço antigo (src/move).
//   - O Vitest exclui 'DnD Source Material/**': o snapshot do 5etools
//     traz os testes jest DELES, e coletá-los quebra a suíte. Exclui também
//     as pastas ocultas: uma worktree dentro delas é uma cópia inteira do projeto, e a suíte rodava em dobro.
//   - O Vitest roda em threads (`pool: 'threads'`), não em processos: medido, 10 s contra 13,6 s na suíte inteira,
//     estável em três rodadas.
//   - Com o React Compiler, o grafo de módulos sobrevive a um reload no HMR: um
//     aviso de ordem de hooks no dev pede uma ABA NOVA antes de virar bug.
//   - PWA: o service worker só existe no BUILD (o dev segue sem ele). Ele
//     pré-cacheia o app inteiro, inclusive o pacote SRD e o PDF, para abrir sem
//     rede; o compêndio de uma fonte do usuário NÃO entra no cache dele (já mora
//     no IndexedDB, com o sync por SHA). Por isso o limite de tamanho sobe: o
//     chunk principal e o pacote SRD passam dos 2 MB padrão do Workbox.
//   - Os retratos GPL embutidos (public/portraits-licensed/) são WebP e
//     ficam FORA do precache (2,7 MB): entram no cache em tempo de execução quando
//     aparecem numa faixa (CacheFirst), e daí em diante abrem sem rede.
//   - Das fontes do tema papel, só o subconjunto LATINO entra no precache (cerca
//     de 113 KB): os outros alfabetos só aparecem em nome raro e vêm sob demanda.
//   - `autoUpdate`: o worker novo assume assim que baixa (skipWaiting), e um
//     reload comum já traz a versão nova. O registro é do app (`injectRegister:
//     false`, `virtual:pwa-register` em src/appUpdate.js): o aviso com Reload, a
//     checagem ao voltar ao app e a recarga por pedaço perdido moram lá; o script
//     injetado antes só registrava e nunca avisava.
//   - `skipWaiting` e `clientsClaim` ficam EXPLÍCITOS no workbox: o plugin só os
//     liga sozinho com `injectRegister` 'auto' ou nulo. Com o 'script-defer' de
//     antes, o worker novo ficava esperando até TODA aba do app fechar, o que no
//     celular quase nunca acontece; reload não o soltava, e só limpar os dados do
//     site resolvia (medido no preview).
//   - O `navigateFallback` responde qualquer rota com o index.html, como o rewrite
//     do Firebase; a query (`?fonte=`) segue na URL e o app a lê igual.
//   - O manifesto não usa marca da Wizards no nome nem na descrição: é o texto
//     da tela de instalação.
//   - No iPhone, o app da Tela de Início tem armazenamento SEPARADO do Safari e
//     escapa da limpeza de 7 dias; é a correção que o README indica.
// -----------------------------------------------------------------------------

import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { VitePWA } from 'vite-plugin-pwa'

const BG = '#16171d'

const part = (name, test, priority, more = { tags: ['$initial'] }) => ({ name, test, priority, ...more })

const PARTS = [
  part('vendor', /node_modules/, 90),
  part('pdf-library', /node_modules[\\/](?!jsqr|uqr|workbox|vite)/, 85, {}),
  part('tables', /src[\\/].*(icons|srdActivities|compendiumUuids|sourceNames|srdRenames)Data\.js/, 80),
  part('engine', /src[\\/](engine|schema)[\\/]/, 70),
  part('state', /src[\\/](data|store|session|hooks|heroes)[\\/]/, 60),
  part('common', /src[\\/]components[\\/]common[\\/]/, 55),
  part('session', /src[\\/]components[\\/]session[\\/]/, 50),
  part('builder', /src[\\/](components[\\/]builder|selector)[\\/]/, 40),
  part('play', /src[\\/](components[\\/]play|dice3d)[\\/]/, 30),
  part('dm', /src[\\/]components[\\/]adventures[\\/]/, 20),
]

export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['logo.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'FlyBy',
        short_name: 'FlyBy',
        description: 'Create and play characters, and run the game, for the 5th edition fantasy roleplaying game (2024 rules).',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: BG,
        theme_color: BG,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-wght-*.woff2'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/portraits-licensed/'),
            handler: 'CacheFirst',
            options: { cacheName: 'portraits-licensed', expiration: { maxEntries: 300 } },
          },
        ],
      },
    }),
  ],
  build: {
    chunkImportMap: true,
    rolldownOptions: { input: { index: 'index.html', move: 'move.html' }, output: { codeSplitting: { groups: PARTS }, minifyInternalExports: false } },
  },
  test: {
    pool: 'threads',
    exclude: [...configDefaults.exclude, 'DnD Source Material/**', '**/.*/**', 'testing/ui/**', 'testing/media/**', 'test-results/**'],
  },
})
