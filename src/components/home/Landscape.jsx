// =============================================================================
// Landscape: o desenho da paisagem de uma campanha (coverArt.js)
// =============================================================================
// FUNÇÕES
//   Landscape({ name, className }): o SVG, que cobre o lugar que lhe derem.
//
// DECISÕES E ARMADILHAS
//   - O id do degradê sai do nome: dois desenhos na mesma página não dividem o céu.
// -----------------------------------------------------------------------------

import { H, W, landscapeOf, seedOf } from './coverArt';

/** A paisagem tirada do nome. */
export default function Landscape({ name, className }) {
  const { sky, orb, stars, layers } = landscapeOf(name);
  const id = `sky-${seedOf(name)}`;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.8" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id})`} />
      {stars.map((s) => <circle key={`${s.x}-${s.y}`} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity="0.75" />)}
      <circle cx={orb.x} cy={orb.y} r={orb.r * 2.1} fill={orb.fill} opacity="0.13" />
      <circle cx={orb.x} cy={orb.y} r={orb.r} fill={orb.fill} />
      {orb.moon && <circle cx={orb.x + orb.r * 0.42} cy={orb.y - orb.r * 0.24} r={orb.r * 0.86} fill={sky[0]} opacity="0.92" />}
      {layers.map((l) => <path key={l.d} d={l.d} fill={l.fill} />)}
      {layers.some((l) => l.sea) && [0, 1, 2, 3].map((i) => <rect key={i} x={orb.x - 16 + i * 3} y={108 + i * 6} width={32 - i * 6} height="1.4" rx="0.7" fill={orb.fill} opacity={0.6 - i * 0.1} />)}
    </svg>
  );
}
