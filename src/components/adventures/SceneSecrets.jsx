// =============================================================================
// SceneSecrets: os segredos da cena, escritos em Build e achados em Play (DDL-0399)
// =============================================================================
// O QUE FAZ
//   As descobertas e as pistas numa lista só (a seção Secrets da proposta dos tipos de cena, §6 do
//   docs/DM-SCENE-TYPES-PROPOSAL.md):
//   - SecretsTab, os segredos da aba Finds em Build: cada segredo com o texto e o jeito de achar, um teste (a perícia num
//     menu, a CD, "Passive is enough") ou alguém do elenco que conta;
//   - SceneSecrets, a seção Secrets da aba Finds em Play: cada segredo com o jeito, quem já achou, e "Roll for it" (o
//     painel dos totais, askSecret), "Found" (achado sem rolar), "Revealed" (dito pela pessoa) ou "Hide again".
//
// FUNÇÕES
//   SecretsTab({ scene, adventure, npcs, update, saveNow }): a aba de Build; por dentro, set(id, patch, later), add(),
//     remove(id), setWay(x, way) (o jeito, com a primeira pessoa do elenco quando ainda não há uma).
//   SceneSecrets({ secrets, groups, state, onCheck, onFound, onReveal, onHide }): a seção de Play.
//   SKILLS: as perícias pelo nome, para o menu. WAYS: as opções do jeito de achar.
//
// DECISÕES E ARMADILHAS
//   - O texto grava adiado (`update`, como o Setting); o resto grava na hora (`saveNow`).
//   - Um segredo dito por alguém que saiu do elenco continua na lista, com "someone not in the cast": o mestre decide.
//   - A seção de Play segue o cartão do SceneCast (o mesmo título, a mesma superfície); o achado ganha a borda do accent.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import ChoiceChips from '../common/ChoiceChips';
import ChoiceMenuButton from '../common/ChoiceMenuButton';
import Icon from '../common/Icon';
import Stepper from '../common/Stepper';
import Tag from '../common/Tag';
import Toggle from '../common/Toggle';
import { AutoTextarea } from '../common/RoleplayField';
import { SKILL_LABEL } from '../builder/labels';
import { createSecret } from '../../schema/adventure';
import { sceneGroups, secretFound, secretTally } from '../../engine/sceneState';
import styles from './SceneSecrets.module.css';
import people from './SceneCast.module.css';
import tabs from './AdventureTabs.module.css';

const SKILLS = Object.values(SKILL_LABEL).sort().map((s) => ({ value: s, label: s }));
const WAYS = [{ value: 'check', label: 'A check' }, { value: 'person', label: 'Someone tells' }];

