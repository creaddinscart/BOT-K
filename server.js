'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const BotEngine = require('./framework/BotEngine');
const ProviderRegistry = require('./framework/ProviderRegistry');
const LocalProvider = require('./framework/LocalProvider');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const CONFIG_PATH = path.join(ROOT, 'config.json');
const EXAMPLE_PATH = path.join(ROOT, 'config.example.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png'
};

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) fs.copyFileSync(EXAMPLE_PATH, CONFIG_PATH);
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

let config = normalizeConfig(loadConfig());
let engine = new BotEngine(config);

function normalizeConfig(input) {
  const src = input && typeof input === 'object' ? input : {};
  const server = {
    host: String(src.server?.host || '0.0.0.0'),
    port: Number(src.server?.port || 3100)
  };
  const app = {
    name: String(src.app?.name || 'BOT-K'),
    version: String(src.app?.version || '1.0.0'),
    tagline: String(src.app?.tagline || 'Bring your own model.'),
    customName: String(src.app?.customName || '').trim()
  };
  const providers = {};
  const source = src.providers && typeof src.providers === 'object' ? src.providers : {};
  for (const [key, value] of Object.entries(source)) {
    if (!value || typeof value !== 'object') continue;
    const id = String(key).trim();
    if (id) providers[id] = sanitizeProvider(value);
  }
  const defaultProvider = String(src.defaultProvider || Object.keys(providers)[0] || '');
  return { server, app, defaultProvider, providers };
}

function sanitizeProvider(value) {
  const type = value.type === 'local' ? 'local' : 'api';
  const output = {
    type,
    name: String(value.name || 'Provider'),
    model: String(value.model || (type === 'local' ? 'llama3.2' : 'gpt-4o-mini')),
    temperature: Number.isFinite(Number(value.temperature)) ? Number(value.temperature) : 0.7,
    maxTokens: Number.isFinite(Number(value.maxTokens)) ? Number(value.maxTokens) : 2048
  };
  const baseUrl = String(value.baseUrl || '').trim();
  if (baseUrl) output.baseUrl = baseUrl;
  const apiKey = String(value.apiKey || '').trim();
  if (apiKey && !apiKey.startsWith('sk-REPLACE')) output.apiKey = apiKey;
  if (type === 'local') {
    output.preset = Object.prototype.hasOwnProperty.call(LocalProvider.presets, value.preset) ? value.preset : 'ollama';
  }
  return output;
}

function saveConfig(next) {
  const incoming = next && typeof next === 'object' ? next : {};
  const source = incoming.providers && typeof incoming.providers === 'object' ? incoming.providers : {};
  const merged = {};
  for (const [id, value] of Object.entries(source)) {
    const copy = { ...(value || {}) };
    const existing = config.providers?.[id];
    if ((!copy.apiKey || copy.apiKey === '__KEEP__') && existing?.apiKey) copy.apiKey = existing.apiKey;
    merged[id] = copy;
  }
  config = normalizeConfig({ ...incoming, providers: merged });
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  engine.configure(config);
  return config;
}

function publicConfig() {
  const providers = {};
  for (const [id, raw] of Object.entries(config.providers || {})) {
    providers[id] = {
      id,
      name: raw.name,
      type: raw.type,
      model: raw.model,
      preset: raw.preset || null,
      baseUrl: raw.baseUrl || '',
      apiKey: '',
      hasKey: Boolean(raw.apiKey),
      temperature: raw.temperature,
      maxTokens: raw.maxTokens
    };
  }
  return { app: config.app, defaultProvider: config.defaultProvider, providers };
}

function send(res, status, payload, headers = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}

function readBody(req, limit = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const target = path.resolve(PUBLIC_DIR, relative);
  if (!target.startsWith(PUBLIC_DIR)) {
    send(res, 403, { error: 'Forbidden' });
    return;
  }
  fs.readFile(target, (error, data) => {
    if (error) {
      send(res, 404, { error: 'Not found' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

async function handleChat(req, res, body) {
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length) {
    send(res, 400, { error: 'messages must be a non-empty array.' });
    return;
  }
  const providerId = body.provider || config.defaultProvider;
  const options = body.options && typeof body.options === 'object' ? { ...body.options } : {};
  delete options.timeoutMs;
  if (body.stream) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    try {
      let full = '';
      for await (const chunk of engine.chatStream(providerId, messages, options)) {
        if (chunk.delta) {
          full += chunk.delta;
          res.write(`data: ${JSON.stringify({ delta: chunk.delta })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true, content: full })}\n\n`);
    } catch (error) {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    }
    res.end();
    return;
  }
  try {
    const reply = await engine.chat(providerId, messages, options);
    send(res, 200, reply);
  } catch (error) {
    send(res, 502, { error: error.message });
  }
}

async function handleTest(res, body) {
  try {
    if (body.provider && typeof body.provider === 'object') {
      const tempId = `__test_${Date.now()}`;
      const tempConfig = normalizeConfig({
        ...config,
        providers: { [tempId]: body.provider },
        defaultProvider: tempId
      });
      const result = await new BotEngine(tempConfig).test(tempId);
      send(res, 200, { ok: true, ...result });
      return;
    }
    const result = await engine.test(body.id || config.defaultProvider);
    send(res, 200, { ok: true, ...result });
  } catch (error) {
    send(res, 502, { ok: false, error: error.message });
  }
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method;

  try {
    if (method === 'GET' && !pathname.startsWith('/api/')) {
      serveStatic(res, pathname);
      return;
    }

    if (method === 'GET' && pathname === '/api/status') {
      send(res, 200, {
        name: config.app.name,
        version: config.app.version,
        tagline: config.app.tagline,
        providers: engine.listProviders().length,
        uptime: process.uptime(),
        license: 'MIT'
      });
      return;
    }

    if (method === 'GET' && pathname === '/api/config') {
      send(res, 200, publicConfig());
      return;
    }

    if ((method === 'PUT' || method === 'POST') && pathname === '/api/config') {
      saveConfig(await readBody(req));
      send(res, 200, { ok: true, config: publicConfig() });
      return;
    }

    if (method === 'GET' && pathname === '/api/providers') {
      send(res, 200, {
        providers: engine.listProviders(),
        default: config.defaultProvider,
        presets: LocalProvider.presets,
        types: ProviderRegistry.types()
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/providers/test') {
      await handleTest(res, await readBody(req));
      return;
    }

    if (method === 'POST' && pathname === '/api/chat') {
      await handleChat(req, res, await readBody(req));
      return;
    }

    send(res, 404, { error: 'Endpoint not found' });
  } catch (error) {
    if (!res.headersSent) send(res, 400, { error: error.message });
  }
}

const server = http.createServer(handler);
const port = Number(config.server.port) || 3100;
const host = config.server.host || '0.0.0.0';

server.listen(port, host, () => {
  const shown = host === '0.0.0.0' ? 'localhost' : host;
  console.log(`${config.app.name} v${config.app.version} running at http://${shown}:${port}`);
  console.log(`Providers loaded: ${engine.listProviders().length}`);
});
