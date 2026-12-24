import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { AiQuotaError, AppError } from "@/core/domain/errors";
import { reserveAttempt, type Limits, type Usage } from "./quota-policy";

type Decision = ReturnType<typeof reserveAttempt>;
interface QuotaNamespace {
  getByName(name: string): { reserve(client: string, limits: Limits): Promise<Decision> };
}

async function reserveOnWorker(limits: Limits) {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = getCloudflareContext();
  const quota = (env as unknown as { AI_QUOTA: QuotaNamespace }).AI_QUOTA;
  const ip = (await headers()).get("cf-connecting-ip") ?? "unknown";
  const client = createHash("sha256")
    .update(String(Math.floor(Date.now() / 60000)))
    .update(":")
    .update(ip)
    .digest("hex");
  return quota.getByName("global").reserve(client, limits);
}

export function createAttemptGuard(limits: Limits) {
  const state: Usage = {};
  return async () => {
    let decision: Decision;
    try {
      decision =
        process.env.NEXT_PUBLIC_WORKER_BUILD === "true"
          ? await reserveOnWorker(limits)
          : reserveAttempt(state, "local", limits, Date.now());
    } catch {
      console.error("[AI_QUOTA_UNAVAILABLE]");
      throw new AppError(
        "Controle de uso indisponível. Use Só formatar.",
        "AI_QUOTA_UNAVAILABLE",
        503,
      );
    }
    if (decision.retryAfter) throw new AiQuotaError(decision.retryAfter);
    if (process.env.AI_METRICS !== "false")
      console.info({
        event: "ai.usage",
        attempts: decision.attempts,
        reservedCents: decision.reservedCents,
      });
    if (decision.alert) console.warn("[AI_QUOTA_80_PERCENT]");
  };
}
