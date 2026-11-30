export interface JsonGenerationRequest {
  readonly systemInstruction: string;
  readonly prompt: string;
  readonly signal?: AbortSignal;
  readonly validateJson?: (json: string) => void;
}

export interface JsonTextGenerator {
  generateJson(request: JsonGenerationRequest): Promise<string>;
}

export class TransientGenerationError extends Error {
  constructor(cause?: unknown) {
    super("Falha temporária do provedor de IA.", { cause });
    this.name = "TransientGenerationError";
  }
}

const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);
export function retryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}
