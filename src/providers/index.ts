import { LLMProvider } from './types';
import { AnthropicProvider } from './anthropic';
import { OpenAIProvider } from './openai';

const registry: Record<string, LLMProvider> = {
  'claude-3-5-sonnet-20241022': new AnthropicProvider(),
  'claude-3-haiku-20240307': new AnthropicProvider(),
  'gpt-4o': new OpenAIProvider(),
};

export function getProvider(model: string): LLMProvider | undefined {
  return registry[model];
}

export function providerStatus(): Record<string, boolean> {
  return {
    anthropic: new AnthropicProvider().isAvailable(),
    openai: new OpenAIProvider().isAvailable(),
  };
}
