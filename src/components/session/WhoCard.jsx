// =============================================================================
// WhoCard: o cartão de quem o jogador toca na ordem do combate
// =============================================================================
// O QUE FAZ
//   O que ele pode saber de quem está na luta: como está, as condições, cada uma com a regra num toque, a última notícia dele, e o ataque, que
//   abre com o alvo já escolhido.
//
// FUNÇÕES
//   WhoCard({ row, last, attack, onCondition }): o conteúdo da janela (showWho, showWho.jsx). `row` é a linha da ordem (combat/orderRows), `last` a última notícia dele ({ who, text, label,
//     total, what }), `attack` ({ label, onClick }) ou null, e `onCondition(id)` abre a regra de uma condição.
//
// DECISÕES E ARMADILHAS
//   - Dos inimigos só o que a mesa mostra: a palavra do ferimento, nunca os PV nem a CA.
// -----------------------------------------------------------------------------

import { conditionId } from '../../engine/playEffects';
import Button from '../common/Button';
import { useDialogClose } from '../common/dialogContext';
import HpBar from '../common/HpBar';
import Tag from '../common/Tag';
import Token from '../common/Token';
import { newsText } from './newsText';
import styles from './Session.module.css';

const SIDE = { ally: ['success', 'Ally'], foe: ['danger', 'Enemy'] };

export default function WhoCard({ row, last, attack, onCondition }) {
  const close = useDialogClose();
  const [tone, side] = SIDE[row.side] ?? ['neutral', 'Not in the fight'];
  return (
    <div className={styles.whoCard}>
      <div className={styles.whoTop}>
        <Token art={row.art} size={56} side={row.side} wound={row.word} hp={row.v?.current ?? null} />
        <div className={styles.whoText}>
          <span className={styles.whoLine}><Tag tone={tone}>{side}</Tag>{row.word && <b>{row.word}</b>}{row.init != null && <span>Initiative {row.init}</span>}</span>
          {row.v && <span className={styles.whoHp}><HpBar v={row.v} /><span>{row.v.current}/{row.v.max} HP</span></span>}
        </div>
      </div>
      {row.conditions.length > 0 && (
        <div className={styles.whoLine} role="group" aria-label={`Conditions of ${row.name}`}>
          {row.conditions.map((name) => {
            const id = conditionId(name.replace(/ \d+$/, ''));
            return id ? <Button key={name} size="sm" onClick={() => onCondition(id)} title={`What ${name} does`}>{name}</Button> : <Tag key={name}>{name}</Tag>;
          })}
        </div>
      )}
      <p className={styles.whoLast}><b>Latest</b> {last ? newsText(last) : 'Nothing seen yet.'}</p>
      {attack && <Button block variant="primary" onClick={() => { close?.(); attack.onClick(); }}>{attack.label}</Button>}
    </div>
  );
}
