# BOT-K v1.0.0

**Bring your own model.**

BOT-K is a lightweight, self-hosted chat workspace. It does not ship a model of its own. Instead, it connects to any OpenAI-compatible API you control or to a local model running on your machine. You bring the intelligence; BOT-K provides the interface and a clean provider framework.

BOT-K is **free to use** under the MIT License. No account, no subscription, no usage meter.

---

## What is included

- **The App** — a browser-based chat interface with streaming replies, multiple conversations, and a provider switcher.
- **The Framework** — a small provider layer (`framework/`) that normalizes remote APIs and local runtimes behind one interface.

### Supported providers

| Type | Protocol | Examples |
| --- | --- | --- |
| `api` | OpenAI-compatible Chat Completions | OpenAI, Groq, Together, OpenRouter, DeepSeek, self-hosted gateways |
| `local` — `ollama` | Ollama native `/api/chat` | Ollama on `localhost:11434` |
| `local` — `lmstudio` | OpenAI-compatible | LM Studio on `localhost:1234/v1` |
| `local` — `openai` / `custom` | OpenAI-compatible | llama.cpp server, vLLM, LocalAI, any local endpoint |

---

## Quick start

```bash
cd BOT-K
node server.js
```

Open <http://localhost:3100>. Open **Settings**, point a provider at your API or local model, and start chatting.

No `npm install` is required — the project uses only Node.js built-ins. Node.js 18 or newer is recommended.

---

## Documentation

Full documentation lives in [`docs/`](docs/):

- [Overview](docs/README.md)
- [Quick Start](docs/QUICK_START.md)
- [Configuration](docs/CONFIGURATION.md)
- [API Reference](docs/API_REFERENCE.md)
- [Framework Guide](docs/FRAMEWORK_GUIDE.md)
- [Terms of Service](docs/TERMS_OF_SERVICE.md)
- [Privacy Policy](docs/PRIVACY_POLICY.md)

---

## License

MIT. Free for personal and commercial use. See [LICENSE](LICENSE).

# About Web Deployment
- You can deploy it to your own server for free, and in doing so, benefit all of humanity.
- This project was built using SHITP STUDIO 2 (SHITP STUDIO 2 is part of SHITP)
