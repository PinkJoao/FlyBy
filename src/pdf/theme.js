// =============================================================================
// theme: os três visuais da ficha PDF (claro, pergaminho e escuro)
// =============================================================================
// O QUE FAZ
//   As cores e as famílias de fonte da ficha. Os visuais diferem SÓ no
//   fundo e nos tons que acompanham o papel: a tipografia (Cinzel nos títulos,
//   Alegreya no texto) é a mesma. O claro e o escuro levam as cores dos temas do app.
//
// FUNÇÕES
//   themeFor(id): o tema pelo id, com o branco como reserva.
//   lookForApp(appTheme): o visual que combina com o tema do app ('light', 'dark' ou 'paper').
//
// DECISÕES E ARMADILHAS
//   - `red` é a cor do destaque, qualquer que seja: vermelho no pergaminho, o roxo do app nos outros. Nada de logo, arte ou marca.
//   - O claro se chama 'white' no que está gravado nos aparelhos, e "Light" na tela.
//   - `margin` é o texto do alto e do pé da folha: no pergaminho ele cai na borda escura, e o `muted` ali não se lia.
//   - `edge` é a cor da borda envelhecida do pergaminho; no branco ela é a do
//     papel e a borda some.
// -----------------------------------------------------------------------------

export const FONTS = { title: 'Cinzel', body: 'Alegreya' };

export const THEMES = {
  white: {
    id: 'white',
    page: '#ffffff',
    edge: '#ffffff',
    ink: '#14101c',
    muted: '#645d6f',
    margin: '#645d6f',
    red: '#8420d3',
    redSoft: '#f3e9fd',
    rule: '#d3ccdc',
    panel: '#f7f6f9',
    stripe: '#f6f2fb',
    box: '#ffffff',
  },
  parchment: {
    id: 'parchment',
    page: '#f5ead0',
    edge: '#d6b47c',
    ink: '#2a1c10',
    muted: '#6f5a40',
    margin: '#513f27',
    red: '#7d1a17',
    redSoft: '#ead2b4',
    rule: '#b8955e',
    panel: '#eedcb6',
    stripe: '#ead7ae',
    box: '#f8eed6',
  },
  dark: {
    id: 'dark',
    page: '#16171d',
    edge: '#16171d',
    ink: '#f3f4f6',
    muted: '#a5abb5',
    margin: '#a5abb5',
    red: '#c084fc',
    redSoft: '#2d2440',
    rule: '#454856',
    panel: '#1c1d25',
    stripe: '#262833',
    box: '#1f2029',
  },
};

/** O visual que combina com cada tema do app. */
const FOR_APP = { light: 'white', paper: 'parchment', dark: 'dark' };

/** O visual para quem ainda não escolheu nenhum: o do tema em que o app está. */
export function lookForApp(appTheme) {
  return FOR_APP[appTheme] ?? 'parchment';
}

/** O tema pelo id, com o branco como reserva. */
export function themeFor(id) {
  return THEMES[id] ?? THEMES.white;
}
