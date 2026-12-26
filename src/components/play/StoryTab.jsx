// =============================================================================
// StoryTab: as notas do jogador e quem o personagem é, durante o jogo
// =============================================================================
// O QUE FAZ
//   Em cima, as notas (o mesmo bloco da Biography), prontas para anotar um nome ou uma pista. Embaixo, só para ler: os traços, a aparência com
//   os detalhes e a história escritos em Build (DDL-0491).
//
// FUNÇÕES
//   Read(props): um cartão de leitura.
//   StoryTab({ character, where, onIdentity, onBuild }): a aba; `where` é a campanha da sessão ligada, que a nota leva junto da data;
//     `onIdentity` recebe um patch de `identity`; `onBuild` leva à outra vista da ficha.
//
// DECISÕES E ARMADILHAS
//   - As notas vêm primeiro: são o que se faz aqui no meio do jogo. O resto se consulta.
//   - O que está em branco não aparece; sem nada escrito, um convite único para Build.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import Looks from '../common/LooksPanel';
import { LOOKS } from '../common/looks';
import NotesBlock from '../common/NotesBlock';
import { TRAITS, linesOf } from '../common/traits';
import { TUT } from '../../tutorial/anchors';
import styles from './StoryTab.module.css';

/** Um bloco de leitura. */
function Read({ icon, title, children }) {
  return (
    <section className={styles.read}>
      <h4 className={styles.name}><Icon name={icon} />{title}</h4>
      {children}
    </section>
  );
}

/** A aba. */
export default function StoryTab({ character, where = null, onIdentity, onBuild }) {
  const identity = character.identity ?? {};
  const has = (key) => !!String(identity[key] ?? '').trim();
  const traits = TRAITS.filter((f) => has(f.key));
  const looks = has('appearance') || LOOKS.some((f) => has(f.key));
  const empty = !traits.length && !looks && !has('backstory');
  return (
    <div className={styles.tab}>
      <section className={styles.section} data-tour={TUT.PLAY_STORY}>
        <div className={styles.head}>
          <h3>Notes</h3>
          <span>Only you see them.</span>
        </div>
        <NotesBlock characterId={character.id} identity={identity} where={where} onChange={onIdentity} />
      </section>

      <section className={styles.section}>
        <div className={styles.head}>
          <h3>Who they are</h3>
          {!empty && <Button variant="link" onClick={onBuild}>Edit in Build</Button>}
        </div>
        {empty && (
          <div className={styles.empty}>
            <p>Personality, looks and story go here once you write them.</p>
            <Button onPage onClick={onBuild}>Write them in Build</Button>
          </div>
        )}
        {traits.length > 0 && (
          <div className={styles.box}>
            <div className={styles.grid}>
              {traits.map((f) => (
                <Read key={f.key} icon={f.icon} title={f.label}>
                  {linesOf(identity[f.key]).map((text, i) => <p key={i}>{text}</p>)}
                </Read>
              ))}
            </div>
          </div>
        )}
        {looks && (
          <Read icon="portrait" title="Appearance">
            {has('appearance') && <p>{identity.appearance}</p>}
            <Looks identity={identity} />
          </Read>
        )}
        {has('backstory') && <Read icon="stepStory" title="Story"><p>{identity.backstory}</p></Read>}
      </section>
    </div>
  );
}
