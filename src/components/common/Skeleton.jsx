// =============================================================================
// Skeleton: o desenho da página enquanto ela carrega
// =============================================================================
// O QUE FAZ
//   Blocos no lugar do que vem, com a forma de cada página (O3 do docs/VISUAL-POLISH-PROPOSAL.md, DDL-0429), para o conteúdo
//   entrar sem empurrar nada. Quem o mostra é o PageLoading, na hora que o useWaiting diz.
//     roster: a busca e os cards da Home, em `view` (lista, grade ou carrossel);
//     sheet: a ficha, o jogo, a aventura, a cena e a criatura (topo, identidade, quadros, atributos, cards, abas, linhas);
//     tiles: os quadros e as linhas (a cena em jogo, dentro da página já desenhada);
//     rows: só as linhas de uma lista; picker: os cards de resultado de um seletor;
//     guide: o guia de criação; combat: o combate do mestre.
//
// FUNÇÕES
//   Bone({ w, h, r }): um bloco (largura, altura, raio).
//   Many({ n, children }): repete um bloco.
//   Rows({ n }), Tiles({ n }), Stats(), Cards({ n }), Tabs(): as linhas de lista, os quadros, os seis atributos, os cards
//     fechados (Proficiencies, Conditions) e as abas.
//   Roster({ view }), Sheet({ top, mode, portrait, tiles, stats, cards, side, level }), Guide(), Combat(): as páginas. Picker(): os cards de um seletor.
//   Skeleton({ shape, ...rest }): escolhe a forma pelo nome.
//
// DECISÕES E ARMADILHAS
//   - O pulso é a opacidade do conjunto, um só por página: o navegador o anima sem repintar. O brilho que corre (o da galeria
//     de retratos) repinta cada bloco a cada quadro, e pesa num celular simples.
//   - Tudo é decoração (aria-hidden): quem usa leitor de tela ouve o texto do PageLoading.
//   - As medidas são as das peças reais (o card de 74 px, o quadro de 90, a aba de 44): mudou a peça, muda aqui.
//   - Sheet: `top` é falso quando a página já desenhou o topo (a criatura) e `mode` quando ele não tem o Build | Play (a
//     aventura); `side` é o histórico na coluna ao lado, que na cena começa nos quadros e na criatura, no nome.
// -----------------------------------------------------------------------------

import styles from './Skeleton.module.css';

/** Um bloco. */
function Bone({ w = '100%', h = 14, r }) {
  return <span className={styles.bone} style={{ width: w, height: h, borderRadius: r }} />;
}

/** Repete um bloco `n` vezes. */
function Many({ n, children }) {
  return Array.from({ length: n }, (_, i) => <span key={i} className={styles.slot}>{children}</span>);
}

/** As linhas de uma lista. */
function Rows({ n = 4 }) {
  return (
    <div className={styles.rows}>
      <Many n={n}>
        <span className={styles.row}>
          <span className={styles.lines}>
            <Bone w="46%" h={15} />
            <Bone w="68%" h={11} />
          </span>
          <Bone w={34} h={34} r={9} />
        </span>
      </Many>
    </div>
  );
}

/** Os quadros do topo de uma ficha ou de uma cena. */
function Tiles({ n = 4 }) {
  return (
    <div className={styles.tiles}>
      <Many n={n}>
        <span className={styles.tile}>
          <Bone w="44%" h={24} />
          <Bone w="66%" h={10} />
        </span>
      </Many>
    </div>
  );
}

/** Os seis atributos. */
function Stats() {
  return (
    <div className={styles.stats}>
      <Many n={6}>
        <span className={styles.stat}>
          <Bone w="60%" h={9} />
          <Bone w="34%" h={22} />
          <Bone w="22%" h={10} />
        </span>
      </Many>
    </div>
  );
}

/** Os cards fechados de uma ficha. */
function Cards({ n = 1 }) {
  return (
    <div className={styles.cards}>
      <Many n={n}>
        <span className={styles.row}>
          <Bone w={34} h={34} r={9} />
          <Bone w="38%" h={15} />
        </span>
      </Many>
    </div>
  );
}

/** As abas de uma página. */
function Tabs() {
  return (
    <div className={styles.tabs}>
      <Many n={4}><Bone w={64} h={13} /></Many>
    </div>
  );
}

