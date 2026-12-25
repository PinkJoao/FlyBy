// =============================================================================
// UpdatingScreen: a tela exibida enquanto o compêndio é baixado
// -----------------------------------------------------------------------------

import WaitFace from './WaitFace';
import styles from './UpdatingScreen.module.css';

export default function UpdatingScreen({ progress }) {
  const { done = 0, total = 0 } = progress ?? {};
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <WaitFace>
      <h1 className={styles.title}>Getting the rules…</h1>
      <p className={styles.subtitle}>
        This happens once in a while. After it, the app opens at once, even offline.
      </p>

      <div
        className={styles.bar}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={styles.fill} style={{ width: `${pct}%` }} />
      </div>
      <p className={styles.count}>
        {total > 0 ? `${done} / ${total} files` : 'Connecting…'}
      </p>
    </WaitFace>
  );
}
