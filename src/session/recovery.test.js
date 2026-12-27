// =============================================================================
// recovery.test: a ordem da volta de uma sessão em silêncio
// =============================================================================
// O QUE FAZ
//   Confere a ordem: a ligação original, a reserva (logo para quem acordou, tarde para quem ficou), o convite novo.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { TIMES, recoveryStep, sleepGap } from './recovery';

describe('recovery', () => {
  it('segue boa enquanto chegam mensagens', () => {
    expect(recoveryStep({ now: 10000, lastSeen: 9000 })).toBe('ok');
    expect(recoveryStep({ now: 60000, lastSeen: 59500, wokeAt: 50000 })).toBe('ok');
  });

  it('pela internet, demora mais a chamar de queda', () => {
    expect(recoveryStep({ now: 7000, lastSeen: 1000, far: true })).toBe('ok');
    expect(recoveryStep({ now: 9000, lastSeen: 1000, far: true })).toBe('wait');
  });

  it('quem acordou espera pouco pela original e abre a reserva', () => {
    const s = { lastSeen: 1000, wokeAt: 60000, spareReady: true };
    expect(recoveryStep({ ...s, now: 60000 })).toBe('wait');
    expect(recoveryStep({ ...s, now: 60000 + TIMES.afterWake })).toBe('spare');
  });

  it('quem ficou acordado espera muito mais antes de gastar a reserva', () => {
    const s = { lastSeen: 1000, spareReady: true };
    expect(recoveryStep({ ...s, now: 1000 + TIMES.silent })).toBe('wait');
    expect(recoveryStep({ ...s, now: 1000 + TIMES.awake })).toBe('spare');
  });

  it('pede convite sem reserva, ou quando ela não abriu a tempo', () => {
    expect(recoveryStep({ now: 90000, lastSeen: 1000, wokeAt: 60000 })).toBe('invite');
    const s = { lastSeen: 1000, wokeAt: 60000, spareAt: 63000 };
    expect(recoveryStep({ ...s, now: 63000 + TIMES.spare - 1 })).toBe('wait');
    expect(recoveryStep({ ...s, now: 63000 + TIMES.spare })).toBe('invite');
  });

  it('quem ficou acordado nunca desiste: o outro pode estar dormindo', () => {
    expect(recoveryStep({ now: 600000, lastSeen: 1000 })).toBe('wait');
    expect(recoveryStep({ now: 600000, lastSeen: 1000, spareAt: 21000 })).toBe('wait');
  });

  it('quem acorda depois de gastar a reserva ainda espera por ela', () => {
    const s = { lastSeen: 1000, spareAt: 21000, wokeAt: 90000 };
    expect(recoveryStep({ ...s, now: 91000 })).toBe('wait');
    expect(recoveryStep({ ...s, now: 90000 + TIMES.spare })).toBe('invite');
  });

  it('uma mensagem depois da reserva volta tudo ao normal', () => {
    expect(recoveryStep({ now: 70000, lastSeen: 69000, wokeAt: 60000, spareAt: 63000 })).toBe('ok');
  });

  it('lê o sono pelo salto do relógio', () => {
    expect(sleepGap(1000, 2000)).toBe(0);
    expect(sleepGap(1000, 63000)).toBe(62000);
  });
});
