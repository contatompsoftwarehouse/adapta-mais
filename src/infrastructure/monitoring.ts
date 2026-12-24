import type { AttemptMetric } from "./ai/resilient-text-generator";

export function recordAttempt({ fallback, attempt, durationMs, outcome }: AttemptMetric) {
  console.info({ event: "ai.attempt", fallback, attempt, durationMs, outcome });
}

export async function monitorAdaptation(run: () => Promise<Response>) {
  const started = Date.now();
  let status = 500;
  try {
    const response = await run();
    status = response.status;
    return response;
  } finally {
    const durationMs = Date.now() - started;
    const metric = { event: "ai.request", status, durationMs };
    if (status >= 500) console.error(metric);
    else if (status === 429 || durationMs >= 30000) console.warn(metric);
    else console.info(metric);
  }
}
