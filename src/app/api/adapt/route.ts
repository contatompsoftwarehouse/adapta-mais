import { monitorAdaptation } from "@/infrastructure/monitoring";
import { z } from "zod";
import { MAX_INPUT_CHARS } from "@/core/domain/activity-limits";
import { privacyWarning } from "@/core/domain/activity-privacy";
import { ValidationError } from "@/core/domain/errors";
import { isLearningProfileId } from "@/core/profiles";
import { admitAdaptation } from "@/infrastructure/ai/adaptation-admission";
import { createAdaptActivityUseCase } from "@/infrastructure/container";
import { toErrorResponse } from "../error-response";
import { PRIVATE_HEADERS, readJson } from "../request-body";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_INPUT_CHARS),
  profileId: z.string().max(32).refine(isLearningProfileId),
  confirmedNoPersonalData: z.literal(true),
});

export function POST(request: Request) {
  if (process.env.AI_METRICS === "false") return adapt(request);
  return monitorAdaptation(() => adapt(request));
}

function unavailable() {
  return Response.json(
    {
      error: {
        code: "AI_UNAVAILABLE",
        message: "A IA está indisponível no momento.",
      },
    },
    { status: 503, headers: PRIVATE_HEADERS },
  );
}

async function adapt(request: Request) {
  try {
    const body = await readJson(request, MAX_INPUT_CHARS * 6 + 1024);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        "Informe a atividade, o perfil e confirme que o texto está sem dados pessoais de alunos.",
      );
    }

    const warning = privacyWarning(parsed.data.text);
    if (warning) throw new ValidationError(warning);

    if (!process.env.GEMINI_API_KEY?.trim() && !process.env.OPENAI_API_KEY?.trim()) {
      return unavailable();
    }

    let admission: Awaited<ReturnType<typeof admitAdaptation>>;
    try {
      admission = await admitAdaptation(request);
    } catch {
      console.error("[AI_ADMISSION_UNAVAILABLE]");
      return unavailable();
    }
    if ("retryAfter" in admission) {
      return Response.json(
        {
          error: {
            code: "AI_LIMIT_REACHED",
            message: "A IA atingiu um limite de uso. Tente mais tarde.",
          },
        },
        {
          status: 429,
          headers: { ...PRIVATE_HEADERS, "Retry-After": String(admission.retryAfter) },
        },
      );
    }

    try {
      const { activity, profile } = await createAdaptActivityUseCase().execute(
        parsed.data,
        request.signal,
      );
      return Response.json(
        {
          activity,
          profile: { id: profile.id, label: profile.label, visual: profile.visual },
        },
        { headers: PRIVATE_HEADERS },
      );
    } finally {
      admission.release();
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
