import { monitorAdaptation } from "@/infrastructure/monitoring";
import { z } from "zod";
import { MAX_INPUT_CHARS } from "@/core/domain/activity-limits";
import { ValidationError } from "@/core/domain/errors";
import { createAdaptActivityUseCase } from "@/infrastructure/container";
import { toErrorResponse } from "../error-response";
import { PRIVATE_HEADERS, readJson } from "../request-body";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  text: z.string(),
  profileId: z.string().max(32),
  confirmedNoPersonalData: z.literal(true),
});

export function POST(request: Request) {
  return monitorAdaptation(() => adapt(request));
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
  } catch (error) {
    return toErrorResponse(error);
  }
}
