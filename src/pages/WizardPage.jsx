// =============================================================================
// WizardPage: a rota da criação guiada (/build/:id/wizard)
// =============================================================================
// O QUE FAZ
//   Carrega o personagem (como o Builder) e monta as paradas da CRIAÇÃO a partir do
//   estado (engine/wizardSteps), com a tela de cada uma em STEP_SCREENS. As flags que
//   precisam do db vêm de createGuideContext.
//
// FUNÇÕES
//   WizardPage(): carrega o personagem.
//   WizardInner(props): o guia. Dentro dele, keep(patch): grava o lugar em `meta.guide`; finish(mode): conclui, e da primeira vez
//     pergunta se o jogador quer testar o personagem (TryOut).
//
// DECISÕES E ARMADILHAS
//   - Aberto pelo botão do guia com pendências básicas, começa na Revisão; uma criação em andamento volta à parada em que
//     estava (`meta.guide.at`, só enquanto `meta.creating`; concluir o apaga).
//   - `keep` parte da ficha MAIS NOVA da store: o `character` do render apagaria a escolha feita no mesmo gesto.
//   - O convite do teste vem uma vez só, ao concluir a criação, com a ficha já gravada; depois, só pelo botão da Revisão.
//   - Concluir tira `meta.creating` e vai à ficha. Fechar um personagem já
//     construído volta à ficha mantendo a marca (para retomar); uma criação em
//     branco pergunta Descartar ou Manter.
//   - A tela de subclasse mira a primeira classe que já passou do nível dela.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import useCharacterStore from '../store/characterStore';
import { useData } from '../data/dataContext';
import useDerived from '../hooks/useDerived';
import { useLeaveTo } from '../hooks/useBack';
import { buildCreateSteps, pendingSubclassClass } from '../engine/wizardSteps';
import { createGuideContext } from '../components/wizard/createGuideContext';
import Wizard from '../components/wizard/Wizard';
import { guideFaces } from '../components/wizard/guideFaces';
import StartStep from '../components/wizard/steps/StartStep';
import ClassStep from '../components/wizard/steps/ClassStep';
import SubclassStep from '../components/wizard/steps/SubclassStep';
import SpeciesStep from '../components/wizard/steps/SpeciesStep';
import BackgroundStep from '../components/wizard/steps/BackgroundStep';
import AbilitiesStep from '../components/wizard/steps/AbilitiesStep';
import BoostsStep from '../components/wizard/steps/BoostsStep';
import EquipmentStep from '../components/wizard/steps/EquipmentStep';
import FeaturesStep from '../components/wizard/steps/FeaturesStep';
import SpellsStep from '../components/wizard/steps/SpellsStep';
import IdentityStep from '../components/wizard/steps/IdentityStep';
import PersonalityStep from '../components/wizard/steps/PersonalityStep';
import TryOut from '../components/wizard/trial/TryOut';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import { ask } from '../components/common/dialog';
import PageLoading from '../components/common/PageLoading';
import useWaiting from '../hooks/useWaiting';
import wizard from '../components/wizard/Wizard.module.css';

const STEP_SCREENS = {
  start: StartStep,
  class: ClassStep,
  subclass: SubclassStep,
  species: SpeciesStep,
  background: BackgroundStep,
  abilities: AbilitiesStep,
  boosts: BoostsStep,
  equipment: EquipmentStep,
  features: FeaturesStep,
  spells: SpellsStep,
  identity: IdentityStep,
  personality: PersonalityStep,
};

export default function WizardPage() {
  const { id } = useParams();
  const loaded = useCharacterStore((s) => s.loaded);
  const load = useCharacterStore((s) => s.load);
  const character = useCharacterStore((s) => s.getById(id));

  const wait = useWaiting(!loaded);
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  if (wait.on) return <div className={wizard.wizard}><PageLoading wait={wait} shape="guide" label="Loading the character…" /></div>;
  if (!character) {
    return (
      <div style={{ padding: 24 }}>
        <p>Character not found.</p>
        <BackButton to="/" label="characters" />
      </div>
    );
  }

  return <WizardInner key={character.id} character={character} />;
}

