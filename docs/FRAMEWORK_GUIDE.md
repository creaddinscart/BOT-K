# Framework Guide

The framework lives in `framework/`. It is plain CommonJS with no dependencies. Its purpose is to give every model backend the same two methods — `chat()` and `chatStream()` — so the server never needs to know which provider it is talking to.

## Files

| File | Role |
| --- | --- |
| `Provider.js` | Abstract base class defining the contract. |
| `ApiProvider.js` | OpenAI-compatible remote provider. |
| `LocalProvider.js` | Local runtime provider with Ollama and OpenAI-compatible presets. |
| `ProviderRegistry.js` | Builds provider instances from config ids. |
| `BotEngine.js` | Resolves providers and exposes chat/test operations. |
| `index.js` | Public exports and version. |

## The provider contract

```js
class Provider {
  constructor(config)
  get available()                       // boolean
  async chat(messages, options)         // -> { content, model, usage, provider, protocol }
  async *chatStream(messages, options)  // -> yields { delta, content, done }
  async test()                          // -> { ok, reply }
  toJSON()                              // -> { id, name, type, model }
}
```

`messages` is always an array of `{ role, content }`. Providers normalize roles to `system`, `assistant`, or `user` and coerce content to a string.

`options` may contain `model`, `temperature`, `maxTokens`, and `timeoutMs`.

## Using the framework directly

```js
const { BotEngine } = require('./framework');

const engine = new BotEngine({
  defaultProvider: 'local',
  providers: {
    local: {
      type: 'local',
      name: 'Ollama',
      preset: 'ollama',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2'
    }
  }
});

const reply = await engine.chat('local', [{ role: 'user', content: 'Hello' }]);
console.log(reply.content);

for await (const chunk of engine.chatStream('local', [{ role: 'user', content: 'Hi' }])) {
  if (chunk.delta) process.stdout.write(chunk.delta);
}
```

## How streaming is normalized

- **OpenAI-compatible** backends return SSE lines: `data: {...}`. The provider reads choices[0].delta.content.
- **Ollama** returns newline-delimited JSON: `{"message":{"content":"..."}}`. The provider reads message.content and stops on `done: true`.

Both are emitted as `{ delta, content, done }`, so the server's SSE relay is identical for every provider.

## Adding a provider

1. Create a class in `framework/` extending `Provider`.
2. Implement `chat()` and `chatStream()` with your backend's wire format.
3. Register the class in the `TYPES` map in `ProviderRegistry.js`:

```js
const TYPES = {
  api: ApiProvider,
  local: LocalProvider,
  mytype: MyProvider
};
```

4. Set `"type": "mytype"` on a provider in `config.json`.

The Settings panel will treat it as an API-type provider unless you add a branch for it in the browser editor. The server config normalizer in `server.js` also accepts `type: "local"` explicitly; any other value falls back to `api`.

## Timeouts and failure

Every provider wraps requests in an `AbortController`. Defaults are 120 seconds for remote APIs and 180 seconds for local models. Errors from upstream are surfaced with the HTTP status and a clipped response body, which makes debugging a wrong URL or model name straightforward.

## Design notes

- No external HTTP client is used; `fetch` is built into Node 18+.
- The registry holds one instance per config id, so changing config requires `engine.configure(nextConfig)`.
- Secrets are never part of `toJSON()` output, which keeps logs and API responses clean.
