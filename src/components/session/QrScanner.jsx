// =============================================================================
// QrScanner: ler um QR com a câmera, dentro do app
// =============================================================================
// O QUE FAZ
//   Abre a câmera de trás, procura um QR algumas vezes por segundo (session/qr) e entrega o texto. Se a câmera não
//   foca, dá para trocar de câmera ou tirar uma foto com o aplicativo do aparelho. Sem câmera ou sem permissão, diz o
//   motivo; quem usa o componente oferece colar o código.
//
// FUNÇÕES
//   QrScanner({ onRead, onLog }): o quadro da câmera e as saídas; `onRead(text, by)` a cada código novo lido, por
//     'camera' ou 'photo'; `onLog(text)` conta que câmera abriu, para o relatório.
//     readPhoto(file): procura o código numa foto.
//   openCamera(deviceId): a câmera pedida, ou a de trás que sabe focar. focuses(stream): se ela foca sozinha.
//   focusOn(stream): liga o foco contínuo. backCameras(): as câmeras de trás do aparelho. stop(stream): solta a câmera.
//   problemOf(error): a frase de um erro da câmera.
//
// DECISÕES E ARMADILHAS
//   - Dentro do app de propósito: no iPhone, o QR lido pela câmera do sistema abre o Safari, que não tem os
//     personagens do app instalado.
//   - O celular com várias lentes pode entregar a que não foca (a grande angular): se a primeira não tem foco contínuo
//     e outra de trás tem, fica a outra. O navegador só diz o nome das câmeras depois da permissão.
//   - Sem pedir tamanho, o navegador entrega 640 x 480, pouco para um QR: o pedido é 1920 x 1080, como preferência.
//   - Só o meio da imagem é lido e mostrado, ampliado: com o código maior no quadro, a pessoa afasta o celular, e a
//     lente consegue focar. O recorte (`PART`) é o mesmo no CSS (.view video).
//   - O mesmo texto não é entregue duas vezes seguidas: um código recusado não repete o erro a cada quadro.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { loadReader } from '../../session/qr';
import Button from '../common/Button';
import styles from './Session.module.css';

const EVERY_MS = 150;
const PART = 0.7;
const SIDE = 800;
const PHOTO_SIDES = [1600, 1000, 600];

/** A frase de um erro da câmera. */
function problemOf(error) {
  if (error?.name === 'NotAllowedError') return 'The camera is blocked for this site. Allow it in the browser, take a photo of the code, or paste it.';
  if (error?.name === 'NotFoundError') return 'No camera on this device. Paste the code instead.';
  return 'The camera did not open. Take a photo of the code, or paste it.';
}

/** Solta a câmera. */
const stop = (stream) => stream?.getTracks().forEach((t) => t.stop());

/** Se a câmera foca sozinha; null quando o navegador não diz. */
function focuses(stream) {
  const modes = stream.getVideoTracks()[0]?.getCapabilities?.().focusMode;
  return modes ? modes.includes('continuous') : null;
}

/** Liga o foco contínuo, onde existe. */
function focusOn(stream) {
  if (focuses(stream)) stream.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
}

/** As câmeras de trás do aparelho, ou todas, se nenhuma diz de que lado é. */
async function backCameras() {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId);
  const back = all.filter((d) => /back|rear|environment|tr[aá]s/i.test(d.label));
  return back.length ? back : all;
}

/** Abre a câmera pedida, ou a de trás, trocando a que não foca por uma que foque. */
async function openCamera(deviceId) {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const open = (which) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...which, ...size } });
  if (deviceId) return open({ deviceId: { exact: deviceId } });
  const first = await open({ facingMode: 'environment' });
  if (focuses(first) !== false) return first;
  const used = first.getVideoTracks()[0].getSettings().deviceId;
  const others = (await backCameras()).filter((d) => d.deviceId !== used);
  stop(first);
  for (const other of others) {
    const stream = await open({ deviceId: { exact: other.deviceId } }).catch(() => null);
    if (stream && focuses(stream)) return stream;
    stop(stream);
  }
  return open({ facingMode: 'environment' });
}

