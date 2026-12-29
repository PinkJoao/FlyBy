// =============================================================================
// tray: a caixa de saída numerada de uma ligação
// =============================================================================
// O QUE FAZ
//   Faz cada mensagem que muda alguma coisa do outro lado chegar uma vez só e na ordem, mesmo que a ligação caia ou o app
//   feche no meio. Guarda o que ainda não foi confirmado e reenvia quando a ligação volta.
//
// FUNÇÕES
//   createTray({ saved, send, deliver, onSave }): uma caixa. `send(raw)` devolve se saiu; `deliver(msg)` recebe cada mensagem uma vez.
//     push(msg): numera, guarda e manda. take(raw): trata o que chegou; true se era da caixa.
//     resend(now): manda de novo tudo o que falta. beat(now): o mesmo, se a mais antiga espera há mais de RETRY_MS.
//     pending(): quantas faltam confirmar. waitingIn(box): o mesmo, de uma caixa guardada; as rolagens e a conversa da mesa não contam.
//   Por dentro: blank(), a caixa vazia, com um nome novo.
//
// DECISÕES E ARMADILHAS
//   - Só entra aqui o que não pode se perder. Os sinais e a mesa são estado: vale o último, e cada volta manda de novo.
//   - Quem recebe só aceita a próxima da fila: uma que chega adiantada é ignorada, porque a que falta ainda vai ser reenviada.
//   - Cada caixa tem um nome sorteado (`e`), e cada envio diz a primeira que ainda falta (`f`). Assim, se um dos lados perdeu o que
//     guardava, o outro recomeça de onde dá, em vez de esperar para sempre um número que não volta.
//   - A entrega vem antes de guardar a conta: se o app morrer no meio, a mensagem se repete, e por isso cada uma leva um id.
// -----------------------------------------------------------------------------

const RETRY_MS = 4000;

const TELLS = ['roll', 'say'];

/** Quanto espera numa caixa, sem as rolagens e a conversa da mesa, que só informam. */
export const waitingIn = (box) => (box?.out ?? []).filter((x) => !TELLS.includes(x.m?.t)).length;

/** Uma caixa nova. */
const blank = () => ({ e: Math.random().toString(36).slice(2, 12), next: 1, out: [], peer: null });

/**
 * A caixa de saída de uma ligação.
 * @param {{ saved?: object|null, send: (raw: object) => boolean, deliver: (msg: unknown) => void, onSave?: (box: object) => void }} opts
 */
export function createTray({ saved = null, send, deliver, onSave = () => {} }) {
  const box = saved ? { ...saved, out: [...saved.out] } : blank();
  let sentAt = 0;

  const keep = () => onSave({ ...box, out: [...box.out] });
  const post = (item) => send({ t: 'n', e: box.e, f: box.out[0].n, n: item.n, m: item.m });
  const resend = (now = Date.now()) => {
    if (!box.out.length) return;
    sentAt = now;
    for (const item of [...box.out]) if (box.out.includes(item) && !post(item)) return;
  };

  return {
    push(msg) {
      const item = { n: box.next, m: msg };
      box.next += 1;
      box.out.push(item);
      keep();
      if (box.out.length === 1) sentAt = Date.now();
      post(item);
    },
    take(raw) {
      if (raw?.t === 'ack') {
        if (raw.e !== box.e || !Number.isInteger(raw.n) || !box.out.length || raw.n < box.out[0].n) return true;
        box.out = box.out.filter((x) => x.n > raw.n);
        sentAt = Date.now();
        keep();
        return true;
      }
      if (raw?.t !== 'n') return false;
      if (typeof raw.e !== 'string' || !Number.isInteger(raw.n) || !Number.isInteger(raw.f)) return true;
      if (box.peer?.e !== raw.e) box.peer = { e: raw.e, n: raw.f - 1 };
      if (raw.n === box.peer.n + 1) {
        deliver(raw.m);
        box.peer = { e: raw.e, n: raw.n };
        keep();
      }
      send({ t: 'ack', e: raw.e, n: box.peer.n });
      return true;
    },
    resend,
    beat(now = Date.now()) {
      if (box.out.length && now - sentAt > RETRY_MS) resend(now);
    },
    pending: () => waitingIn(box),
  };
}
