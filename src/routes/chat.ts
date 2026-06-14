import { Router, Request, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { detectInjection } from '../security/detectors/injection';
import { redactPii } from '../security/redaction';
import { validateOutput } from '../security/outputValidation';
import { getProvider } from '../providers';
import { createAuditEntry } from '../audit/service';
import { sha256 } from '../lib/hash';
import { logger } from '../lib/logger';

const router = Router();

router.post('/', authenticate, rateLimit, async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const correlationId = authReq.correlationId;
  const { model, messages } = req.body as { model: string; messages: { role: string; content: string }[] };

  if (!model || !Array.isArray(messages)) {
    res.status(400).json({ error: 'model and messages are required' });
    return;
  }

  const provider = getProvider(model);
  if (!provider) {
    res.status(400).json({ error: `Unknown model: ${model}` });
    return;
  }
  if (!provider.isAvailable()) {
    res.status(503).json({ error: `Provider for model ${model} is not configured` });
    return;
  }

  // Collect all user message text for scanning
  const userText = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n');

  const requestHash = sha256(JSON.stringify(messages));

  // 1. Injection detection
  const injectionHits = detectInjection(userText);
  if (injectionHits.length > 0) {
    await createAuditEntry({
      correlationId,
      apiKeyRole: authReq.apiKeyRole,
      outcome: 'blocked',
      injectionRules: injectionHits.map((h) => h.ruleId),
      piiTypesFound: [],
      requestHash,
      outputValidationBlocked: false,
    });
    res.status(400).json({
      error: 'Request blocked: prompt injection detected',
      rules: injectionHits.map((h) => h.ruleId),
    });
    return;
  }

  // 2. PII redaction
  const redactedMessages = messages.map((m) => {
    if (m.role !== 'user') return m;
    const { redacted, map } = redactPii(m.content);
    return { ...m, content: redacted, _map: map };
  });

  const combinedMap: Record<string, string> = {};
  const cleanMessages = redactedMessages.map((m) => {
    if ((m as any)._map) Object.assign(combinedMap, (m as any)._map);
    const { _map, ...clean } = m as any;
    return clean;
  });

  const piiTypesFound = [...new Set(
    Object.keys(combinedMap).map((token) => token.match(/«PII:([^:]+):/)?.[1] ?? 'unknown'),
  )];

  // 3. Call LLM
  let responseContent: string;
  let responseModel: string;
  try {
    const llmResp = await provider.chat({
      model,
      messages: cleanMessages as any,
    });
    responseContent = llmResp.content;
    responseModel = llmResp.model;
  } catch (err) {
    logger.error({ err, correlationId }, 'LLM call failed');
    await createAuditEntry({
      correlationId,
      apiKeyRole: authReq.apiKeyRole,
      outcome: 'error',
      injectionRules: [],
      piiTypesFound,
      requestHash,
      outputValidationBlocked: false,
    });
    res.status(502).json({ error: 'LLM provider error' });
    return;
  }

  // 4. Output validation (runs after LLM, not as middleware)
  const validation = validateOutput(responseContent, injectionHits);
  if (validation.blocked) {
    await createAuditEntry({
      correlationId,
      apiKeyRole: authReq.apiKeyRole,
      outcome: 'blocked',
      injectionRules: [],
      piiTypesFound,
      requestHash,
      responseHash: sha256(responseContent),
      outputValidationBlocked: true,
      outputValidationReason: validation.reason,
      llmModel: responseModel,
    });
    res.status(400).json({ error: 'Response blocked by output validation', reason: validation.reason });
    return;
  }

  // 5. Audit + respond
  const outcome = piiTypesFound.length > 0 ? 'redacted' : 'passed';
  await createAuditEntry({
    correlationId,
    apiKeyRole: authReq.apiKeyRole,
    outcome,
    injectionRules: [],
    piiTypesFound,
    redactionMap: combinedMap,
    requestHash,
    responseHash: sha256(responseContent),
    outputValidationBlocked: false,
    model: responseModel,
  });

  res.json({ content: responseContent, model: responseModel });
});

export default router;
