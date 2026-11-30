import { z } from "zod";
import {
  retryableStatus,
  TransientGenerationError,
  type JsonGenerationRequest,
  type JsonTextGenerator,
} from "./text-generator";

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

export class OpenAiTextGenerator implements JsonTextGenerator {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async generateJson(request: JsonGenerationRequest): Promise<string> {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        signal: request.signal,
        body: JSON.stringify({
          model: this.model,
          store: false,
          max_completion_tokens: 12_288,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: request.systemInstruction },
            { role: "user", content: request.prompt },
          ],
        }),
      });
    } catch (error) {
      throw request.signal?.aborted ? error : new TransientGenerationError(error);
    }
    if (!response.ok) {
      await response.body?.cancel();
      if (retryableStatus(response.status)) throw new TransientGenerationError();
      throw new Error("O provedor reserva recusou a adaptação.");
    }
    return responseSchema.parse(await response.json()).choices[0].message.content;
  }
}
