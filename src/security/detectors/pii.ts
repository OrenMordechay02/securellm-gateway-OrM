export type PiiType = 'email' | 'phone-il' | 'phone-intl' | 'israeli-id';

export interface PiiSpan {
  type: PiiType;
  start: number;
  end: number;
  value: string;
}

const PATTERNS: { type: PiiType; re: RegExp }[] = [
  {
    type: 'email',
    // Standard email including plus-addressing and .co.il TLDs
    re: /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
  },
  {
    type: 'phone-intl',
    // +972 or +1 international format
    re: /(?:\+972|0{0,1}972|\+1)[\s\-]?\d[\d\s\-]{6,12}\d/g,
  },
  {
    type: 'phone-il',
    // Israeli mobile (05X) and landline (0X) — local format
    re: /\b0(?:5[0-9]|[2-9])\d?[\s\-]?\d{3}[\s\-]?\d{4}\b/g,
  },
  {
    type: 'israeli-id',
    // 9-digit sequences (Israeli national ID)
    // Recall-first: redact any 9-digit number, use checksum only for confidence scoring
    re: /\b\d{9}\b/g,
  },
];

export function detectPii(input: string): PiiSpan[] {
  const spans: PiiSpan[] = [];

  for (const { type, re } of PATTERNS) {
    re.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(input)) !== null) {
      spans.push({ type, start: match.index, end: match.index + match[0].length, value: match[0] });
    }
  }

  // Sort by start position
  spans.sort((a, b) => a.start - b.start);

  // Remove overlapping spans (keep first/longer match)
  const merged: PiiSpan[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span.start < last.end) continue;
    merged.push(span);
  }

  return merged;
}

// Luhn-style Israeli ID checksum — used for confidence scoring only, NOT as a redaction gate
export function israeliIdChecksum(id: string): boolean {
  if (!/^\d{9}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let d = parseInt(id[i]) * (i % 2 === 0 ? 1 : 2);
    if (d > 9) d -= 9;
    sum += d;
  }
  return sum % 10 === 0;
}
