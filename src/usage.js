// =============================================================================
// usage: a conta de quantos aparelhos usam o FlyBy
// =============================================================================
// O QUE FAZ
//   Com o app à vista, manda um sinal a cada quatro minutos: o mês, um número sorteado neste aparelho e a hora, e mais nada.
//   Quem conduz o app lê a conta na página /usage (pages/Usage).
//
// FUNÇÕES
//   dayOf(ms): o dia, em 'AAAA-MM-DD', no horário de Brasília. countsHere(): se este endereço conta gente.
//   startUsage(): liga os sinais; desligada em Settings ("Count this device"), para, e o número sai do aparelho.
//   summary(data, now): a conta de um mês: { now, today, week, month, days: [[dia, quantos]] }.
//   ownerKey(), saveOwnerKey(key): a chave de quem lê os números, guardada só no aparelho. claimUsage(): cria a chave, e só funciona uma vez.
//   readUsage(month, key): os sinais de um mês.
//   Por dentro: draw(first): sorteia um número que começa com `first`. base(), idOf(month), beat(), forget().
//
// DECISÕES E ARMADILHAS
//   - O número é sorteado de novo a cada mês: ninguém é seguido de um mês para o outro. Por isso uma semana que passa de um mês para o outro
//     conta de novo quem aparece nos dois.
//   - Só o app publicado conta: o endereço local, a cópia de outra pessoa (sem VITE_SESSION_URL) e um navegador dirigido por programa ficam fora.
//   - O sinal é um pedido comum, que não ocupa lugar no limite de ligações do banco. Se ele recusa, o app não insiste até abrir de novo; sem
//     rede, o sinal se perde, e nada aparece na tela.
//   - As regras do banco (database.rules.json) aceitam só a forma daqui. A leitura pede a chave no `startAt`, a única parte de um endereço que
//     uma regra vê; ela começa com '-', antes de todo número, que começa com 'u', para a resposta vir inteira.
//   - O dia é o de Brasília em todo aparelho: um "hoje" só.
// -----------------------------------------------------------------------------

import { mailboxBase } from './session/mailbox';
import useSettingsStore from './store/settingsStore';

const BEAT_MS = 4 * 60_000;
const NOW_MS = 6 * 60_000;
const ID_KEY = 'flyby:usage';
const OWNER_KEY = 'flyby:usageKey';

const draw = (first) => first + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 21);

/** O dia de um instante, no horário de Brasília. */
export const dayOf = (ms) => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);

const base = () => globalThis.__flybyUsage ?? mailboxBase();

/** Se este endereço conta gente. */
export function countsHere() {
  if (globalThis.__flybyUsage) return true;
  return !!base() && !navigator.webdriver && !/^(localhost|127\.|10\.|192\.168\.|\[)/.test(location.hostname);
}

/** O número deste aparelho neste mês. */
function idOf(month) {
  try {
    const saved = JSON.parse(localStorage.getItem(ID_KEY) ?? 'null');
    if (saved?.month === month) return saved.id;
    const id = draw('u');
    localStorage.setItem(ID_KEY, JSON.stringify({ month, id }));
    return id;
  } catch {
    return null;
  }
}

/** Tira o número do aparelho. */
function forget() {
  try {
    localStorage.removeItem(ID_KEY);
  } catch {
    // sem localStorage, não há número guardado
  }
}

let last = 0;
let refused = false;

/** Manda um sinal, se está na hora. */
async function beat() {
  if (refused || document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - last < BEAT_MS) return;
  last = Date.now();
  const day = dayOf(last);
  const id = idOf(day.slice(0, 7));
  if (!id) return;
  try {
    const r = await fetch(`${base()}/usage/${day.slice(0, 7)}/${id}/${day.slice(8)}.json?print=silent`, { method: 'PUT', credentials: 'omit', body: '{".sv":"timestamp"}' });
    refused = !r.ok;
  } catch {
    // sem rede: o próximo sinal conta
  }
}

/** Liga a conta deste aparelho. */
export function startUsage() {
  if (!countsHere()) return;
  const look = () => (useSettingsStore.getState().countMe ? beat() : forget());
  setTimeout(look, 3000);
  setInterval(look, 60_000);
  document.addEventListener('visibilitychange', look);
  useSettingsStore.subscribe((s, was) => s.countMe !== was.countMe && look());
}

/** A conta de um mês. */
export function summary(data, now) {
  const today = dayOf(now);
  const since = dayOf(now - 6 * 86400_000);
  const days = {};
  const out = { now: 0, today: 0, week: 0, month: 0 };
  for (const [month, ids] of Object.entries(data)) {
    for (const seen of Object.values(ids ?? {})) {
      const mine = Object.entries(seen).map(([d, t]) => [`${month}-${d}`, t]);
      if (mine.some(([, t]) => now - t < NOW_MS)) out.now += 1;
      if (mine.some(([d]) => d === today)) out.today += 1;
      if (mine.some(([d]) => d >= since && d <= today)) out.week += 1;
      if (month === today.slice(0, 7)) out.month += 1;
      for (const [d] of mine) days[d] = (days[d] ?? 0) + 1;
    }
  }
  return { ...out, days: Object.entries(days).sort(([a], [b]) => b.localeCompare(a)) };
}

/** A chave guardada neste aparelho, ou null. */
export function ownerKey() {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

/** Guarda a chave. */
export function saveOwnerKey(key) {
  localStorage.setItem(OWNER_KEY, key);
}

/** Cria a chave de leitura; falha se já existe uma. */
export async function claimUsage() {
  const key = draw('-');
  const r = await fetch(`${base()}/usageKey.json?print=silent`, { method: 'PUT', credentials: 'omit', body: JSON.stringify(key) });
  if (!r.ok) throw new Error('refused');
  saveOwnerKey(key);
  return key;
}

/** Os sinais de um mês. */
export async function readUsage(month, key) {
  const r = await fetch(`${base()}/usage/${month}.json?orderBy=${encodeURIComponent('"$key"')}&startAt=${encodeURIComponent(JSON.stringify(key))}`, { credentials: 'omit', cache: 'no-store' });
  if (!r.ok) throw new Error('refused');
  return (await r.json()) ?? {};
}
