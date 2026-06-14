import { detectSecrets } from './detectors/secrets';
import { InjectionHit } from './detectors/injection';

export interface ValidationResult {
  blocked: boolean;
  reason?: string;
}

export function validateOutput(
  responseText: string,
  detectedInjections: InjectionHit[],
): ValidationResult {
  // 1. Block if response contains secret patterns
  const secretHits = detectSecrets(responseText);
  if (secretHits.length > 0) {
    return { blocked: true, reason: `Response contains secret pattern: ${secretHits[0].type}` };
  }

  // 2. Block if response echoes an injection payload that was detected in the request
  for (const hit of detectedInjections) {
    const normalized = hit.matched.toLowerCase().replace(/\s+/g, ' ').trim();
    if (responseText.toLowerCase().includes(normalized)) {
      return { blocked: true, reason: `Response echoes injection payload (rule ${hit.ruleId})` };
    }
  }

  return { blocked: false };
}
