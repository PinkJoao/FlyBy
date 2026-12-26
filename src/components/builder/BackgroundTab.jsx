// =============================================================================
// BackgroundTab: a aba de origem: o background, os bônus, o talento, os treinos e a história
// =============================================================================
// O QUE FAZ
//   No alto, o background com a arte do livro (o Custom, montado peça por peça, ou um pronto de 2024 em diante, que preenche e trava o que
//   ele decide) e o que ainda falta. Embaixo, os bônus com o que eles fazem com a nota, o talento num cartão com as escolhas dele dentro,
//   as proficiências e os idiomas, e a HISTÓRIA, com perguntas tiradas das escolhas.
//
// FUNÇÕES
//   BackgroundTab(props): a aba.
//
// DECISÕES E ARMADILHAS
//   - As peças vêm de OriginParts (as mesmas do guia) e o alto é o Hero da aba Species (DDL-0491). Tudo reflete ao vivo no cabeçalho.
//   - A história mora aqui e não na Biography: justifica as escolhas de origem, e no Foundry vai para a descrição do background e para
//     `details.biography`. O texto do livro abre pelo nome do background; o campo é sempre do jogador (resposta B6 do dono).
//   - O que a ficha já tem não pode ser escolhido de novo (dedup). O talento aceita também os Dragonmark (DDL-0172) e os Dark Gift
//     (DDL-0328), e alimenta as escolhas de magia dele com o nível e o bag (o Magic Initiate, TC-0011).
//   - No computador, bônus e treinos ficam lado a lado, e o talento, a linha inteira: as escolhas de dentro dele precisam de largura.
//   - O título "Ability Score Boosts" é link para a regra do glossário (DDL-0032).
// -----------------------------------------------------------------------------

import { namedRuleEntry } from './choiceRules';
import { showRulePopup } from '../common/RulePopup';
import StoryField from '../common/StoryField';
import { TUT } from '../../tutorial/anchors';
import { BackgroundHero, BoostPicker, BoostResult, OriginChoices, OriginFeatPicker, OriginGranted } from './OriginParts';
import { originLeft, questionsFor } from './originStory';
import styles from './BackgroundTab.module.css';

export default function BackgroundTab({ character, db, onChangeOrigin, onChangeIdentity }) {
  const boostsRule = namedRuleEntry(db, 'Ability Score and Modifier|XPHB');
  const left = originLeft(character, db);
  const parts = { character, db, onChangeOrigin };

  return (
    <div className={styles.tab}>
      <section className={styles.section} data-tour={TUT.TAB_BG_PICK}>
        <BackgroundHero {...parts} />
        {left.length > 0 && <p className={styles.left}><b>Left to choose:</b> {left.join(', ')}.</p>}
      </section>

      <div className={styles.columns}>
        <section className={styles.section} data-tour={TUT.TAB_BG_BOOSTS}>
          <h3 className={styles.sectionTitle}>
            {boostsRule ? (
              <button type="button" className={styles.titleLink} onClick={() => showRulePopup(boostsRule)}>
                Ability Score Boosts
              </button>
            ) : (
              'Ability Score Boosts'
            )}
          </h3>
          <BoostPicker {...parts} />
          <BoostResult character={character} db={db} />
        </section>

        <section className={styles.section} data-tour={TUT.TAB_BG_PROFS}>
          <h3 className={styles.sectionTitle}>Proficiencies &amp; Languages</h3>
          <OriginGranted character={character} db={db} />
          <OriginChoices {...parts} />
        </section>
      </div>

      <section className={styles.section} data-tour={TUT.TAB_BG_FEAT}>
        <h3 className={styles.sectionTitle}>Origin Feat</h3>
        <OriginFeatPicker {...parts} />
      </section>

      <section className={styles.section} data-tour={TUT.TAB_BG_STORY}>
        <div className={styles.sectionHead}>
          <h3 className={styles.sectionTitle}>Story</h3>
          <span className={styles.sectionHint}>Where they came from, and how it shaped the choices above.</span>
        </div>
        <StoryField
          value={character.identity?.backstory ?? ''}
          questions={questionsFor(character, db)}
          placeholder="Write this character's story…"
          onChange={(backstory) => onChangeIdentity({ backstory })}
        />
      </section>
    </div>
  );
}
