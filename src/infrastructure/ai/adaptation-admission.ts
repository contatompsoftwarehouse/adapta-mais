import { budgetLimits, releaseAdaptation, reserveAdaptation } from "./adaptation-budget";

interface BudgetStub {
  fetch(input: string, init: RequestInit): Promise<Response>;
}

interface BudgetBindings {
  AI_CLIENT_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  AI_BUDGET?: { getByName(name: string): BudgetStub };
}

type Admission = { retryAfter: number } | { release(): void };

let localState: ReturnType<typeof releaseAdaptation>;

export async function admitAdaptation(request: Request): Promise<Admission> {
  if (process.env.NEXT_PUBLIC_DOCUMENTS_MODE !== "browser") {
    const result = reserveAdaptation(
      localState,
      budgetLimits({
        AI_DAILY_LIMIT: process.env.AI_DAILY_LIMIT,
        AI_CONCURRENCY_LIMIT: process.env.AI_CONCURRENCY_LIMIT,
      }),
      Date.now(),
    );
    if ("retryAfter" in result) return { retryAfter: result.retryAfter };
    localState = result.state;
    return {
      release: () => {
        localState = releaseAdaptation(localState, result.lease) ?? localState;
      },
    };
  }

  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env, ctx } = getCloudflareContext();
  const { AI_CLIENT_LIMIT, AI_BUDGET } = env as BudgetBindings;
  if (!AI_CLIENT_LIMIT || !AI_BUDGET)
    throw new Error("AI admission bindings unavailable");

  const key = request.headers.get("cf-connecting-ip") ?? "unknown";
  const client = await AI_CLIENT_LIMIT.limit({ key });
  if (!client.success) return { retryAfter: 60 };

  const budget = AI_BUDGET.getByName("public-adaptation");
  const response = await budget.fetch("https://budget.internal/", { method: "POST" });
  if (response.status === 429)
    return { retryAfter: Number(response.headers.get("retry-after")) || 10 };
  if (!response.ok) throw new Error("AI budget unavailable");
  const lease = await response.text();
  return {
    release: () => {
      ctx.waitUntil(
        budget
          .fetch(`https://budget.internal/${lease}`, { method: "DELETE" })
          .catch(() => {
            console.warn("[AI_BUDGET_RELEASE_FAILED]");
          }),
      );
    },
  };
}
