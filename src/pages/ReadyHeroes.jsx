// =============================================================================
// ReadyHeroes: "Ready to play", os doze heróis prontos
// =============================================================================
// O QUE FAZ
//   A galeria, com filtros e "Surprise me", e a página de cada herói: uma frase, o nível, os PV e a CA, o turno em três linhas. Escolher
//   cria um personagem comum, livre para mudar, e abre em Play ou na ficha; quem veio do QR da mesa volta para o pedido.
//
// FUNÇÕES
//   fitting(show): os do filtro. iconOf(h), kindOf(h): o emblema da classe, "Elf Ranger". turnAt(text, level): a linha do turno, sem o
//     "from level 2" quando o nível já chegou.
//   Gallery({ show, setShow, onOpen }): os filtros e os cartões.
//   HeroPage({ hero, level, setLevel, sheet }): o herói.
//   ReadyHeroes: a rota /heroes.
//
// DECISÕES E ARMADILHAS
//   - O herói aberto é uma camada da mesma rota, não outra página: o voltar do celular fecha o herói, e depois de criar o voltar da ficha
//     cai na tela inicial, não aqui.
//   - Os números vêm do motor, sobre a ficha que a pessoa vai receber (buildHero): nada de número escrito à mão.
//   - `location.state.secret`: o convite da mesa (Join). Com um personagem só, a página de lá já pede para entrar.
//   - "Surprise me" sorteia dentro do filtro aberto.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Chip from '../components/common/Chip';
import Icon from '../components/common/Icon';
import LivePortrait from '../components/common/LivePortrait';
import { portraitIcon } from '../components/common/portraitIcon';
import SegmentedControl from '../components/common/SegmentedControl';
import StatStrip from '../components/common/StatStrip';
import Landscape from '../components/home/Landscape';
import { hueOf } from '../components/home/classHue';
import { useData } from '../data/dataContext';
import { deriveFromDb } from '../engine/resolve';
import { capital } from '../engine/guidePicks';
import { buildHero, heroFace } from '../heroes/buildHero';
import { HEROES, HERO_LEVELS } from '../heroes/recipes';
import { useBackLayer, useLeaveTo } from '../hooks/useBack';
import useCharacterStore from '../store/characterStore';
import styles from './ReadyHeroes.module.css';

const SHOWS = [
  { value: 'all', label: 'All', fits: () => true },
  { value: 'easy', label: 'Easy to play', fits: (h) => h.easy },
  { value: 'magic', label: 'Magic', fits: (h) => h.tags.includes('magic') },
  { value: 'close', label: 'Up close', fits: (h) => h.tags.includes('close') },
  { value: 'far', label: 'From afar', fits: (h) => h.tags.includes('far') },
];
const turnAt = (text, level) => text.replace(/, from level (\d+)/, (said, at) => (level < at ? said : ''));
const fitting = (show) => HEROES.filter(SHOWS.find((s) => s.value === show).fits);
const iconOf = (h) => portraitIcon({ classes: [{ classId: h.classId }] });
const kindOf = (h) => `${capital(h.species)} ${capital(h.classId)}`;

/** Os doze. */
function Gallery({ show, setShow, onOpen }) {
  return (
    <>
      <div className={styles.shows} role="group" aria-label="Which heroes">
        {SHOWS.map((s) => <Chip key={s.value} active={s.value === show} onClick={() => setShow(s.value)}>{s.label}</Chip>)}
      </div>
      <ul className={styles.heroes}>
        {fitting(show).map((h) => {
          const { portrait } = heroFace(h);
          return (
            <li key={h.id}>
              <button type="button" className={styles.hero} data-hero={h.id} style={{ '--hue': hueOf(h.classId) }} onClick={() => onOpen(h.id)}>
                <span className={styles.art}>
                  <Landscape name={h.name} hue={hueOf(h.classId)} className={styles.scene} />
                  {portrait ? <img src={portrait} alt="" /> : <Icon name={iconOf(h)} />}
                </span>
                <span className={styles.about}><b>{h.name}</b><small>{kindOf(h)}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Um herói. */
function HeroPage({ hero, level, setLevel, sheet }) {
  const { db } = useData();
  const derived = useMemo(() => deriveFromDb(sheet, db), [sheet, db]);
  return (
    <article className={styles.page1} data-hero-page={hero.id}>
      <div className={styles.face}>
        <LivePortrait src={heroFace(hero).portrait} icon={iconOf(hero)} hue={hueOf(hero.classId)} seed={hero.name} size={180} />
        <h2 className={styles.name}>{hero.name}</h2>
        <p className={styles.line}>{kindOf(hero)}. {hero.line}</p>
      </div>
      <div className={styles.facts}>
        <SegmentedControl spread ariaLabel="Level" value={level} onChange={setLevel} options={HERO_LEVELS.map((l) => ({ value: l, label: `Level ${l}` }))} />
        <StatStrip cells={[{ key: 'hp', value: derived.maxHp, label: 'Hit points' }, { key: 'ac', value: derived.armorClass.total, label: 'Armor Class' }]} />
        <h3 className={styles.title}>On your turn</h3>
        <ul className={styles.turn}>
          {hero.turn.map(([icon, text]) => <li key={text}><span aria-hidden="true"><Icon name={icon} /></span>{turnAt(text, level)}</li>)}
        </ul>
        <p className={styles.gains}><b>{level === 1 ? 'From the start' : `New at level ${level}`}</b> {hero.gains[level].join(', ')}</p>
      </div>
    </article>
  );
}

export default function ReadyHeroes() {
  const navigate = useNavigate();
  const leave = useLeaveTo();
  const { db } = useData();
  const secret = useLocation().state?.secret ?? null;
  const add = useCharacterStore((s) => s.add);
  const [show, setShow] = useState('all');
  const [open, setOpen] = useState(null);
  const [level, setLevel] = useState(1);
  const [busy, setBusy] = useState(false);
  const hero = HEROES.find((h) => h.id === open) ?? null;
  const sheet = useMemo(() => (hero ? buildHero(hero, level, db) : null), [hero, level, db]);
  useBackLayer(!!hero, () => setOpen(null));

  const surprise = () => {
    const among = fitting(show);
    setOpen(among[Math.floor(Math.random() * among.length)].id);
  };
  const take = async (mode) => {
    setBusy(true);
    try {
      const made = await add(sheet);
      if (secret) navigate('/join', { replace: true, state: { secret, characterId: made.id } });
      else navigate(`/${mode}/${made.id}`, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton onClick={() => (hero ? setOpen(null) : leave(secret ? '/join' : '/'))} label={hero ? 'the heroes' : secret ? 'the session' : 'characters'} />
        <h1>Ready to play</h1>
        <AppMenu />
      </header>
      <div key={open ?? 'all'} className={`${styles.main} fade-scroll`} data-heroes="">
        {hero ? <HeroPage hero={hero} level={level} setLevel={setLevel} sheet={sheet} /> : <Gallery show={show} setShow={setShow} onOpen={setOpen} />}
      </div>
      <footer className={styles.foot}>
        {!hero && <Button size="lg" onPage onClick={surprise}><Icon name="dice" />Surprise me</Button>}
        {hero && !secret && <Button size="lg" onPage disabled={busy} onClick={() => take('build')}>See the sheet</Button>}
        {hero && <Button variant="primary" size="lg" onPage disabled={busy} onClick={() => take('play')}><Icon name="play" />{secret ? 'Join with this hero' : 'Play'}</Button>}
      </footer>
    </div>
  );
}
