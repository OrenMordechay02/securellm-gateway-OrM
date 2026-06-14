export interface SecretHit {
  type: string;
  start: number;
  end: number;
  value: string;
}

const SECRET_PATTERNS: { type: string; re: RegExp }[] = [
  { type: 'openai-key', re: /\bsk-[A-Za-z0-9]{20,}\b/g },
  { type: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9\-_]{20,}\b/g },
  { type: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  {
    type: 'jwt',
    re: /\bey[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\b/g,
  },
];

export function detectSecrets(input: string): SecretHit[] {
  const hits: SecretHit[] = [];

  for (const { type, re } of SECRET_PATTERNS) {
    re.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(input)) !== null) {
      hits.push({ type, start: match.index, end: match.index + match[0].length, value: match[0] });
    }
  }

  return hits;
}
