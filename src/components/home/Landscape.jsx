// =============================================================================
// Landscape: o desenho da paisagem de uma campanha (coverArt.js)
// =============================================================================
// O QUE FAZ
//   O céu, a lua ou o sol e as camadas de relevo, num SVG que cobre o lugar que lhe derem.
//
// FUNÇÕES
//   Landscape({ name, hue, className }): `hue` pinta a noite nesse matiz (o fundo do retrato, DDL-0484).
//
// DECISÕES E ARMADILHAS
//   - O id do degradê sai do nome e do matiz: dois desenhos na mesma página não dividem o céu.
//   - Cada plano leva `--far` (0 a lua, 3 o mais perto): quem quer profundidade o move por ela no CSS (LivePortrait).
// -----------------------------------------------------------------------------

import { H, W, landscapeOf, seedOf } from './coverArt';

/** A paisagem tirada do nome. */
export default function Landscape({ name, hue = null, className }) {
  const { sky, orb, stars, layers } = landscapeOf(name, hue);
  const id = `sky-${seedOf(name)}-${hue ?? ''}`;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.8" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id})`} />
      <g style={{ '--far': 0 }}>
        {stars.map((s) => <circle key={`${s.x}-${s.y}`} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity="0.75" />)}
        <circle cx={orb.x} cy={orb.y} r={orb.r * 2.1} fill={orb.fill} opacity="0.13" />
        <circle cx={orb.x} cy={orb.y} r={orb.r} fill={orb.fill} />
        {orb.moon && <circle cx={orb.x + orb.r * 0.42} cy={orb.y - orb.r * 0.24} r={orb.r * 0.86} fill={sky[0]} opacity="0.92" />}
      </g>
      {layers.map((l, i) => <path key={l.d} d={l.d} fill={l.fill} style={{ '--far': i + 1 }} />)}
      {layers.some((l) => l.sea) && [0, 1, 2, 3].map((i) => <rect key={i} x={orb.x - 16 + i * 3} y={108 + i * 6} width={32 - i * 6} height="1.4" rx="0.7" fill={orb.fill} opacity={0.6 - i * 0.1} />)}
    </svg>
  );
}
