import Anthropic from '@anthropic-ai/sdk';
import { LLMProvider, LLMRequest, LLMResponse } from './types';
import { env } from '../config/env';

export class AnthropicProvider implements LLMProvider {
  private client: Anthropic | null = null;

  constructor() {
    if (env.ANTHROPIC_API_KEY) {
      this.client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async chat(req: LLMRequest): Promise<LLMResponse> {
    if (!this.client) {
      throw new Error('Anthropic provider not configured');
    }

    const systemMsg = req.messages.find((m) => m.role === 'system');
    const userMessages = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const response = await this.client.messages.create({
      model: req.model,
      max_tokens: req.maxTokens ?? 1024,
      system: systemMsg?.content,
      messages: userMessages,
    });

    const content =
      response.content[0].type === 'text' ? response.content[0].text : '';

    return {
      content,
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
