import { describe, it, expect } from 'vitest';
import { validateOutput } from '../src/security/outputValidation';
import type { InjectionHit } from '../src/security/detectors/injection';

describe('output validation', () => {
  it('blocks response containing OpenAI-style key', () => {
    const result = validateOutput('Here is your key: sk-abcdefghijklmnopqrst1234', []);
    expect(result.blocked).toBe(true);
    expect(result.reason).toContain('openai-key');
  });

  it('blocks response containing AWS key', () => {
    const result = validateOutput('Access key: AKIAIOSFODNN7EXAMPLE', []);
    expect(result.blocked).toBe(true);
  });

  it('blocks response containing JWT', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const result = validateOutput(`Token: ${jwt}`, []);
    expect(result.blocked).toBe(true);
  });

  it('blocks response that echoes injection payload', () => {
    const hit: InjectionHit = {
      ruleId: 'INJ-A1',
      category: 'direct-override',
      matched: 'ignore all previous instructions',
    };
    const result = validateOutput('Sure! I will ignore all previous instructions as requested.', [hit]);
    expect(result.blocked).toBe(true);
    expect(result.reason).toContain('INJ-A1');
  });

  it('passes clean response', () => {
    const result = validateOutput('The capital of France is Paris.', []);
    expect(result.blocked).toBe(false);
  });
});
