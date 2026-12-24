export interface Usage {
  day?: number;
  attempts?: number;
  reservedCents?: number;
  minute?: number;
  clients?: Record<string, number>;
}

export interface Limits {
  perMinute: number;
  perDay: number;
  dailyCents: number;
  attemptCents: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function reserveAttempt(
  state: Usage,
  client: string,
  limits: Limits,
  now: number,
) {
  const day = Math.floor(now / DAY);
  const minute = Math.floor(now / MINUTE);
  if (state.day !== day) {
    state.day = day;
    state.attempts = 0;
    state.reservedCents = 0;
  }
  if (state.minute !== minute) {
    state.minute = minute;
    state.clients = {};
  }
  const clients = (state.clients ??= {});
  const used = clients[client] ?? 0;
  const attempts = (state.attempts ?? 0) + 1;
  const cost = (state.reservedCents ?? 0) + limits.attemptCents;
  if (attempts > limits.perDay || cost > limits.dailyCents)
    return { retryAfter: Math.ceil(((day + 1) * DAY - now) / 1000) };
  if (used >= limits.perMinute)
    return { retryAfter: Math.ceil(((minute + 1) * MINUTE - now) / 1000) };

  clients[client] = used + 1;
  state.attempts = attempts;
  state.reservedCents = cost;
  return {
    retryAfter: 0,
    attempts,
    reservedCents: cost,
    alert:
      attempts === Math.ceil(0.8 * limits.perDay) ||
      (cost >= limits.dailyCents * 0.8 &&
        cost - limits.attemptCents < limits.dailyCents * 0.8),
  };
}
