// =============================================================================
// CombatSection: as ações que todo combatente tem no painel de combate do mestre (DDL-0416)
// =============================================================================
// O QUE FAZ
//   A seção "In combat" no desenho das seções da aba Actions (o painel e as linhas do SpellbookTab): o que vem antes
//   (`children`, o ataque de oportunidade de um monstro) e a linha "Leave combat", que tira o combatente da ordem de
//   iniciativa (fugiu, se rendeu, a fase acabou). A mesma seção no monstro, no NPC e no jogador.
//
// FUNÇÕES
//   CombatSection({ name, onLeave, aside, children }): a seção; `aside` vai ao lado do título (a Tag "Reaction used").
//
// DECISÕES E ARMADILHAS
//   - "Leave combat" era um botão solto na cabeça da ficha (DDL-0384); virou uma ação como as outras (o pedido do dono): fica
//     onde o mestre procura o que o combatente faz, e também no jogador, que não tinha. O useSceneActions pergunta antes.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import rows from '../builder/SpellbookTab.module.css';
import scene from './ScenePlay.module.css';

/**
 * As ações que todo combatente tem.
 * @param {{ name: string, onLeave: () => void, aside?: any, children?: any }} props
 */
export default function CombatSection({ name, onLeave, aside = null, children = null }) {
  return (
    <section className={rows.panel}>
      <div className={rows.panelHead}>
        <span className={rows.panelTitle}>In combat</span>
        {aside}
      </div>
      <ul className={rows.list}>
        {children}
        <li className={rows.row}>
          <span className={rows.rowHit}>
            <span className={rows.rowText}>
              <span className={rows.rowName}>Leave combat</span>
              <span className={scene.muted}>{`Takes ${name} out of the initiative order: fled, surrendered or the phase ended. Hit points and conditions stay.`}</span>
            </span>
          </span>
          <div className={rows.rowSide}>
            <Button size="sm" onClick={onLeave} title={`Take ${name} out of the initiative order`}>Leave</Button>
          </div>
        </li>
      </ul>
    </section>
  );
}
