// =============================================================================
// recovery: o que fazer quando a sessão fica em silêncio
// =============================================================================
// O QUE FAZ
//   A regra pura da volta: dado quando chegou a última mensagem e quando este aparelho acordou, diz se a ligação está
//   boa, se é hora de esperar, de abrir a conexão reserva ou de pedir um convite novo.
//
// FUNÇÕES
//   recoveryStep({ now, lastSeen, wokeAt, spareReady, spareAt, far }): 'ok' | 'wait' | 'spare' | 'invite'.
//   sleepGap(before, now): quanto o aparelho dormiu entre duas batidas do relógio, ou 0.
//   TIMES: os tempos, em milissegundos.
//
// DECISÕES E ARMADILHAS
//   - A ligação original vem primeiro: congelando um navegador por 45 s ela voltou sozinha, com o canal ainda aberto
//     (no PC). A reserva é para quando ela não volta.
//   - Quem acabou de acordar abre a reserva logo; quem ficou acordado espera bem mais, porque o outro pode estar
//     dormindo e a reserva só serve uma vez.
//   - Só quem acordou conclui que precisa de um convite novo: para quem ficou acordado, o outro pode só estar dormindo, e
//     volta sozinho muito depois de a reserva deste lado ter sido gasta (visto na tela de teste, 30 s de sono).
//   - Pela internet (`far`), uns segundos sem resposta são comuns no 4G: a queda só vale depois de `silentFar`.
//   - O aparelho suspenso não roda relógio: o sono aparece como um salto entre duas batidas.
// -----------------------------------------------------------------------------

export const TIMES = {
  beat: 1000,
  silent: 5000,
  silentFar: 8000,
  afterWake: 3000,
  awake: 20000,
  spare: 12000,
  sleep: 4000,
};

/** Quanto o aparelho dormiu entre duas batidas do relógio, ou 0. */
export function sleepGap(before, now) {
  return now - before > TIMES.sleep ? now - before : 0;
}

/**
 * O próximo passo da volta.
 * @param {{ now: number, lastSeen: number, wokeAt?: number|null, spareReady?: boolean, spareAt?: number|null, far?: boolean }} s
 * @returns {'ok'|'wait'|'spare'|'invite'}
 */
export function recoveryStep({ now, lastSeen, wokeAt = null, spareReady = false, spareAt = null, far = false }) {
  const woke = wokeAt != null && wokeAt > lastSeen;
  const quiet = now - (woke ? wokeAt : lastSeen);
  if (!woke && quiet < (far ? TIMES.silentFar : TIMES.silent)) return 'ok';
  const giveUp = woke ? 'invite' : 'wait';
  if (spareAt != null && spareAt > lastSeen) return now - Math.max(spareAt, woke ? wokeAt : 0) < TIMES.spare ? 'wait' : giveUp;
  if (quiet < (woke ? TIMES.afterWake : TIMES.awake)) return 'wait';
  return spareReady ? 'spare' : giveUp;
}
