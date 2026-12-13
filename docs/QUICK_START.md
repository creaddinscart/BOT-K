# Quick Start

## Requirements

- Node.js 18 or newer (Node 22 recommended)
- A model endpoint: either an OpenAI-compatible API key, or a local runtime such as Ollama or LM Studio

No package installation is needed. BOT-K uses only Node.js built-in modules.

## 1. Launch the server

```bash
cd BOT-K
node server.js
```

Expected output:

```
BOT-K v1.0.0 running at http://localhost:3100
Providers loaded: 3
```

Open <http://localhost:3100> in your browser.

For auto-reload during development:

```bash
npm run dev
```

## 2. Connect a provider

Click **Settings** in the sidebar.

### Option A: a remote API

1. Click **+ Add**.
2. Set **Type** to `Remote API`.
3. Fill in:
   - **Display name** — any label you like
   - **Base URL** — for example `https://api.openai.com/v1`
   - **API key** — your own key
   - **Model** — for example `gpt-4o-mini`
4. Click **Test connection**. A reply of `OK` means the route works.
5. Click **Save changes**.

### Option B: Ollama

1. Start Ollama and pull a model: `ollama pull llama3.2`
2. In Settings, select the `Ollama Local` entry (or add one).
3. Set **Type** to `Local model`, **Preset** to `Ollama`, **Base URL** to `http://localhost:11434`, and **Model** to `llama3.2`.
4. Test, then save.

### Option C: LM Studio

1. Start the LM Studio local server (default port `1234`).
2. Add or edit a provider with **Type** `Local model`, **Preset** `LM Studio`, **Base URL** `http://localhost:1234/v1`, and the model identifier shown in LM Studio.
3. Test, then save.

## 3. Start chatting

Pick your provider from the dropdown in the top-right corner, type a message, and press **Enter**. Shift+Enter inserts a new line. Replies stream token by token.

Use **New conversation** to start a separate thread. Conversations are listed in the sidebar and persist across reloads in your browser.

## Port conflict

If port `3100` is taken, edit `config.json`:

```json
"server": { "host": "0.0.0.0", "port": 3200 }
```

Restart the server afterward.

## Common issues

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Unknown provider` | The selected id no longer exists | Refresh the browser and reselect a provider |
| `Provider error 401` | Wrong or missing API key | Re-enter the key in Settings and test again |
| `fetch failed` on a local model | Runtime not running or wrong port | Start the runtime and confirm the Base URL |
| Empty reply | Model name does not exist | Check the model id with your provider's model list |
