# API Reference

The server exposes a small JSON HTTP API under `/api`. All request bodies are JSON. All responses are JSON unless stated otherwise.

Base URL in these examples: `http://localhost:3100`.

---

## `GET /api/status`

Server health and identity.

```json
{
  "name": "BOT-K",
  "version": "1.0.0",
  "tagline": "Bring your own model.",
  "providers": 3,
  "uptime": 128.4,
  "license": "MIT"
}
```

---

## `GET /api/config`

Current configuration with secrets removed.

```json
{
  "app": { "name": "BOT-K", "version": "1.0.0", "tagline": "Bring your own model." },
  "defaultProvider": "my-api",
  "providers": {
    "my-api": {
      "id": "my-api",
      "name": "My API",
      "type": "api",
      "model": "gpt-4o-mini",
      "preset": null,
      "baseUrl": "https://api.openai.com/v1",
      "apiKey": "",
      "hasKey": true,
      "temperature": 0.7,
      "maxTokens": 2048
    }
  }
}
```

---

## `PUT /api/config` (or `POST /api/config`)

Replaces the configuration and writes `config.json`. Send the full object. A blank `apiKey` preserves the stored key.

Request: see the top-level structure in [Configuration](CONFIGURATION.md).

Response:

```json
{ "ok": true, "config": { "...": "..." } }
```

---

## `GET /api/providers`

Lists registered providers and allows discovery of supported types and presets.

```json
{
  "providers": [
    { "id": "my-api", "name": "My API", "type": "api", "model": "gpt-4o-mini" },
    { "id": "ollama", "name": "Ollama Local", "type": "local", "model": "llama3.2" }
  ],
  "default": "my-api",
  "presets": {
    "ollama": { "label": "Ollama", "protocol": "ollama", "chatPath": "/api/chat", "defaultBaseUrl": "http://localhost:11434" }
  },
  "types": ["api", "local"]
}
```

---

## `POST /api/providers/test`

Sends a short ping to a provider.

Test a configured provider by id:

```json
{ "id": "my-api" }
```

Test an unsaved provider by value (used by the Settings panel):

```json
{
  "provider": {
    "type": "api",
    "name": "Draft",
    "baseUrl": "https://api.openai.com/v1",
    "apiKey": "sk-...",
    "model": "gpt-4o-mini"
  }
}
```

Success:

```json
{ "ok": true, "reply": "OK", "model": "gpt-4o-mini", "provider": "Draft" }
```

Failure: HTTP `502` with `{ "ok": false, "error": "..." }`.

---

## `POST /api/chat`

Send a conversation and get a single JSON reply.

Request:

```json
{
  "provider": "my-api",
  "stream": false,
  "messages": [
    { "role": "system", "content": "You are concise." },
    { "role": "user", "content": "Hello" }
  ],
  "options": { "temperature": 0.5, "maxTokens": 512 }
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `provider` | string | Provider id. Falls back to `defaultProvider`. |
| `messages` | array | Non-empty array of `{ role, content }`. Valid roles: `system`, `assistant`, `user`. |
| `stream` | boolean | If `true`, respond with an SSE stream instead of JSON. |
| `options` | object | Optional per-request overrides for `model`, `temperature`, `maxTokens`. |

Response:

```json
{
  "content": "Hi! How can I help?",
  "model": "gpt-4o-mini",
  "usage": { "prompt_tokens": 18, "completion_tokens": 7, "total_tokens": 25 },
  "provider": "My API",
  "protocol": "openai"
}
```

Errors: `400` for a malformed request, `502` for a provider/network failure. Error bodies are `{ "error": "message" }`.

### Streaming mode

Set `"stream": true`. The response is `text/event-stream`. Each event is a line prefixed with `data: ` followed by JSON, terminated by a blank line.

```
data: {"delta":"Hi"}

data: {"delta":"!"}

data: {"done":true,"content":"Hi!"}
```

If the provider fails mid-stream, the server emits `{"error":"..."}` and closes the connection.

Example with `curl`:

```bash
curl -N -X POST http://localhost:3100/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"provider":"ollama","stream":true,"messages":[{"role":"user","content":"Hi"}]}'
```

---

## Error format

Every error response uses the same shape:

```json
{ "error": "Unknown provider: ghost" }
```

Common messages:

| Message | Meaning |
| --- | --- |
| `messages must be a non-empty array.` | Missing or empty `messages`. |
| `Unknown provider: <id>` | No provider registered under that id. |
| `Provider error 401: ...` | Upstream rejected the key. |
| `fetch failed` | Network or local runtime unreachable. |
| `Invalid JSON body` | Request body was not valid JSON. |
| `Payload too large` | Body exceeded 4 MB. |
