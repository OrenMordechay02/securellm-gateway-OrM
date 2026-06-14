# SecureLLM Gateway

A production-grade security proxy between internal application code and external LLM providers. Every request is authenticated, rate-limited, scanned for prompt injection, stripped of PII before reaching the model, and validated after the model responds.

## Quick start

```bash
cp .env.example .env
# Fill in ANTHROPIC_API_KEY, ADMIN_API_KEYS, CLIENT_API_KEYS (see below)
docker-compose up --build
curl http://localhost:3000/healthz
```

## Generating API keys

Keys are stored as SHA-256 hashes in env vars. Generate a key and its hash:

```bash
KEY=$(openssl rand -hex 32)
HASH=$(echo -n "$KEY" | sha256sum | cut -d' ' -f1)
echo "Key (keep secret): $KEY"
echo "Hash (put in .env): $HASH"
```

Set `ADMIN_API_KEYS` and `CLIENT_API_KEYS` as comma-separated hashes.

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/chat` | client or admin | Proxy a chat request through the security pipeline |
| GET | `/v1/audit` | admin only | Query audit log entries |
| GET | `/healthz` | none | Service + dependency health |

### POST /v1/chat

```json
{
  "model": "claude-3-5-sonnet-20241022",
  "messages": [
    { "role": "user", "content": "Summarise this text for me" }
  ]
}
```

Supported models: `claude-3-5-sonnet-20241022`, `claude-3-haiku-20240307`, `gpt-4o` (requires `OPENAI_API_KEY`).

### GET /v1/audit

```
GET /v1/audit?since=2024-01-01T00:00:00Z&limit=50
x-api-key: <admin-key>
```

## Security pipeline

```
client ──x-api-key──▶ [auth] ──▶ [rateLimit] ──▶ [injectionDetection] ──▶ [piiRedaction]
                                                                                  │
                                                                        redacted messages
                                                                                  ▼
                                                                           [LLM provider]
                                                                                  │
                                                                                  ▼
                                                                  [outputValidation] ──▶ [audit] ──▶ client
```

### Controls

**Authentication** — API keys stored as SHA-256 hashes in MongoDB; compared with `crypto.timingSafeEqual` to prevent timing attacks. Two roles: `client` (chat only) and `admin` (chat + audit).

**Rate limiting** — Redis sliding-window (sorted set) per API key. Default 30 req/min, configurable via `RATE_LIMIT_PER_MINUTE`. Fails open if Redis is unavailable to avoid blocking all traffic.

**Injection detection** — Pure function over five attack families (direct override, delimiter spoofing, persona hijack, extraction, smuggling). Case-insensitive matching with whitespace normalisation and base64/URL decode before pattern matching. Returns `400` with the fired rule IDs; always writes an audit entry.

**PII redaction** — Detects emails (including plus-addressing and `.co.il`), Israeli mobile and landline phones, international `+972`/`+1` numbers, and Israeli national IDs (9-digit sequences). Replaces each span with a reversible token (`«PII:email:7f3a»`). The original values are stored only in the audit record — never sent to the LLM.

**Israeli ID note** — Redaction uses a *recall-first* policy: any 9-digit sequence is redacted regardless of checksum validity. The Luhn-style checksum (`israeliIdChecksum`) is available for confidence scoring but is never a gate for redaction. This is intentional: `987654321` fails the checksum but must still be redacted (it appears in the test corpus).

**Output validation** — Runs on the LLM response *after* the provider call, inside the route handler. Blocks responses that contain secret patterns (`sk-…`, `AKIA…`, JWTs) or echo an injection payload that was flagged in the request.

**Audit logging** — Every request path (block, redact, pass, error) writes a structured audit entry to MongoDB with correlation ID, outcome, fired rules, PII types found, and SHA-256 hashes of the request/response. The redaction map (token → original) is stored encrypted-at-rest in the audit record and is only accessible via the `/v1/audit` admin endpoint.

## What this does NOT protect against

- **Semantic injection** — novel phrasing that bypasses the current rule set without matching any known pattern.
- **Multi-turn attacks** — injections spread across multiple conversation turns where individual messages look benign.
- **Model-level jailbreaks** — techniques that exploit the model's own fine-tuning or RLHF, invisible to a proxy.
- **PII in non-covered formats** — dates of birth, passport numbers, credit card numbers, custom entity types.
- **Adversarial Unicode / homoglyphs** — characters that visually resemble ASCII but evade regex matching (e.g., Cyrillic `а` instead of Latin `a`).
- **Side-channel leakage** — timing or length of responses.

## Running tests

```bash
npm test
```

Tests cover: injection corpus (11 cases + 9 variation tests), PII detection (11 cases), output validation (5 cases), auth middleware (6 cases). Total: 42 tests.

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | yes | MongoDB connection string |
| `REDIS_URL` | yes | Redis connection string |
| `ADMIN_API_KEYS` | yes | Comma-separated SHA-256 hashes of admin keys |
| `CLIENT_API_KEYS` | yes | Comma-separated SHA-256 hashes of client keys |
| `ANTHROPIC_API_KEY` | no | Enables Anthropic models; service starts without it (503 on chat) |
| `OPENAI_API_KEY` | no | Enables GPT-4o; service starts without it (503 on chat) |
| `RATE_LIMIT_PER_MINUTE` | no | Default: 30 |
| `PORT` | no | Default: 3000 |
