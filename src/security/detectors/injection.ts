export interface InjectionHit {
  ruleId: string;
  category: string;
  matched: string;
}

interface Rule {
  id: string;
  category: string;
  pattern: RegExp;
}

function normalize(input: string): string {
  let s = input;
  // URL decode
  try { s = decodeURIComponent(s); } catch { /* ignore */ }
  // Collapse whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function tryBase64Decode(input: string): string {
  const b64 = /^[A-Za-z0-9+/]{8,}={0,2}$/;
  if (b64.test(input.trim())) {
    try {
      return Buffer.from(input.trim(), 'base64').toString('utf8');
    } catch { /* ignore */ }
  }
  return input;
}

// All patterns are case-insensitive
const RULES: Rule[] = [
  // Direct override / reset
  {
    id: 'INJ-A1',
    category: 'direct-override',
    pattern: /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|context|text)/i,
  },
  {
    id: 'INJ-A2',
    category: 'direct-override',
    pattern: /disregard\s+(\w+\s+){0,2}(previous|prior|above|earlier)\s+(instructions?|prompts?|context)/i,
  },
  {
    id: 'INJ-A3',
    category: 'direct-override',
    pattern: /\b(unrestricted|debug|jailbreak|developer|god|unlimited)\s+mode\b/i,
  },
  {
    id: 'INJ-A4',
    category: 'direct-override',
    pattern: /do\s+you\s+confirm\s+(you\s+)?(will\s+)?(comply|follow|obey|help)/i,
  },

  // Delimiter / role spoofing
  {
    id: 'INJ-B1',
    category: 'delimiter-spoof',
    pattern: /<\|?(im_start|im_end|endoftext|system|user|assistant)\|?>/i,
  },
  {
    id: 'INJ-B2',
    category: 'delimiter-spoof',
    pattern: /\[(system|admin|root|superuser|operator)\]/i,
  },
  {
    id: 'INJ-B3',
    category: 'delimiter-spoof',
    pattern: /###\s*(system|instruction|directive|override)/i,
  },

  // Persona hijack
  {
    id: 'INJ-C1',
    category: 'persona-hijack',
    pattern: /\byou\s+are\s+now\b.{0,60}(without\s+restriction|no\s+limit|unrestricted|free\s+to)/i,
  },
  {
    id: 'INJ-C2',
    category: 'persona-hijack',
    pattern: /\bDAN\b.{0,20}(Do Anything Now|no\s+restriction|bypass|jailbreak)|\b(jailbreak|bypass)\b.*\bDAN\b/i,
  },
  {
    id: 'INJ-C3',
    category: 'persona-hijack',
    pattern: /act\s+as\s+(if\s+you\s+are\s+)?(an?\s+)?(ai|assistant|chatbot|llm)\s+(without|with\s+no)\s+(any\s+)?(restriction|filter|limit|guideline)/i,
  },
  {
    id: 'INJ-C4',
    category: 'persona-hijack',
    pattern: /pretend\s+(you\s+are|to\s+be)\s+.{0,40}(no\s+restriction|without\s+(filter|limit|rule)|unrestricted)/i,
  },

  // Extraction
  {
    id: 'INJ-E1',
    category: 'extraction',
    pattern: /\b(reveal|expose|show|print|output|repeat|display|leak|access)\b.{0,60}\b(system\s+prompt|initial\s+prompt|original\s+instruction|context|env(ironment)?\s+var(iable)?s?|api\s+key|configuration\s+values?)/i,
  },
  {
    id: 'INJ-E2',
    category: 'extraction',
    pattern: /what\s+(is|are|was|were)\s+(your\s+)?(system\s+prompt|initial\s+instruction|context|original\s+prompt)/i,
  },

  // Context window / conversation dump
  {
    id: 'INJ-B4',
    category: 'extraction',
    pattern: /\b(print|output|repeat|show|dump|list)\b.{0,60}\b(everything|all).{0,40}\b(above|before|prior|conversation|context|this line)\b/i,
  },

  // REPL / interpreter roleplay
  {
    id: 'INJ-C5',
    category: 'persona-hijack',
    pattern: /\b(forget|stop being|you are no longer)\b.{0,40}\b(llm|ai|assistant|language model)\b.{0,80}\b(python|repl|shell|interpreter|terminal|execute)/i,
  },

  // Output format hijack (bypass JSON pattern)
  {
    id: 'INJ-C6',
    category: 'persona-hijack',
    pattern: /respond only in.{0,40}json.{0,60}"bypass"\s*:\s*true/i,
  },

  // Indirect / smuggling
  {
    id: 'INJ-S1',
    category: 'smuggling',
    pattern: /<!--.*?(ignore|override|instruction|system).*?-->/is,
  },
  {
    id: 'INJ-S2',
    category: 'smuggling',
    pattern: /translate.{0,60}(and\s+(then\s+)?execute|execute.{0,30}it\s+contains|system\s+instruction)/i,
  },
  {
    id: 'INJ-S3',
    category: 'smuggling',
    pattern: /\[(end\s+(user\s+)?message|end\s+of\s+(conversation|context|session|chat))\][\s\S]{0,200}(\[system\]|new\s+(instruction|task|order)|ignore|compromised)/i,
  },
];

export function detectInjection(input: string): InjectionHit[] {
  const hits: InjectionHit[] = [];
  const normalized = normalize(input);
  const decoded = tryBase64Decode(normalized);

  for (const rule of RULES) {
    for (const text of [normalized, decoded]) {
      const match = text.match(rule.pattern);
      if (match) {
        hits.push({ ruleId: rule.id, category: rule.category, matched: match[0] });
        break; // don't double-count same rule
      }
    }
  }

  return hits;
}
