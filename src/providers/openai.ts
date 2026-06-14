import OpenAI from 'openai';
import { LLMProvider, LLMRequest, LLMResponse } from './types';
import { env } from '../config/env';

export class OpenAIProvider implements LLMProvider {
  private client: OpenAI | null = null;

  constructor() {
    if (env.OPENAI_API_KEY) {
      this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async chat(req: LLMRequest): Promise<LLMResponse> {
    if (!this.client) {
      throw new Error('OpenAI provider not configured — set OPENAI_API_KEY');
    }

    const messages = req.messages.map((m) => ({
      role: m.role as 'system' | 'user' | 'assistant',
      content: m.content,
    }));

    const response = await this.client.chat.completions.create({
      model: req.model,
      messages,
      max_tokens: req.maxTokens ?? 1024,
    });

    const content = response.choices[0]?.message?.content ?? '';

    return {
      content,
      model: response.model,
      usage: {
        inputTokens: response.usage?.prompt_tokens ?? 0,
        outputTokens: response.usage?.completion_tokens ?? 0,
      },
    };
  }
}
