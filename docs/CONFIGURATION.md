# Configuration

All server-side configuration lives in `config.json` at the project root. On first launch, BOT-K copies `config.example.json` to `config.json`. The Settings panel in the browser writes to the same file through the config API, so you can edit it by hand or through the UI.

`config.json` is listed in `.gitignore` so your keys are not committed accidentally.

## Top-level structure

```json
{
  "server": {
    "host": "0.0.0.0",
    "port": 3100
  },
  "app": {
    "name": "BOT-K",
    "version": "1.0.0",
    "tagline": "Bring your own model."
  },
  "defaultProvider": "my-api",
  "providers": {
    "my-api": { "...": "..." }
  }
}
```

### `server`

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `host` | string | `0.0.0.0` | Bind address. Use `127.0.0.1` to restrict access to this machine. |
| `port` | number | `3100` | HTTP port. |

### `app`

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `name` | string | `BOT-K` | Display name. |
| `version` | string | `1.0.0` | Version shown in the status badge. |
| `tagline` | string | `Bring your own model.` | Subtitle under the conversation title. |

### `defaultProvider`

The provider id used when no provider is selected. It must match a key in `providers`. If empty, the first configured provider is used.

## Providers

Each key under `providers` is an id. The id is what the app sends as `provider` in chat requests.

### Remote API provider (`type: "api"`)

Uses the OpenAI Chat Completions wire format: `POST {baseUrl}/chat/completions` with a Bearer token.

```json
"my-api": {
  "type": "api",
  "name": "My API",
  "baseUrl": "https://api.openai.com/v1",
  "apiKey": "sk-...",
  "model": "gpt-4o-mini",
  "temperature": 0.7,
  "maxTokens": 2048
}
```

Works with any service exposing that format, including OpenAI, Groq, Together, OpenRouter, DeepSeek, and self-hosted gateways. Change only `baseUrl`, `apiKey`, and `model`.

### Local model provider (`type: "local"`)

```json
"ollama": {
  "type": "local",
  "name": "Ollama Local",
  "preset": "ollama",
  "baseUrl": "http://localhost:11434",
  "model": "llama3.2",
  "temperature": 0.7,
  "maxTokens": 2048
}
```

#### Presets

| Preset | Protocol | Default Base URL | Chat endpoint |
| --- | --- | --- | --- |
| `ollama` | Ollama native | `http://localhost:11434` | `/api/chat` |
| `lmstudio` | OpenAI-compatible | `http://localhost:1234/v1` | `/chat/completions` |
| `openai` | OpenAI-compatible | `http://localhost:8080/v1` | `/chat/completions` |
| `custom` | OpenAI-compatible | `http://localhost:8000/v1` | `/chat/completions` |

For `ollama`, temperature and max tokens map to `options.temperature` and `options.num_predict`. For the OpenAI-compatible presets, they map to `temperature` and `max_tokens`.

An `apiKey` on a local provider is optional; when present it is sent as a Bearer token.

### Provider fields

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `type` | `api` \| `local` | yes | Selects the provider class. |
| `name` | string | no | Label shown in the UI. Defaults to `Provider`. |
| `baseUrl` | string | no | Endpoint root. Trailing slashes are removed. |
| `apiKey` | string | no | Bearer token for remote APIs. Optional for local models. |
| `model` | string | no | Model identifier. Defaults to `gpt-4o-mini` / `llama3.2`. |
| `preset` | string | local only | One of the presets above. Defaults to `ollama`. |
| `temperature` | number | no | Sampling temperature, 0–2. Default `0.7`. |
| `maxTokens` | number | no | Response token cap. Default `2048`. |

### Key handling

`GET /api/config` returns provider metadata **without** the actual key; it returns `apiKey: ""` and `hasKey: true`. The browser therefore never receives stored secrets. When you save settings with a blank key field, the server keeps the previously stored key. Enter a new value to replace it.

Values beginning with `sk-REPLACE` are treated as placeholders and are not stored.

## Security notes

- Bind to `127.0.0.1` if the app is only for you. `0.0.0.0` exposes it on your network.
- BOT-K does not add authentication. Put it behind a reverse proxy with auth if you expose it publicly.
- Keys are stored in plaintext in `config.json`. Restrict file permissions accordingly.
