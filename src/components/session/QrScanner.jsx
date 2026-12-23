// =============================================================================
// QrScanner: ler um QR com a câmera, dentro do app
// =============================================================================
// O QUE FAZ
//   Abre a câmera de trás, procura um QR algumas vezes por segundo (session/qr) e entrega o texto. Sem câmera ou sem
//   permissão, diz o motivo; quem usa o componente oferece colar o código.
//
// FUNÇÕES
//   QrScanner({ onRead }): o vídeo; `onRead(text)` a cada código novo lido.
//   problemOf(error): a frase de um erro da câmera.
//
// DECISÕES E ARMADILHAS
//   - Dentro do app de propósito: no iPhone, o QR lido pela câmera do sistema abre o Safari, que não tem os
//     personagens do app instalado.
//   - O mesmo texto não é entregue duas vezes seguidas: um código recusado não repete o erro a cada quadro.
//   - O quadro é reduzido a 640 px antes de ler: o QR é pequeno e o celular lento agradece.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { loadReader } from '../../session/qr';
import styles from './Session.module.css';

const EVERY_MS = 150;
const SIDE = 640;

/** A frase de um erro da câmera. */
function problemOf(error) {
  if (error?.name === 'NotAllowedError') return 'The camera is blocked for this site. Allow it in the browser, or paste the code.';
  if (error?.name === 'NotFoundError') return 'No camera on this device. Paste the code instead.';
  return 'The camera did not open. Paste the code instead.';
}

/** O leitor de QR. */
export default function QrScanner({ onRead }) {
  const video = useRef(null);
  const [problem, setProblem] = useState('');
  const read = useEffectEvent((text) => onRead(text));

  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = null;
    let last = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const start = async () => {
      const [reader, media] = await Promise.all([
        loadReader(),
        navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment' } }).then((s) => {
          stream = s;
          return s;
        }),
      ]);
      if (!live) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      const el = video.current;
      el.srcObject = media;
      await el.play();
      const look = () => {
        if (!live) return;
        if (el.videoWidth) {
          const scale = Math.min(1, SIDE / Math.max(el.videoWidth, el.videoHeight));
          canvas.width = Math.round(el.videoWidth * scale);
          canvas.height = Math.round(el.videoHeight * scale);
          ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
          const text = reader(ctx.getImageData(0, 0, canvas.width, canvas.height));
          if (text && text !== last) {
            last = text;
            read(text);
          }
        }
        timer = setTimeout(look, EVERY_MS);
      };
      look();
    };

    start().catch((e) => live && setProblem(problemOf(e)));
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (problem) return <p className={styles.problem}>{problem}</p>;
  return <video ref={video} className={styles.video} muted playsInline aria-label="Camera" />;
}