/** O leitor de QR. */
export default function QrScanner({ onRead, onLog = () => {} }) {
  const video = useRef(null);
  const photo = useRef(null);
  const [problem, setProblem] = useState('');
  const [missed, setMissed] = useState(false);
  const [wanted, setWanted] = useState(null);
  const [cameras, setCameras] = useState({ list: [], used: null });
  const read = useEffectEvent((text) => onRead(text, 'camera'));
  const tell = useEffectEvent((text) => onLog(text));

  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = null;
    let last = null;
    let turn = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const start = async () => {
      const opening = openCamera(wanted).then((s) => {
        stream = s;
        if (!live) stop(s);
        return s;
      });
      const [reader, media] = await Promise.all([loadReader(), opening]);
      if (!live) return;
      focusOn(media);
      const el = video.current;
      el.srcObject = media;
      await el.play();
      const list = await backCameras().catch(() => []);
      if (!live) return;
      const used = media.getVideoTracks()[0].getSettings().deviceId;
      setCameras({ list: list.map((d) => d.deviceId), used });
      const focus = focuses(media);
      tell(`Camera ${list.findIndex((d) => d.deviceId === used) + 1} of ${list.length}, ${el.videoWidth} x ${el.videoHeight}, focus: ${focus == null ? 'unknown' : focus ? 'automatic' : 'fixed'}`);
      const look = () => {
        if (!live) return;
        if (el.videoWidth) {
          const part = Math.round(Math.min(el.videoWidth, el.videoHeight) * PART);
          const side = Math.min(SIDE, part);
          canvas.width = side;
          canvas.height = side;
          ctx.drawImage(el, (el.videoWidth - part) / 2, (el.videoHeight - part) / 2, part, part, 0, 0, side, side);
          turn += 1;
          const text = reader(ctx.getImageData(0, 0, side, side), turn % 2 ? 'dontInvert' : 'onlyInvert');
          if (text && text !== last) {
            last = text;
            read(text);
          }
        }
        timer = setTimeout(look, EVERY_MS);
      };
      look();
    };

    start().catch((e) => {
      stop(stream);
      if (!live) return;
      tell(`Camera problem: ${e?.name ?? 'unknown'}`);
      setProblem(problemOf(e));
    });
    return () => {
      live = false;
      clearTimeout(timer);
      stop(stream);
    };
  }, [wanted]);

  const readPhoto = async (file) => {
    if (!file) return;
    setMissed(false);
    try {
      const [reader, image] = await Promise.all([loadReader(), createImageBitmap(file)]);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      for (const most of PHOTO_SIDES) {
        const scale = Math.min(1, most / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const text = reader(ctx.getImageData(0, 0, canvas.width, canvas.height), 'attemptBoth');
        if (text) {
          onRead(text, 'photo');
          return;
        }
      }
      setMissed(true);
    } catch {
      setMissed(true);
    }
  };

  const next = cameras.list[(cameras.list.indexOf(cameras.used) + 1) % cameras.list.length];

  return (
    <>
      {problem ? <p className={styles.problem}>{problem}</p> : (
        <>
          <div className={styles.view}>
            <video ref={video} muted playsInline aria-label="Camera" />
          </div>
          <p>Fit the code in the frame. If it looks blurred, move this device back a little.</p>
        </>
      )}
      <div className={styles.actions}>
        {!problem && cameras.list.length > 1 && <Button onClick={() => setWanted(next)}>Change camera</Button>}
        <Button onClick={() => photo.current.click()}>Take a photo instead</Button>
        <input
          ref={photo}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          aria-label="Photo of the code"
          onChange={(e) => {
            const [file] = e.target.files;
            e.target.value = '';
            readPhoto(file);
          }}
        />
      </div>
      {missed && <p className={styles.problem} role="alert">No code found in this photo. Take it closer, with the whole code in it.</p>}
    </>
  );
}
