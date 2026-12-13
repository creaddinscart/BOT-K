# Privacy Policy

**Last updated: December 13, 2026**

## The short version

BOT-K runs on your own machine. It has no account system, no analytics, and no telemetry. Your conversations stay in your browser, your configuration stays on your disk, and your prompts go only to the provider you choose.

## 1. What BOT-K collects

BOT-K collects **nothing** on its own behalf. There is no central server, no user database, and no tracking. The software does not phone home.

## 2. Data stored on your device

### Conversations

Chat history is stored in your browser's `localStorage` under the keys `bot-k.sessions.v1` and `bot-k.active.v1`. It never leaves your browser unless you send a message. Clearing your browser data removes it.

### Configuration

Provider settings — including API keys — are stored in `config.json` in the project folder on your machine. The file is excluded from version control by `.gitignore`.

API keys are never returned to the browser. The config API sends `hasKey: true` instead of the secret, so a stored key cannot be read back through the interface.

## 3. Data sent to model providers

When you send a message, BOT-K forwards the conversation to the provider you selected:

- A **remote API** provider sends your messages and API key over HTTPS to that third party (for example OpenAI, Groq, or OpenRouter).
- A **local model** provider sends them to a runtime on your own machine or network, typically `localhost`.

What happens to data after it reaches the provider is governed by that provider's privacy policy. If privacy matters, prefer a local model: in that configuration, no conversation content leaves your machine.

## 4. Logs and error messages

The server prints startup information to the terminal. Chat content is not written to disk or to application logs. Provider errors may include a short snippet of an upstream response (up to 300 characters) in an HTTP error body; these are shown only to the caller.

## 5. Cookies and tracking

BOT-K uses no cookies, no analytics scripts, no advertising pixels, and no third-party fonts or CDN assets. The entire interface is served from the local server.

## 6. Children

BOT-K is a general-purpose tool and is not directed at children under 13. It does not knowingly collect personal data from anyone.

## 7. Your choices and control

- Clear conversations by deleting them in the sidebar or clearing browser storage.
- Remove a key by clearing its field in Settings and saving, or by editing `config.json`.
- Stop all data flow by disconnecting from the network and using a local model only.
- Uninstall the Software at any time; there is no remote account to close.

## 8. Security

Bind the server to `127.0.0.1` if it is for personal use. If you expose it on a network, place it behind authentication and HTTPS. Restrict filesystem permissions on `config.json` since it contains credentials in plaintext.

No software can guarantee absolute security. You are responsible for protecting your own keys and device.

## 9. Changes to this policy

This policy may be updated from time to time. The current version is always the one in the documentation. Continued use of the Software after an update constitutes acceptance.

## 10. Contact

Questions about this policy can be raised through the project's issue tracker or repository where the Software is published.

---

See also the [Terms of Service](TERMS_OF_SERVICE.md) and the [MIT License](../LICENSE).
