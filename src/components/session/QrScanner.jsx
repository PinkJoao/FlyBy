// =============================================================================
// QrScanner: ler um QR com a câmera, dentro do app
// =============================================================================
// O QUE FAZ
//   Abre a câmera de trás, procura um QR algumas vezes por segundo (session/qr) e entrega o texto. Se uma
//   câmera não lê, passa sozinho para a outra; dá também para trocar à mão ou tirar uma foto com o aplicativo do aparelho. Sem câmera ou sem permissão, diz o
//   motivo; quem usa o componente oferece colar o código.
//
// FUNÇÕES
//   QrScanner({ onRead, onLog }): o quadro da câmera e as saídas; `onRead(text, by)` a cada código novo lido, por
//     'camera' ou 'photo'; `onLog(text)` conta que câmera abriu, para o relatório.
//     readPhoto(file): procura o código numa foto.
//   openCamera(deviceId): a câmera pedida, a que leu da última vez, ou a de trás. focuses(stream): se ela foca sozinha.
//   lastCamera(), keepCamera(deviceId): a câmera que leu, guardada no aparelho.
//   modesOf(stream): os modos de foco que a câmera declara. focusOn(stream): liga o foco contínuo. backCameras(): as câmeras de trás do aparelho. stop(stream): solta a câmera.
//   problemOf(error): a frase de um erro da câmera.
//
// DECISÕES E ARMADILHAS
//   - Dentro do app de propósito: no iPhone, o QR lido pela câmera do sistema abre o Safari, que não tem os
//     personagens do app instalado.
//   - O que a lente diz do foco não diz se ela lê: num Samsung, a de foco automático nunca leu o QR e a de foco fixo leu na
//     hora, três vezes em três (DDL-0438). Por isso ninguém escolhe pela ficha dela: sem leitura em `SWITCH_MS`, passa
//     para a outra, e a que leu abre primeiro na próxima. Quem troca à mão fica com a que escolheu.
//   - A lente de foco fixo foca UMA vez, ao abrir: nas cinco leituras medidas ela leu até 1 s depois de aberta, e nunca depois (DDL-0440).
//     Aberta antes de a pessoa apontar, fica focada longe. Por isso ela é reaberta a cada `REFOCUS_MS`, até `REFOCUS_TIMES`
//     vezes antes de passar para a outra; onde há o modo 'single-shot', o foco é refeito sem reabrir.
//   - O navegador só diz o nome das câmeras depois da permissão.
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
const SWITCH_MS = 6000;
const REFOCUS_MS = 3000;
const REFOCUS_TIMES = 2;
const CAMERA_KEY = 'flyby-qr-camera';

/** A frase de um erro da câmera. */
function problemOf(error) {
  if (error?.name === 'NotAllowedError') return 'The camera is blocked for this site. Allow it in the browser, take a photo of the code, or paste it.';
  if (error?.name === 'NotFoundError') return 'No camera on this device. Paste the code instead.';
  return 'The camera did not open. Take a photo of the code, or paste it.';
}

/** Solta a câmera. */
const stop = (stream) => stream?.getTracks().forEach((t) => t.stop());

/** Os modos de foco que a câmera declara, ou undefined. */
const modesOf = (stream) => stream.getVideoTracks()[0]?.getCapabilities?.().focusMode;

/** Se a câmera foca sozinha; null quando o navegador não diz. */
function focuses(stream) {
  const modes = modesOf(stream);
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

/** A câmera que leu da última vez, ou null. */
function lastCamera() {
  try {
    return localStorage.getItem(CAMERA_KEY);
  } catch {
    return null;
  }
}

/** Guarda a câmera que leu. */
function keepCamera(deviceId) {
  try {
    if (deviceId) localStorage.setItem(CAMERA_KEY, deviceId);
  } catch { /* sem armazenamento, o leitor só não lembra */ }
}

/** Abre a câmera pedida, ou a que leu da última vez, ou a de trás que o aparelho escolhe. */
async function openCamera(deviceId) {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const open = (which) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...which, ...size } });
  if (deviceId) return open({ deviceId: { exact: deviceId } });
  const kept = lastCamera();
  const again = kept ? await open({ deviceId: { exact: kept } }).catch(() => null) : null;
  return again ?? open({ facingMode: 'environment' });
}

/** O leitor de QR. */
export default function QrScanner({ onRead, onLog = () => {} }) {
  const video = useRef(null);
  const photo = useRef(null);
  const [problem, setProblem] = useState('');
  const [missed, setMissed] = useState(false);
  const [wanted, setWanted] = useState({ id: null, byHand: false, tries: 0 });
  const [cameras, setCameras] = useState({ list: [], used: null });
  const read = useEffectEvent((text) => onRead(text, 'camera'));
  const tell = useEffectEvent((text) => onLog(text));

  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = null;
    let switcher = null;
    let focuser = null;
    let last = null;
    let turn = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const start = async () => {
      const opening = openCamera(wanted.id).then((s) => {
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
      if (!wanted.tries) tell(`Camera ${list.findIndex((d) => d.deviceId === used) + 1} of ${list.length}, ${el.videoWidth} x ${el.videoHeight}, focus: ${focus == null ? 'unknown' : focus ? 'automatic' : 'fixed'}${modesOf(media)?.length ? ` (${modesOf(media).join(', ')})` : ''}`);
      const other = list[(list.findIndex((d) => d.deviceId === used) + 1) % list.length]?.deviceId;
      const swap = !wanted.byHand && other && other !== used;
      const single = focus === false && modesOf(media).includes('single-shot');
      if (single) focuser = setInterval(() => media.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'single-shot' }] }).catch(() => {}), REFOCUS_MS);
      if (focus === false && !single && (!swap || wanted.tries < REFOCUS_TIMES)) switcher = setTimeout(() => setWanted({ ...wanted, id: used, tries: wanted.tries + 1 }), REFOCUS_MS);
      else if (swap) switcher = setTimeout(() => setWanted({ id: other, byHand: false, tries: 0 }), SWITCH_MS);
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
            clearTimeout(switcher);
            clearInterval(focuser);
            if (wanted.tries) tell(`Read after focusing again ${wanted.tries} times`);
            keepCamera(used);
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
      clearTimeout(switcher);
      clearInterval(focuser);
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
        {!problem && cameras.list.length > 1 && <Button onClick={() => setWanted({ id: next, byHand: true, tries: 0 })}>Change camera</Button>}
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
