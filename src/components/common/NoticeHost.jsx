// =============================================================================
// NoticeHost: o aviso curto no pé da tela
// =============================================================================
// O QUE FAZ
//   Desenha o aviso do noticeStore por NOTICE_MS e o tira com uma saída curta. Montado uma vez, no App.
//
// FUNÇÕES
//   NoticeHost(): a região viva, sempre na página.
//   Notice({ notice, onGone }): um aviso, com o tempo dele.
//
// DECISÕES E ARMADILHAS
//   - A região `role="status"` existe antes do aviso: um leitor de tela só lê o que MUDA numa região que já conhece.
//   - O aviso não recebe toque: pode ficar sobre um botão do pé da tela, e o toque passa para ele. Só o que leva a algum lugar (`onTap`, a mensagem
//     da mesa) é um botão.
//   - Fica acima das janelas (quem copiou de dentro de uma vê o aviso) e abaixo do "A new version is ready".
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import useNoticeStore from '../../store/noticeStore';
import Icon from './Icon';
import styles from './NoticeHost.module.css';
import { DUR } from '../../motion';

const NOTICE_MS = 4000;
const EXIT_MS = DUR.exit;

/** Um aviso, do aparecer ao sumir. */
function Notice({ notice, onGone }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), NOTICE_MS);
    const gone = setTimeout(() => onGone(notice.id), NOTICE_MS + EXIT_MS);
    return () => {
      clearTimeout(out);
      clearTimeout(gone);
    };
  }, [notice.id, onGone]);
  const { onTap } = notice;
  const As = onTap ? 'button' : 'span';
  const tap = () => {
    onGone(notice.id);
    onTap();
  };
  return (
    <As type={onTap ? 'button' : undefined} onClick={onTap ? tap : undefined} className={`${styles.notice} ${onTap ? styles.tap : ''} motion-rise ${leaving ? styles.leaving : ''}`} data-notice>
      <Icon name={notice.icon ?? 'check'} className={styles.icon} />
      <span className={styles.text}>{notice.text}</span>
    </As>
  );
}

/** A região dos avisos. */
export default function NoticeHost() {
  const notice = useNoticeStore((s) => s.notice);
  const hide = useNoticeStore((s) => s.hide);
  return createPortal(
    <div className={styles.host} role="status" aria-live="polite">
      {notice && <Notice key={notice.id} notice={notice} onGone={hide} />}
    </div>,
    document.body,
  );
}
