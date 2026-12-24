import type { AdaptedActivity } from "../domain/activity";
import { privacyWarning } from "../domain/activity-privacy";
import { ValidationError } from "../domain/errors";
import type { LearningProfile } from "../domain/learning-profile";
import type { ActivityAdapter } from "../ports/activity-adapter.port";
import { getProfile, isLearningProfileId } from "../profiles";

export interface AdaptActivityInput {
  readonly text: string;
  readonly profileId: string;
}

export interface AdaptActivityOutput {
  readonly activity: AdaptedActivity;
  readonly profile: LearningProfile;
}

export class AdaptActivityUseCase {
  constructor(
    private readonly adapter: ActivityAdapter,
    private readonly maxInputChars: number,
  ) {}

  async execute(
    input: AdaptActivityInput,
    signal?: AbortSignal,
  ): Promise<AdaptActivityOutput> {
    const sourceText = input.text.trim();

    if (sourceText.length === 0) {
      throw new ValidationError("O texto da atividade não pode estar vazio.");
    }
    if (input.text.length > this.maxInputChars) {
      throw new ValidationError(
        `O texto excede o limite de ${this.maxInputChars} caracteres.`,
      );
    }
    if (!isLearningProfileId(input.profileId)) {
      throw new ValidationError("Perfil de aprendizagem inválido.");
    }

    const warning = privacyWarning(sourceText);
    if (warning) throw new ValidationError(warning);
    const profile = getProfile(input.profileId);
    const activity = await this.adapter.adapt({
      sourceText,
      profile,
      ...(signal ? { signal } : {}),
    });

    return { activity, profile };
  }
}