/** Os segredos da cena em Build. */
export function SecretsTab({ scene, adventure, npcs, update, saveNow }) {
  const cast = sceneGroups(scene, adventure, npcs).filter((g) => g.kind !== 'player');
  const set = (id, patch, later = false) => (later ? update : saveNow)({ secrets: scene.secrets.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const add = () => saveNow({ secrets: [...scene.secrets, createSecret()] });
  const remove = (id) => saveNow({ secrets: scene.secrets.filter((x) => x.id !== id) });
  const setWay = (x, way) => set(x.id, way === 'person' && !cast.some((g) => g.id === x.from) ? { way, from: cast[0]?.id ?? null } : { way });
  return (
    <section className={tabs.stack} aria-label="Secrets">
      <h3 className={people.heading}>Secrets</h3>
      {scene.secrets.length === 0 && (
        <p className={tabs.muted}>
          A clue, a hidden door, a name. Each one is found by a check or told by someone in the cast.
        </p>
      )}
      <ul className={people.list}>
        {scene.secrets.map((x, i) => (
          <li key={x.id} className={styles.secret}>
            <div className={styles.head}>
              <span className={styles.title}>{`Secret ${i + 1}`}</span>
              <Button size="sm" icon onClick={() => remove(x.id)} title={`Remove secret ${i + 1}`} aria-label={`Remove secret ${i + 1}`}>
                <Icon name="close" />
              </Button>
            </div>
            <AutoTextarea
              className={tabs.text}
              value={x.text}
              placeholder="What they learn when they find it…"
              aria-label={`Secret ${i + 1}`}
              onChange={(e) => set(x.id, { text: e.target.value }, true)}
            />
            <div className={tabs.field}>
              <span className={tabs.label}>How they find it</span>
              <ChoiceChips
                options={WAYS.map((w) => ({ ...w, disabled: w.value === 'person' && cast.length === 0 }))}
                value={x.way}
                onChange={(way) => setWay(x, way)}
                clearable={false}
                ariaLabel={`How secret ${i + 1} is found`}
              />
            </div>
            {x.way === 'check' ? (
              <div className={styles.row}>
                <ChoiceMenuButton icon="search" label="Skill" options={SKILLS} value={x.skill} onChange={(skill) => set(x.id, { skill })} />
                <span className={styles.dc}>
                  DC
                  <Stepper value={x.dc} min={5} max={30} onChange={(dc) => set(x.id, { dc })} ariaLabel={`DC of secret ${i + 1}`} size="sm" />
                </span>
                <Toggle size="sm" checked={x.passive} onChange={(passive) => set(x.id, { passive })} label="Passive is enough" />
              </div>
            ) : cast.length ? (
              <ChoiceChips
                options={cast.map((g) => ({ value: g.id, label: g.name }))}
                value={x.from}
                onChange={(from) => set(x.id, { from })}
                clearable={false}
                ariaLabel={`Who tells secret ${i + 1}`}
              />
            ) : (
              <p className={tabs.muted}>Put an NPC or a monster in the Cast first.</p>
            )}
          </li>
        ))}
      </ul>
      <Button onPage onClick={add}>
        <Icon name="plus" /> Secret
      </Button>
    </section>
  );
}

/**
 * A seção Secrets da aba Finds em Play.
 * @param {{ secrets: object[], groups: object[], state: object, onCheck: (secret: object) => void,
 *   onFound: (secret: object) => void, onReveal: (secret: object, fromName: string) => void, onHide: (secret: object) => void }} props
 */
export default function SceneSecrets({ secrets, groups, state, onCheck, onFound, onReveal, onHide }) {
  const tally = secretTally(state, secrets);
  return (
    <section className={people.section} aria-label="Secrets">
      <h3 className={people.heading}>{`Secrets · ${tally.found} of ${tally.total} found`}</h3>
      <ul className={people.list}>
        {secrets.map((x) => {
          const found = secretFound(state, x.id);
          const from = x.way === 'person' ? (groups.find((g) => g.id === x.from)?.name ?? 'someone not in the cast') : null;
          return (
            <li key={x.id} className={found ? `${styles.secret} ${styles.found}` : styles.secret}>
              <p className={styles.text}>{x.text || 'Nothing written yet.'}</p>
              <div className={styles.foot}>
                <span className={styles.tags}>
                  {from ? <Tag>{`From ${from}`}</Tag> : <Tag>{`${x.skill} DC ${x.dc}`}</Tag>}
                  {!from && x.passive && <Tag tone="info">Passive is enough</Tag>}
                  {found && <Tag tone="success">{found.by.length ? `Found by ${found.by.join(', ')}` : 'Found'}</Tag>}
                </span>
                <span className={people.actions}>
                  {found ? (
                    <Button size="sm" onClick={() => onHide(x)}>Hide again</Button>
                  ) : from ? (
                    <Button size="sm" variant="primary" onClick={() => onReveal(x, from)}>Revealed</Button>
                  ) : (
                    <>
                      <Button size="sm" onClick={() => onFound(x)} title="They found it without rolling">Found</Button>
                      <Button size="sm" variant="primary" onClick={() => onCheck(x)}>Roll for it</Button>
                    </>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
