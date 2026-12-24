import { ApiError, GoogleGenAI } from "@google/genai";
import { GEMINI_RESPONSE_SCHEMA } from "./adapted-activity.schema";
import {
  retryableStatus,
  TransientGenerationError,
  type JsonGenerationRequest,
  type JsonTextGenerator,
} from "./text-generator";

export class GeminiTextGenerator implements JsonTextGenerator {
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: { retryOptions: { attempts: 1 } },
    });
  }

  async generateJson(request: JsonGenerationRequest): Promise<string> {
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: request.prompt,
        config: {
          systemInstruction: request.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: GEMINI_RESPONSE_SCHEMA,
          temperature: 0.3,
          maxOutputTokens: 12_288,
          abortSignal: request.signal,
        },
      });
      return response.text ?? "";
    } catch (error) {
      console.warn("[GEMINI_FAILURE]", {
        status: error instanceof ApiError ? error.status : undefined,
        aborted: request.signal?.aborted ?? false,
        network: error instanceof TypeError,
      });
      const retry =
        error instanceof ApiError
          ? retryableStatus(error.status)
          : error instanceof TypeError && !request.signal?.aborted;
      throw retry ? new TransientGenerationError(error) : error;
    }
  }
}
