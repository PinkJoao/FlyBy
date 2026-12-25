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
//   openCamera(deviceId): a câmera pedida, a que leu da última vez, ou a de trás que foca sozinha.
//   exposuresOf(track): as exposições a alternar, da normal à mais escura que a câmera aceita.
//   focuses(stream): se ela foca sozinha. lastCamera(), keepCamera(deviceId): a câmera que leu, guardada no aparelho.
//   backCameras(): as câmeras de trás do aparelho. stop(stream): solta a câmera.
//   problemOf(error): a frase de um erro da câmera.
//
// DECISÕES E ARMADILHAS
//   - Dentro do app de propósito: no iPhone, o QR lido pela câmera do sistema abre o Safari, que não tem os
//     personagens do app instalado.
//   - A lente principal de um celular não foca de perto (uns 20 cm ou mais), e quem lê um QR aproxima até encher o quadro. Por isso
//     a lente que foca mostra e lê um recorte bem menor (`PART_FAR`): encher o quadro já deixa o celular longe o bastante. Com o
//     recorte antigo enchia-se o quadro a uns 12 cm, e nos testes de 2026-12-24 ela nunca leu (DDL-0441).
//   - A lente de foco fixo (`manual`) não tem o que refocar: reabri-la, como no DDL-0440, não adiantou.
//   - Nas oito leituras medidas em celular, nas duas lentes, o código foi lido até 1 s depois de a câmera ABRIR, nunca depois. A
//     explicação que cabe é a exposição: ela abre escura e clareia pelo ambiente, e a tela do outro estoura ou borra. Por
//     isso o leitor alterna a exposição (`EXPOSE_MS`), onde a câmera deixa, e o registro diz com qual leu (DDL-0442).
//   - Nenhuma lente é certeza: sem leitura em `SWITCH_MS`, passa para a outra, e a que leu abre primeiro na próxima. Quem
//     troca à mão fica com a que escolheu. O foco contínuo não é pedido: no Chromium do Android ele já é o padrão.
//   - O navegador só diz o nome das câmeras depois da permissão.
//   - Sem pedir tamanho, o navegador entrega 640 x 480, pouco para um QR: o pedido é 1920 x 1080, como preferência.
//   - Só o meio da imagem é mostrado, ampliado, e é o que o jsQR lê; o leitor do sistema lê a imagem inteira.
//   - O mesmo texto não é entregue duas vezes seguidas: um código recusado não repete o erro a cada quadro.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { loadNative, loadReader, pictureOf } from '../../session/qr';
import Button from '../common/Button';
import styles from './Session.module.css';

const EVERY_MS = 150;
const PART = 0.7;
const PART_FAR = 0.4;
const SIDE = 800;
const PHOTO_SIDES = [1600, 1000, 600];
const SWITCH_MS = 6000;
const EXPOSE_MS = 1500;
const CAMERA_KEY = 'flyby-qr-lens';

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

