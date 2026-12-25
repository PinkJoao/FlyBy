// =============================================================================
// CampaignCode: o QR fixo de uma campanha
// =============================================================================
// O QUE FAZ
//   Mostra o QR da campanha, que é sempre o mesmo, com copiar o link, salvar como imagem para imprimir e trocar por outro
//   (DDL-0455). Serve à janela do convite, com a sessão aberta, e à do Party, com ela fechada.
//
// FUNÇÕES
//   CampaignCode({ campaignId }): o QR e as ações.
//   savePicture(text, name): a imagem do QR com o nome da campanha, baixada.
//
// DECISÕES E ARMADILHAS
//   - Com a sessão fechada, abrir isto avisa a sala que nunca abriu (shutDoor): quem lê o QR antes da primeira sessão fica sabendo.
//   - Imprimir é por uma imagem: funciona no celular e cabe num grupo de mensagens.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { qrPath } from '../../session/qr';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys, { openDoor, shutDoor } from '../../store/campaignKeys';
import useSessionStore, { linkOf, renewKey } from '../../store/sessionStore';
import Button from '../common/Button';
import { confirm, problem } from '../common/dialog';
import { notify } from '../common/notify';
import QrCode from './QrCode';
import { copyOut } from './copyOut';
import styles from './Session.module.css';

const SIDE = 1000;
const FOOT = 160;

/** Baixa o QR como imagem. */
async function savePicture(text, name) {
  const { size, path } = await qrPath(text);
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE + FOOT });
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SIDE, SIDE + FOOT);
  g.fillStyle = '#000';
  g.textAlign = 'center';
  g.font = '600 52px sans-serif';
  g.fillText(name, SIDE / 2, SIDE + 20, SIDE - 80);
  g.font = '34px sans-serif';
  g.fillText('Scan to join in FlyBy', SIDE / 2, SIDE + 84, SIDE - 80);
  g.scale(SIDE / size, SIDE / size);
  g.fill(new Path2D(path));
  const url = URL.createObjectURL(await new Promise((resolve) => { canvas.toBlob(resolve); }));
  Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\w.-]+/g, '_')}-qr.png` }).click();
  URL.revokeObjectURL(url);
}

export default function CampaignCode({ campaignId }) {
  const secret = useCampaignKeys((s) => s.doors[campaignId]?.secret);
  const name = useAdventureStore((s) => s.campaigns.find((c) => c.id === campaignId)?.name) || 'Untitled campaign';
  const hosting = useSessionStore((s) => s.host?.campaignId === campaignId);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    openDoor(campaignId);
    if (!hosting) shutDoor(campaignId, name).catch(() => {});
  }, [campaignId, name, hosting]);

  if (!secret) return null;
  const link = linkOf(secret);

  const renew = async () => {
    if (!(await confirm({ title: 'Make a new QR code?', message: 'The one you printed or sent stops working. Players already in the campaign get the new one by themselves.', confirmLabel: 'New QR code' }))) return;
    setBusy(true);
    try {
      await renewKey(campaignId, name);
      notify('New QR code ready');
    } catch {
      await problem({ title: 'The QR code did not change', message: 'This needs the internet. Check your connection and try again.' });
    }
    setBusy(false);
  };

  return (
    <div className={styles.panel}>
      <QrCode text={link} label="Invite link" />
      <p>
        {hosting ? 'Scan it with the phone camera, on the same Wi-Fi as this device.' : 'Players scan it with the phone camera.'}
        {' '}It is always the same code for this campaign: you accept each player once, and after that they join with one tap on the sheet.
      </p>
      <div className={styles.actions}>
        <Button variant="primary" onClick={() => copyOut(link, 'Invite link')}>Copy link</Button>
        <Button onClick={() => savePicture(link, name)}>Save picture</Button>
        <Button busy={busy} busyLabel="Changing" onClick={renew}>New QR code</Button>
      </div>
    </div>
  );
}