function WizardInner({ character }) {
  const leaveTo = useLeaveTo();
  const location = useLocation();
  const { db } = useData();
  const save = useCharacterStore((s) => s.save);
  const remove = useCharacterStore((s) => s.remove);
  const derived = useDerived(character);
  const keep = (patch) => {
    const now = useCharacterStore.getState().getById(character.id);
    if (now?.meta?.creating) save({ ...now, meta: { ...now.meta, guide: { ...now.meta.guide, ...patch } } });
  };
  const [fits, setFits] = useState(null);
  const suggested = { fits, setFits, asked: !!character.meta?.guide?.asked, setAsked: () => keep({ asked: true }) };
  const [trying, setTrying] = useState(false);
  const controls = useRef(null);
  const steps = buildCreateSteps(character, derived, createGuideContext(db, character));
  const [initialIndex] = useState(() => {
    const at = character.meta?.creating ? character.meta.guide?.at : null;
    if (at === 'review' || (!at && location.state?.atReview)) return steps.length;
    return Math.max(0, steps.findIndex((s) => s.id === at));
  });
  const onPlace = (id) => {
    if (character.meta?.guide?.at !== id) keep({ at: id });
  };

  const built = (character.classes ?? []).some((c) => c.classId);
  const subLevel = character.rulesConfig?.subclassLevel ?? 3;
  const subclassClass =
    (character.classes ?? []).find((c) => c.classId && c.level >= subLevel) ?? pendingSubclassClass(character);

  const renderStep = (step, sctx) => {
    const Screen = STEP_SCREENS[step.id];
    if (!Screen) return null;
    if (step.id === 'subclass') return <Screen {...sctx} classUid={subclassClass?.uid} />;
    return <Screen {...sctx} />;
  };

  const leave = (mode) => leaveTo(`/${mode}/${character.id}`);
  const finish = async (mode) => {
    const first = character.meta?.creating && built;
    const meta = { ...character.meta, creating: false };
    delete meta.guide;
    save({ ...character, meta });
    if (!first) return leave(mode);
    const who = meta.name && meta.name !== 'New Character' ? meta.name : 'Your character';
    const answer = await ask({
      title: `${who} is ready`,
      message: 'Want to try them out first? An ogre, two skills and real dice: four short tests, with the rules explained as they come up. Nothing in it changes the sheet.',
      actions: [
        { label: mode === 'play' ? 'Skip, just play' : 'Skip to the sheet', value: 'skip' },
        { label: 'Try them out', value: 'try', tone: 'primary', autoFocus: true },
      ],
      dismissValue: null,
    });
    if (answer === 'skip') leave(mode);
    if (answer === 'try') setTrying(true);
    return null;
  };

  const onExit = async () => {
    if (built) {
      leaveTo(`/build/${character.id}`);
      return;
    }
    const choice = await ask({
      title: 'Leave character creation?',
      message: 'This character is still being created. Discard it, or keep it to finish later?',
      actions: [
        { label: 'Discard', value: 'discard', tone: 'danger' },
        { label: 'Keep it', value: 'keep', tone: 'primary', autoFocus: true },
      ],
      dismissValue: null,
    });
    if (choice == null) return;
    if (choice === 'discard') await remove(character.id);
    leaveTo('/');
  };

  return (
    <>
    <Wizard
      steps={steps}
      character={character}
      derived={derived}
      db={db}
      onChange={save}
      title={character.meta?.name || 'New character'}
      onFinish={() => finish('build')}
      onPlay={() => finish('play')}
      onExit={onExit}
      menu={<AppMenu subject={character.meta?.name || 'New character'} items={[
        { label: 'Leave the guide', sub: 'Keeps your choices', onClick: onExit },
      ]} />}
      renderStep={renderStep}
      initialIndex={initialIndex}
      onPlace={onPlace}
      faces={guideFaces(character, derived, db)}
      suggested={suggested}
      onTry={built ? () => setTrying(true) : null}
      controls={controls}
      road
    />
    {trying && (
      <TryOut
        character={character}
        db={db}
        stops={new Set(steps.map((s) => s.id))}
        onClose={() => setTrying(false)}
        onChange={(id) => {
          setTrying(false);
          controls.current?.goto(id);
        }}
        onSheet={() => leave('build')}
        onPlay={() => leave('play')}
      />
    )}
    </>
  );
}
