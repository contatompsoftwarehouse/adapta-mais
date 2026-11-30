import { adaptResultSchema } from "@/core/domain/activity-schema";
import { extractApiErrorMessage } from "./api-error-message";
import type { AdaptedActivity } from "@/core/domain/activity";
import type { LearningProfileId, VisualRules } from "@/core/domain/learning-profile";

export interface AdaptRequest {
  readonly text: string;
  readonly confirmedNoPersonalData: true;
  readonly profileId: LearningProfileId;
}

export interface AdaptResult {
  readonly activity: AdaptedActivity;
  readonly formattedOnly?: boolean;
  readonly profile: {
    readonly id: LearningProfileId;
    readonly label: string;
    readonly visual: VisualRules;
  };
}

export class AdaptApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdaptApiError";
  }
}

const REQUEST_TIMEOUT_MS = 55_000;
const GENERIC_ERROR = "Não foi possível adaptar a atividade. Tente novamente.";

export async function requestAdaptation(
  request: AdaptRequest,
  signal?: AbortSignal,
): Promise<AdaptResult> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch("/api/adapt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: combined,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AdaptApiError(
        "A adaptação demorou mais que o esperado. Tente novamente.",
      );
    }
    throw new AdaptApiError("Sem conexão com o servidor. Verifique sua internet.");
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) throw new AdaptApiError(extractApiErrorMessage(data, GENERIC_ERROR));
  const parsed = adaptResultSchema.safeParse(data);
  if (!parsed.success) throw new AdaptApiError(GENERIC_ERROR);
  return parsed.data;
}
