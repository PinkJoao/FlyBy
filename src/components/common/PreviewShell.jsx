// =============================================================================
// PreviewShell: a moldura única de todo preview (DDL-0295)
// =============================================================================
// O QUE FAZ
//   O mesmo topo, corpo e rodapé para tudo que mostra o detalhe de uma coisa: a
//   coluna de preview do seletor (desktop), a gaveta de detalhe do seletor no
//   celular, o popup de detalhe (detailPopup), o texto de uma feature
//   (featureText), a regra do glossário (RulePopup), a fonte (sourcePopup) e o
//   texto de uma ação de summon. Topo FIXO: a linha pequena com o tipo e a fonte
//   (o "kicker"), o nome em destaque e o X; o corpo rola; o rodapé FIXO leva os
//   botões, o principal à direita.
//
// FUNÇÕES
//   PreviewShell(props): a moldura. `kicker` (o tipo: "Species", "Rule"),
//     `source` (a SourceTag), `title`, `titleId`, `onClose` (o X), `footer` (os
//     botões), `note` (uma linha curta acima dos botões: "Prepared for Wizard.",
//     DDL-0296), `sheet` (gaveta do celular: o puxador e arrastar para baixo fecha), `fill` (o corpo não rola: o filho
//     cuida da rolagem, como o histórico do mestre com o topo parado, DDL-0415),
//     `onBack` e `depth` (o voltar e os pontos quando a janela está sobre outra,
//     DDL-0303),
//     `tools` (um botão curto ao lado do nome: o Compare do painel), `children` (o corpo). A camada por cima da tela é o PreviewLayer.
//
// DECISÕES E ARMADILHAS
//   - Arrastar para fechar só depois de 6 px: capturar o ponteiro já no toque
//     roubaria o clique do X (o clique vai ao ancestral comum do down e do up).
//   - O nome e a fonte numa linha só ("Elf XPHB"), como no carrossel; o kicker (o tipo)
//     só quando quem abre o passa: o seletor não passa, o título do painel já diz o tipo.
//     O corpo esmaece no topo ao rolar e no pé enquanto há mais (.fade-scroll, DDL-0419), no lugar da divisória
//     do topo que aparecia depois de rolar (DDL-0297).
//   - Quem fecha anima a saída (o DialogHost e o SelectorPanel); a gaveta só
//     desloca durante o arrasto e devolve o lugar se não passou de CLOSE_PX.
//   - Ao soltar vale a posição do DEDO (guardada no ref), não a última desenhada: num puxão rápido o soltar chega antes do
//     desenho e a gaveta voltava em vez de fechar (DDL-0426). O mesmo na gaveta de filtros do seletor. E o topo não se
//     seleciona (CSS): com o mouse, o navegador arrastava o texto do título e o soltar nunca chegava.
//   - O arrasto desloca o PAI da moldura (o cartão da gaveta, com o fundo e a borda), nunca a moldura sozinha: só o
//     conteúdo descia e o cartão ficava parado com o vão em cima (o print do dono, a lista de iniciativa, DDL-0420).
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef, useState } from 'react';
import CloseButton from './CloseButton';
import SourceTag from './SourceTag';
import styles from './PreviewShell.module.css';

const CLOSE_PX = 80;

/** A moldura de um preview: topo fixo, corpo que rola, rodapé fixo. */
export default function PreviewShell({ kicker, source, title, titleId, onClose, onBack, depth = 0, footer, note, tools, sheet = false, fill = false, className, children }) {
  const [dragY, setDragY] = useState(0);
  const drag = useRef(null);
  const root = useRef(null);

  useLayoutEffect(() => {
    const frame = sheet ? root.current?.parentElement : null;
    if (!frame || (!dragY && !frame.style.transform)) return;
    frame.style.transform = dragY ? `translateY(${dragY}px)` : '';
    frame.style.transition = dragY ? 'none' : 'transform var(--dur-slide) var(--ease)';
    if (!dragY) frame.addEventListener('transitionend', () => { frame.style.transition = ''; }, { once: true });
  }, [dragY, sheet]);

  const onDown = (e) => {
    if (!sheet || !onClose) return;
    drag.current = { y: e.clientY, id: e.pointerId, on: false, dy: 0 };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dy = Math.max(0, e.clientY - d.y);
    d.dy = dy;
    if (!d.on && dy > 6) {
      d.on = true;
      e.currentTarget.setPointerCapture?.(d.id);
    }
    if (d.on) setDragY(dy);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    if (d.dy > CLOSE_PX) onClose();
    else setDragY(0);
  };

  const cls = [styles.shell, sheet ? styles.sheet : null, className].filter(Boolean).join(' ');
  return (
    <div ref={root} className={cls}>
      <header
        className={styles.head}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {sheet && <span className={styles.grabber} aria-hidden="true" />}
        <div className={styles.headRow}>
          {onBack && (
            <CloseButton onClick={onBack} icon="chevronLeft" label="Back" className={styles.back} />
          )}
          <div className={styles.titles}>
            {kicker && <div className={styles.kicker}>{kicker}</div>}
            {title != null && (
              <h2 id={titleId} className={styles.title}>
                {title}
                {source && <SourceTag source={source} className={styles.source} />}
              </h2>
            )}
          </div>
          {tools && <div className={styles.tools}>{tools}</div>}
          {onClose && <CloseButton onClick={onClose} className={styles.close} />}
        </div>
        {depth > 0 && (
          <div className={styles.depth} aria-hidden="true">
            {Array.from({ length: depth + 1 }, (_, i) => (
              <i key={i} className={i === depth ? styles.dotOn : styles.dot} />
            ))}
          </div>
        )}
      </header>
      <div className={fill ? `${styles.body} ${styles.bodyFill}` : `${styles.body} fade-scroll`}>
        {children}
      </div>
      {(footer || note) && (
        <footer className={styles.foot}>
          {note && <div className={styles.note}>{note}</div>}
          {footer && <div className={styles.footRow}>{footer}</div>}
        </footer>
      )}
    </div>
  );
}
