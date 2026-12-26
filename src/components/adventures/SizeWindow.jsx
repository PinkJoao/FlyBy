// =============================================================================
// SizeWindow: a criatura no tamanho dela, ao lado de uma pessoa, na grade
// =============================================================================
// O QUE FAZ
//   O toque em "Large Giant" abre a grade de 5 pés vista de cima, com uma pessoa e a criatura no espaço que ela ocupa. Com jogadores na
//   sessão, "Show to the players" manda o desenho como qualquer outra imagem (DDL-0484).
//
// FUNÇÕES
//   SizeWindow({ space, name, art, hue }): a janela; `space` vem do spaceOf. Quem a abre é o sizeDialog.
//   drawSize(canvas, props): o desenho, o mesmo para a tela e para os jogadores.
//   gridFor(feet): por dentro, quantos quadrados a cena tem, e onde cada um fica. picture(src): a imagem que o canvas pode ler, ou null.
//   iconImage(name, color): um ícone do app como imagem. load(...): por dentro, espera a imagem.
//
// DECISÕES E ARMADILHAS
//   - Um canvas, e não HTML: o que o mestre vê é exatamente o que os jogadores recebem.
//   - Uma imagem da internet só entra se o site deixa (CORS): sem isso o canvas não pode ser lido depois. Aí vale o ícone.
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import useSessionStore, { showPicture } from '../../store/sessionStore';
import Button from '../common/Button';
import { ICONS } from '../common/iconsData';
import { notify } from '../common/notify';
import styles from './SizeWindow.module.css';

const W = 720;
const H = 520;
const PERSON = 5;

/** Os quadrados da cena, e o centro de cada um dos dois. */
function gridFor(feet) {
  const own = Math.max(1, feet / 5);
  const cols = Math.ceil(own) + 4;
  const cell = Math.min(W / cols, (H - 88) / (Math.ceil(own) + 1.5));
  const left = (W - cell * (own + 2)) / 2;
  const floor = H - 88 - (H - 88 - cell * own) / 2;
  return { cell, person: [left + cell / 2, floor - cell / 2], other: [left + cell * (2 + own / 2), floor - (cell * own) / 2] };
}

const load = (src, cors) => new Promise((done) => {
  const img = new Image();
  if (cors) img.crossOrigin = 'anonymous';
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});
const picture = (src) => (src ? load(src, /^https?:/.test(src)) : Promise.resolve(null));
const iconImage = (name, color) => {
  const { viewBox, body } = ICONS[name] ?? ICONS.portrait;
  return load(`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="${viewBox}" color="${color}">${body}</svg>`)}`, false);
};

/** Desenha a cena. */
async function drawSize(canvas, { feet, name, art, hue }) {
  const g = canvas.getContext('2d');
  const [img, icon, person] = await Promise.all([picture(art?.src), iconImage(art?.icon ?? 'portrait', `hsl(${hue} 80% 86%)`), iconImage('portrait', '#e8e6f0')]);
  const { cell, person: at, other } = gridFor(feet);
  g.fillStyle = '#1c1d25';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.13)';
  g.lineWidth = 2;
  for (let x = (at[0] - cell / 2) % cell; x < W; x += cell) g.strokeRect(x, -4, 0.01, H - 84);
  for (let y = (at[1] - cell / 2) % cell; y < H - 88; y += cell) g.strokeRect(-4, y, W + 8, 0.01);
  const token = (x, y, r, tint, image, cover) => {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = `hsl(${tint} 34% 22%)`;
    g.fill();
    g.clip();
    if (image && cover) {
      const k = Math.max((r * 2) / image.width, (r * 2) / image.height);
      g.drawImage(image, x - (image.width * k) / 2, y - r, image.width * k, image.height * k);
    } else if (image) g.drawImage(image, x - r * 0.62, y - r * 0.62, r * 1.24, r * 1.24);
    g.restore();
    g.beginPath();
    g.arc(x, y, r - 2, 0, Math.PI * 2);
    g.strokeStyle = `hsl(${tint} 62% 60%)`;
    g.lineWidth = 5;
    g.stroke();
  };
  token(at[0], at[1], cell / 2 - 5, 224, person, false);
  token(other[0], other[1], (cell * feet) / 10 - 5, hue, img ?? icon, !!img);
  g.fillStyle = '#e8e6f0';
  g.textAlign = 'center';
  g.font = '600 32px system-ui, sans-serif';
  g.fillText('A person', Math.max(80, at[0]), H - 46);
  g.fillText(name, Math.min(W - 165, other[0]), H - 46, 320);
  g.fillStyle = '#a9abb8';
  g.font = '28px system-ui, sans-serif';
  g.fillText(`${PERSON} ft`, Math.max(80, at[0]), H - 12);
  g.fillText(`${feet} by ${feet} ft`, Math.min(W - 165, other[0]), H - 12);
}

/** A janela do tamanho. */
export default function SizeWindow({ space, name, art, hue }) {
  const ref = useRef(null);
  const players = useSessionStore((s) => Object.keys(s.host?.seats ?? {}).length > 0);
  useEffect(() => {
    drawSize(ref.current, { feet: space.feet, name, art, hue });
  }, [space, name, art, hue]);
  return (
    <div className={styles.box}>
      <canvas ref={ref} width={W} height={H} className={styles.scene} role="img" aria-label={`${name}, ${space.size}, beside a person on the grid`} />
      <p className={styles.note}>{space.size}: it controls a space of {space.feet} by {space.feet} feet.</p>
      {players && <Button block onClick={() => notify(showPicture(ref.current.toDataURL('image/webp', 0.85)) ? 'The players can see it' : 'This picture cannot be sent')}>Show to the players</Button>}
    </div>
  );
}
