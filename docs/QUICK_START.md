# Quick Start

## Requirements

- Node.js 18 or newer (Node 22 recommended) available in your terminal
- A model endpoint: either an OpenAI-compatible API key, or a local runtime such as Ollama or LM Studio

No npm packages are needed. BOT-K uses only Node.js built-in modules.

## 1. Check that Node.js is available

Open **Terminal** and run:

```bash
node --version
```

If you see a version such as `v22.23.4`, Node.js is ready — go to step 2.

If you see `zsh: command not found: node`, Node.js is not installed or is not on your shell PATH. The server cannot start until this is fixed. Choose one option:

**Option A — install Node.js with Homebrew (recommended on macOS):**

```bash
brew install node
node --version
```

**Option B — install from the official site:**

Download the macOS `.pkg` installer from <https://nodejs.org>, run it, then **close and reopen Terminal** and run `node --version` again.

**Option C — Node.js already exists but is not on PATH:**

If you already have a `node` binary somewhere (for example one bundled with an editor or tool), add its `bin` directory to your shell PATH. For example:

```bash
echo 'export PATH="/path/to/node/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
node --version
```

Close and reopen Terminal after changing `~/.zshrc`.

## 2. Launch the server

From a Terminal window, change into the project folder and start the server:

```bash
cd /Users/cubexxbro/Desktop/pj/bot/BOT-K
node server.js
```

Use the actual path to your `BOT-K` folder if it differs. Equivalent command: `npm start`.

Expected output:

```
BOT-K v1.0.0 running at http://localhost:3100
Providers loaded: 3
```

Open <http://localhost:3100> in your browser.

To stop the server, press **Ctrl + C** in the Terminal window. To have it restart automatically on file changes during development, run `npm run dev` instead of `node server.js`.

## 3. Connect a provider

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

## 4. Start chatting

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
| `zsh: command not found: node` | Node.js is not installed or not on PATH | Follow step 1 above: install with `brew install node`, or add your node `bin` directory to `~/.zshrc` |
| `Unknown provider` | The selected id no longer exists | Refresh the browser and reselect a provider |
| `Provider error 401` | Wrong or missing API key | Re-enter the key in Settings and test again |
| `fetch failed` on a local model | Runtime not running or wrong port | Start the runtime and confirm the Base URL |
| Empty reply | Model name does not exist | Check the model id with your provider's model list |
