import { DurableObject } from "cloudflare:workers";
import { reserveAttempt } from "./src/infrastructure/ai/quota-policy.ts";

export { default } from "./.open-next/worker.js";

export class AiQuota extends DurableObject {
  reserve(client, limits) {
    const storage = this.ctx.storage;
    return storage.transactionSync(() => {
      const state = storage.kv.get("usage") ?? {};
      const result = reserveAttempt(state, client, limits, Date.now());
      if (!result.retryAfter) storage.kv.put("usage", state);
      return result;
    });
  }
}

export * from "./.open-next/worker.js";
export { AdaptationBudget } from "./src/infrastructure/ai/adaptation-budget.ts";
