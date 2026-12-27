// =============================================================================
// QrCode: um QR na tela
// =============================================================================
// O QUE FAZ
//   Desenha o QR de um texto (session/qr), sempre escuro sobre branco, em qualquer tema: é o que o leitor espera.
//
// FUNÇÕES
//   QrCode({ text, label }): o quadro com o QR; `label` é o que o leitor de tela diz.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { qrPath } from '../../session/qr';
import styles from './Session.module.css';

/** O QR de um texto. */
export default function QrCode({ text, label }) {
  const [qr, setQr] = useState(null);

  useEffect(() => {
    let live = true;
    qrPath(text).then((r) => live && setQr(r), () => live && setQr(null));
    return () => {
      live = false;
    };
  }, [text]);

  return (
    <div className={styles.qr} data-qr-text={text}>
      {qr && (
        <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label={label} shapeRendering="crispEdges">
          <path d={qr.path} fill="#000" />
        </svg>
      )}
    </div>
  );
}
