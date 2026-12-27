// =============================================================================
// FoldedSheet: a ficha dobrada na linha do topo
// =============================================================================
// O QUE FAZ
//   O que da identidade continua à vista ao rolar: o retrato vira um medalhão com os PV, a CA fica num escudo ao lado, e, com espaço,
//   entram o nome e a linha de baixo. No jogo o medalhão sente o mesmo que o retrato: o líquido, o golpe, as marcas da metade, a imagem sem cor
//   a zero, o anel dos temporários. Um selo diz a concentração ou a condição, e um contorno, a vez na mesa. Sem PV (a cena, a aventura, a
//   campanha), é a imagem e o nome.
//
// FUNÇÕES
//   FoldedSheet(props): `hp` ({ current, max, temp }), `live` (no jogo), `onHp` (a janela dos PV), `ac` com `acRows` (a soma), `ward`, `status`
//     ([{ id, label }], a concentração primeiro), `turn` (é a vez dele), `src`, `icon` (null: só a paisagem), `hue` (null: as cores do
//     nome, como a capa na tela inicial), `seed`, `name`, `sub`.
//   AcSum({ ac, rows, empty }): a soma da CA, na janela que o escudo abre.
//
// DECISÕES E ARMADILHAS
//   - No celular o escudo da CA não cabe com o Build | Play no centro: a CA fica na janela dos PV, a um toque.
//   - Sem `onHp`, tocar no medalhão volta ao alto da página; com ela, "Back to the top" está dentro da janela dos PV.
//   - Em Build é o máximo, sem líquido: não há PV gastos ali.
//   - O selo é um só: com concentração e condição, o da concentração; a janela dos PV lista todas.
//   - As marcas, o anel e o golpe são os do PortraitLife (`small`): um lugar só diz como um retrato sofre.
//   - O contorno da vez é o único movimento que se repete, e só no medalhão; com "reduzir movimento" ele fica parado.
// -----------------------------------------------------------------------------

import { conditionIcon } from './conditionIcon';
import { menu } from './dialog';
import Icon from './Icon';
import LiquidFill from './LiquidFill';
import { pageTop } from './pageTop';
import PortraitLife from './PortraitLife';
import { CardRows } from './StatCard';
import Thumb from './Thumb';
import Landscape from '../home/Landscape';
import styles from './FoldedSheet.module.css';

/** A soma da CA. */
function AcSum({ ac, rows, empty }) {
  return (
    <div className={styles.sum}>
      <strong>{ac}</strong>
      <CardRows rows={rows} empty={empty} />
    </div>
  );
}

/**
 * A ficha dobrada.
 * @param {{ src?: string|null, icon?: string|null, hue: number|null, seed: string, name: string, sub?: any, hp?: object|null, live?: boolean, onHp?: Function|null, ac?: number|null, acRows?: Array, acEmpty?: string|null, ward?: boolean, status?: Array<{ id: string, label: string }>, turn?: boolean }} props
 */
export default function FoldedSheet({ src = null, icon = 'portrait', hue, seed, name, sub = null, hp = null, live = false, onHp = null, ac = null, acRows = [], acEmpty = null, ward = false, status = [], turn = false }) {
  const says = hp && [`${hp.current}${live ? ` of ${hp.max}` : ''} hit points`, hp.temp > 0 && `${hp.temp} temporary`, ...status.map((s) => s.label), turn && 'your turn'].filter(Boolean).join(', ');
  const label = onHp ? says : [says, 'Back to the top'].filter(Boolean).join('. ');
  const cls = [styles.medal, turn && styles.turn, hp && styles.counts].filter(Boolean).join(' ');
  return (
    <div className={styles.folded}>
      <button type="button" className={cls} style={{ '--hue': hue ?? 270 }} onClick={onHp ? () => onHp({ top: true }) : pageTop} title={onHp ? 'Take damage, heal or spend hit dice' : 'Back to the top'} aria-label={label} data-stage="" data-medal="">
        <span className={styles.face} data-tilt-face="">
          <Landscape name={seed} hue={hue} className={styles.scene} />
          {(src || icon) && <Thumb src={src} icon={icon} width={66} className={styles.figure} />}
          <span className={styles.flash} data-flash="" aria-hidden="true" />
        </span>
        {live && hp?.max > 0 && <span className={styles.liquid}><LiquidFill v={hp} /></span>}
        {live && hp && <PortraitLife hp={hp} ward={ward} small />}
        {hp && <b className={styles.hp} aria-hidden="true">{hp.current}{live && <small>/{hp.max}</small>}</b>}
        {status.length > 0 && <span className={status[0].id === 'concentration' ? `${styles.pip} ${styles.focus}` : styles.pip} aria-hidden="true"><Icon name={conditionIcon(status[0].id)} /></span>}
      </button>
      {ac != null && (
        <button type="button" className={styles.shield} onClick={() => menu({ title: 'Armor Class', maxWidth: 360, content: <AcSum ac={ac} rows={acRows} empty={acEmpty} /> })} title="Where the armor class comes from" aria-label={`Armor Class ${ac}`}>
          <svg viewBox="0 0 36 40" aria-hidden="true" focusable="false"><path d="M18 2 33 7v13c0 9-6 15-15 18C9 35 3 29 3 20V7z" /></svg>
          <b aria-hidden="true">{ac}</b>
        </button>
      )}
      <span className={styles.name} data-fold-name="" aria-hidden="true">
        <b>{name}</b>
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}
