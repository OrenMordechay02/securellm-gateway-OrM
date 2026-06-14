import { createHash, randomBytes } from 'crypto';
import { detectPii, PiiSpan } from './detectors/pii';

export interface RedactionMap {
  [token: string]: string; // token → original value
}

export interface RedactionResult {
  redacted: string;
  map: RedactionMap;
}

function makeToken(type: string, value: string): string {
  const short = createHash('sha256').update(value).digest('hex').slice(0, 4);
  return `«PII:${type}:${short}»`; // «PII:email:7f3a»
}

export function redactPii(input: string): RedactionResult {
  const spans: PiiSpan[] = detectPii(input);
  const map: RedactionMap = {};

  if (spans.length === 0) return { redacted: input, map };

  // Build redacted string from right to left to preserve offsets
  let result = input;
  for (let i = spans.length - 1; i >= 0; i--) {
    const span = spans[i];
    const token = makeToken(span.type, span.value);
    map[token] = span.value;
    result = result.slice(0, span.start) + token + result.slice(span.end);
  }

  return { redacted: result, map };
}

export function detokenize(text: string, map: RedactionMap): string {
  let result = text;
  for (const [token, original] of Object.entries(map)) {
    result = result.split(token).join(original);
  }
  return result;
}
