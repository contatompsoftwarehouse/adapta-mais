const DAY_MS = 86_400_000;
const LEASE_MS = 65_000;

interface BudgetState {
  readonly day: number;
  readonly admissions: number;
  readonly leases: Record<string, number>;
}

interface BudgetLimits {
  readonly daily: number;
  readonly concurrent: number;
}

export function budgetLimits(env: {
  AI_DAILY_LIMIT?: unknown;
  AI_CONCURRENCY_LIMIT?: unknown;
}): BudgetLimits {
  function integer(value: unknown, fallback: number, maximum: number) {
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 1 && number <= maximum
      ? number
      : fallback;
  }
  return {
    daily: integer(env.AI_DAILY_LIMIT, 100, 10_000),
    concurrent: integer(env.AI_CONCURRENCY_LIMIT, 4, 100),
  };
}

export function reserveAdaptation(
  state: BudgetState | undefined,
  limits: BudgetLimits,
  now: number,
): { retryAfter: number } | { lease: string; state: BudgetState } {
  const day = Math.floor(now / DAY_MS);
  const admissions = state?.day === day ? state.admissions : 0;
  const leases = Object.fromEntries(
    Object.entries(state?.leases ?? {}).filter(([, expires]) => expires > now),
  );
  if (admissions >= limits.daily) {
    return { retryAfter: Math.ceil(((day + 1) * DAY_MS - now) / 1000) } as const;
  }
  if (Object.keys(leases).length >= limits.concurrent) return { retryAfter: 10 } as const;
  const lease = crypto.randomUUID();
  leases[lease] = now + LEASE_MS;
  return { lease, state: { day, admissions: admissions + 1, leases } } as const;
}

export function releaseAdaptation(state: BudgetState | undefined, lease: string) {
  if (!state || !Object.hasOwn(state.leases, lease)) return undefined;
  const leases = { ...state.leases };
  delete leases[lease];
  return { ...state, leases };
}

interface BudgetStorage {
  get<T>(key: string): T | undefined;
  put<T>(key: string, value: T): void;
}

// The SQLite-backed Durable Object runs these synchronous reads and writes
// in one turn, including when requests arrive from different Worker locations.
export class AdaptationBudget {
  constructor(
    private readonly context: { storage: { kv: BudgetStorage } },
    private readonly env: Parameters<typeof budgetLimits>[0],
  ) {}

  async fetch(request: Request) {
    const { kv } = this.context.storage;
    if (request.method === "POST") {
      const result = reserveAdaptation(
        kv.get<BudgetState>("budget"),
        budgetLimits(this.env),
        Date.now(),
      );
      if ("retryAfter" in result) {
        return new Response(null, {
          status: 429,
          headers: { "Retry-After": String(result.retryAfter) },
        });
      }
      kv.put("budget", result.state);
      return new Response(result.lease);
    }
    if (request.method === "DELETE") {
      const lease = new URL(request.url).pathname.slice(1);
      const next = releaseAdaptation(kv.get("budget"), lease);
      if (next) kv.put("budget", next);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 405 });
  }
}
