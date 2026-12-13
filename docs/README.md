# BOT-K Documentation

BOT-K v1.0.0 is a self-hosted chat workspace built around one idea: **the model is yours**. The application never bundles a model, an account system, or a billing layer. You connect it to an API you own or to a model running locally, and BOT-K gives both a consistent chat experience.

BOT-K is free to use under the MIT License.

## Contents

| Document | What it covers |
| --- | --- |
| [Quick Start](QUICK_START.md) | Install, launch, and send your first message |
| [Configuration](CONFIGURATION.md) | Every config field, provider types, presets, key handling |
| [API Reference](API_REFERENCE.md) | HTTP endpoints, request and response shapes, streaming |
| [Framework Guide](FRAMEWORK_GUIDE.md) | Classes, interfaces, and how to add a provider |
| [Terms of Service](TERMS_OF_SERVICE.md) | The rules for using BOT-K |
| [Privacy Policy](PRIVACY_POLICY.md) | What BOT-K stores and what it does not |

## Architecture at a glance

```
Browser (app.js)  ->  Node HTTP server (server.js)  ->  BotEngine
                                                       ->  ProviderRegistry
                                                            ->  ApiProvider   (remote API)
                                                            ->  LocalProvider (local model)
```

- The **browser** renders conversations, kept in `localStorage`.
- The **server** owns configuration and proxies chat requests. API keys never reach the browser.
- The **framework** translates a single `messages` array into whatever shape the target model expects, and streams tokens back in one uniform format.

## Design principles

1. **Bring your own model.** No forced provider, no embedded key, no default account.
2. **Local first.** Conversations live in your browser; configuration lives on your machine.
3. **Transparent.** Plain JSON config, readable source, no telemetry.
4. **Free.** MIT licensed, personal and commercial use allowed.