/** As exposições a alternar: a normal, meia e a mais escura que a câmera aceita. */
function exposuresOf(track) {
  const { min = 0, step = 0 } = track.getCapabilities?.().exposureCompensation ?? {};
  if (!(min < 0)) return [0];
  const half = step > 0 ? Math.round(min / 2 / step) * step : min / 2;
  return [0, half, min];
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

/** Abre a câmera pedida, ou a que leu da última vez, ou a de trás que foca sozinha. */
async function openCamera(deviceId) {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const open = (which) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...which, ...size } });
  const exact = (id) => open({ deviceId: { exact: id } });
  if (deviceId) return exact(deviceId);
  const kept = lastCamera();
  const again = kept ? await exact(kept).catch(() => null) : null;
  if (again) return again;
  const first = await open({ facingMode: 'environment' });
  if (focuses(first) !== false) return first;
  const used = first.getVideoTracks()[0].getSettings().deviceId;
  const others = (await backCameras()).filter((d) => d.deviceId !== used);
  stop(first);
  for (const other of others) {
    const stream = await exact(other.deviceId).catch(() => null);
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
  const [wanted, setWanted] = useState({ id: null, byHand: false });
  const [cameras, setCameras] = useState({ list: [], used: null, part: PART });
  const read = useEffectEvent((text) => onRead(text, 'camera'));
  const tell = useEffectEvent((text) => onLog(text));

  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = null;
    let switcher = null;
    let exposer = null;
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
      const [reader, native, media] = await Promise.all([loadReader(), loadNative(), opening]);
      if (!live) return;
      const el = video.current;
      el.srcObject = media;
      await el.play();
      const list = await backCameras().catch(() => []);
      if (!live) return;
      const [track] = media.getVideoTracks();
      const used = track.getSettings().deviceId;
      const focus = focuses(media);
      const share = focus ? PART_FAR : PART;
      setCameras({ list: list.map((d) => d.deviceId), used, part: share });
      const { focusMode, focusDistance } = track.getCapabilities?.() ?? {};
      const nearest = focusDistance?.min ? `, focuses from ${Math.round(focusDistance.min * 100)} cm` : '';
      tell(`Camera ${list.findIndex((d) => d.deviceId === used) + 1} of ${list.length}, ${el.videoWidth} x ${el.videoHeight}, focus: ${focusMode?.join(', ') || 'unknown'}${nearest}. Reader: ${native ? 'system and own' : 'own'}`);
      const other = list[(list.findIndex((d) => d.deviceId === used) + 1) % list.length]?.deviceId;
      let picture = null;
      const opened = Date.now();
      const exposures = exposuresOf(track);
      const seen = [];
      let at = 0;
      const note = () => {
        if (!picture) return;
        const { bright, sharp } = pictureOf(picture);
        seen[at % exposures.length] = `exposure ${exposures[at % exposures.length].toFixed(1)}: ${bright}% too bright, sharpness ${sharp}`;
      };
      if (exposures.length > 1) {
        exposer = setInterval(() => {
          note();
          at += 1;
          track.applyConstraints({ advanced: [{ exposureCompensation: exposures[at % exposures.length] }] }).catch(() => {});
        }, EXPOSE_MS);
      }
      if (!wanted.byHand && other && other !== used) {
        switcher = setTimeout(() => {
          note();
          tell(`No code seen. ${seen.filter(Boolean).join('; ')}`);
          setWanted({ id: other, byHand: false });
        }, SWITCH_MS);
      }
      const look = async () => {
        if (!live) return;
        if (el.videoWidth) {
          const part = Math.round(Math.min(el.videoWidth, el.videoHeight) * share);
          const side = Math.min(SIDE, part);
          canvas.width = side;
          canvas.height = side;
          ctx.drawImage(el, (el.videoWidth - part) / 2, (el.videoHeight - part) / 2, part, part, 0, 0, side, side);
          turn += 1;
          picture = ctx.getImageData(0, 0, side, side);
          const own = reader(picture, turn % 2 ? 'dontInvert' : 'onlyInvert');
          const text = own ?? await native?.(el);
          if (!live) return;
          if (text && text !== last) {
            last = text;
            clearTimeout(switcher);
            clearInterval(exposer);
            note();
            tell(`Read ${((Date.now() - opened) / 1000).toFixed(1)} s after opening, by the ${own ? 'own' : 'system'} reader. ${seen[at % exposures.length]}`);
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
      clearInterval(exposer);
      stop(stream);
    };
  }, [wanted]);

  const readPhoto = async (file) => {
    if (!file) return;
    setMissed(false);
    try {
      const [reader, native, image] = await Promise.all([loadReader(), loadNative(), createImageBitmap(file)]);
      const seen = await native?.(image);
      if (seen) {
        onRead(seen, 'photo');
        return;
      }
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
          <div className={styles.view} style={{ '--zoom': 1 / cameras.part }}>
            <video ref={video} muted playsInline aria-label="Camera" />
          </div>
          <p>Fit the code in the frame, holding this device about 25 cm (10 inches) away. If it looks blurred, move back.</p>
        </>
      )}
      <div className={styles.actions}>
        {!problem && cameras.list.length > 1 && <Button onClick={() => setWanted({ id: next, byHand: true })}>Change camera</Button>}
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