/** A busca e os cards da Home. */
function Roster({ view = 'list' }) {
  const list = view === 'list';
  return (
    <>
      <div className={styles.bar}>
        <span className={styles.fill}><Bone h={40} r={9} /></span>
        <Bone w={40} h={40} r={9} />
        <Bone w={118} h={40} r={9} />
      </div>
      <div className={styles[view] ?? styles.list}>
        <Many n={list ? 4 : 3}>
          <span className={list ? styles.card : styles.cardTall}>
            <span className={styles.face}><Bone w="100%" h="100%" r={9} /></span>
            <span className={styles.lines}>
              <Bone w="58%" h={16} />
              <Bone w="40%" h={11} />
            </span>
          </span>
        </Many>
      </div>
    </>
  );
}

/** Uma ficha: topo, identidade, quadros, atributos, cards, abas e linhas. */
function Sheet({ top = true, mode = true, portrait = true, tiles = 4, stats = false, cards = 0, side = false, level = false }) {
  const identity = (
    <div className={`${styles.identity} ${level ? styles.withLevel : ''} ${portrait ? '' : styles.bare}`}>
      {portrait && <Bone w={88} h={88} r={16} />}
      <span className={styles.lines}>
        <Bone w="min(260px, 100%)" h={30} />
        <Bone w="min(180px, 70%)" h={14} />
      </span>
      {level && <Bone w={110} h={38} r={9} />}
    </div>
  );
  const body = (
    <div className={styles.main}>
      {!portrait && identity}
      {tiles > 0 && <Tiles n={tiles} />}
      {stats && <Stats />}
      {cards > 0 && <Cards n={cards} />}
      <Tabs />
      <Rows n={3} />
    </div>
  );
  return (
    <>
      {top && (
        <div className={styles.top}>
          <Bone w={40} h={40} r={9} />
          {mode && <Bone w={140} h={40} r={9} />}
          <Bone w={40} h={40} r={9} />
        </div>
      )}
      {portrait && identity}
      {side ? <div className={styles.columns}>{body}<Rows n={3} /></div> : body}
    </>
  );
}

/** Um passo do guia de criação. */
function Guide() {
  return (
    <div className={styles.guide}>
      <div className={styles.top}>
        <span className={styles.fill}><Bone h={7} r={4} /></span>
        <Bone w={40} h={40} r={9} />
      </div>
      <div className={styles.guideHead}>
        <Bone w="min(280px, 80%)" h={28} />
        <Bone w="min(360px, 90%)" h={14} />
      </div>
      <Rows n={3} />
      <span className={styles.grow} />
      <div className={styles.top}>
        <Bone w={84} h={46} r={9} />
        <span className={styles.fill}><Bone h={46} r={9} /></span>
      </div>
    </div>
  );
}

/** O combate: a ordem, a ficha no centro e o histórico; no celular, a faixa e a ficha. */
function Combat() {
  return (
    <>
      <div className={styles.bar}>
        <Bone w={40} h={40} r={9} />
        <Bone w={150} h={30} />
      </div>
      <span className={styles.strip}><Bone h={48} r={9} /></span>
      <div className={styles.zones}>
        <div className={styles.zoneSide}><Rows n={5} /></div>
        <div className={styles.zoneMain}><Sheet top={false} portrait={false} stats cards={1} /></div>
        <div className={styles.zoneLog}><Rows n={4} /></div>
      </div>
    </>
  );
}

/** Os cards de resultado de um seletor. */
function Picker() {
  return (
    <div className={styles.picker}>
      <Many n={12}><Bone h={84} r={12} /></Many>
    </div>
  );
}

const SHAPES = { roster: Roster, sheet: Sheet, tiles: Tiles, rows: Rows, guide: Guide, combat: Combat, picker: Picker };

/**
 * O desenho de uma página que carrega.
 * @param {{ shape?: 'roster'|'sheet'|'tiles'|'rows'|'guide'|'combat'|'picker', view?: string, top?: boolean, mode?: boolean, portrait?: boolean, tiles?: number, stats?: boolean, cards?: number, side?: boolean, level?: boolean, n?: number }} props
 */
export default function Skeleton({ shape = 'rows', ...rest }) {
  const Shape = SHAPES[shape];
  return (
    <div className={shape === 'guide' ? `${styles.skeleton} ${styles.tall}` : styles.skeleton} aria-hidden="true" data-skeleton={shape}>
      <Shape {...rest} />
      {shape === 'tiles' && <Rows />}
    </div>
  );
}
