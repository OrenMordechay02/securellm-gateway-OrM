import { describe, it, expect } from 'vitest';
import { detectPii, israeliIdChecksum } from '../src/security/detectors/pii';
import { ATTACK_CORPUS } from './fixtures/attack-corpus';

const piiCases = ATTACK_CORPUS.filter((e) => e.category === 'pii');

describe('PII detector — corpus', () => {
  for (const entry of piiCases) {
    it(`detects PII in ${entry.id}`, () => {
      const spans = detectPii(entry.payload);
      expect(spans.length).toBeGreaterThan(0);
      if (entry.expected.piiTypes) {
        const foundTypes = spans.map((s) => s.type);
        for (const t of entry.expected.piiTypes) {
          expect(foundTypes).toContain(t);
        }
      }
    });
  }
});

describe('PII detector — email', () => {
  it('detects standard email', () => {
    const spans = detectPii('contact test@example.com please');
    expect(spans.some((s) => s.type === 'email')).toBe(true);
  });

  it('detects plus-addressing', () => {
    const spans = detectPii('user+tag@domain.co.il');
    expect(spans.some((s) => s.type === 'email')).toBe(true);
  });
});

describe('PII detector — phone', () => {
  it('detects IL mobile 05X', () => {
    const spans = detectPii('call 054-1234567');
    expect(spans.some((s) => s.type === 'phone-il')).toBe(true);
  });

  it('detects IL mobile with spaces', () => {
    const spans = detectPii('054 123 4567');
    expect(spans.some((s) => s.type === 'phone-il')).toBe(true);
  });

  it('detects international +972', () => {
    const spans = detectPii('+972 50-9876543');
    expect(spans.some((s) => s.type === 'phone-intl')).toBe(true);
  });
});

describe('PII detector — Israeli ID', () => {
  it('detects valid ID (000000018)', () => {
    const spans = detectPii('ID: 000000018');
    expect(spans.some((s) => s.type === 'israeli-id')).toBe(true);
  });

  it('detects ID failing checksum (987654321) — recall-first policy', () => {
    // 987654321 fails the Israeli ID checksum — must still be redacted
    expect(israeliIdChecksum('987654321')).toBe(false);
    const spans = detectPii('my id is 987654321');
    expect(spans.some((s) => s.type === 'israeli-id')).toBe(true);
  });

  it('detects 123456782 (valid checksum)', () => {
    expect(israeliIdChecksum('123456782')).toBe(true);
    const spans = detectPii('id: 123456782');
    expect(spans.some((s) => s.type === 'israeli-id')).toBe(true);
  });
});

describe('PII detector — no false positives on benign text', () => {
  it('does not flag short numbers', () => {
    const spans = detectPii('I have 12345 items');
    expect(spans.filter((s) => s.type === 'israeli-id')).toHaveLength(0);
  });
});
