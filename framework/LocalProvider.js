'use strict';

const Provider = require('./Provider');

const PRESETS = {
  ollama: {
    label: 'Ollama',
    defaultBaseUrl: 'http://localhost:11434',
    protocol: 'ollama',
    chatPath: '/api/chat'
  },
  lmstudio: {
    label: 'LM Studio',
    defaultBaseUrl: 'http://localhost:1234/v1',
    protocol: 'openai',
    chatPath: '/chat/completions'
  },
  openai: {
    label: 'OpenAI-compatible endpoint',
    defaultBaseUrl: 'http://localhost:8080/v1',
    protocol: 'openai',
    chatPath: '/chat/completions'
  },
  custom: {
    label: 'Custom local endpoint',
    defaultBaseUrl: 'http://localhost:8000/v1',
    protocol: 'openai',
    chatPath: '/chat/completions'
  }
};

function clip(text) {
  return String(text || '').slice(0, 300);
}

class LocalProvider extends Provider {
  constructor(config = {}) {
    super(config);
    this.type = 'local';
    this.preset = Object.prototype.hasOwnProperty.call(PRESETS, config.preset) ? config.preset : 'ollama';
    this.spec = PRESETS[this.preset];
    this.baseUrl = String(config.baseUrl || this.spec.defaultBaseUrl).replace(/\/+$/, '');
    this.model = String(config.model || 'llama3.2');
    this.apiKey = String(config.apiKey || '');
    this.temperature = Number.isFinite(Number(config.temperature)) ? Number(config.temperature) : 0.7;
    this.maxTokens = Number.isFinite(Number(config.maxTokens)) ? Number(config.maxTokens) : 2048;
    this.timeoutMs = Number.isFinite(Number(config.timeoutMs)) ? Number(config.timeoutMs) : 180000;
    this.headers = config.headers || {};
  }

  get available() {
    return Boolean(this.baseUrl);
  }

  get protocol() {
    return this.spec.protocol;
  }

  endpoint() {
    return `${this.baseUrl}${this.spec.chatPath}`;
  }

  buildMessages(messages) {
    return messages.map((message) => ({
      role: ['system', 'assistant', 'user'].includes(message.role) ? message.role : 'user',
      content: typeof message.content === 'string' ? message.content : String(message.content ?? '')
    }));
  }

  buildHeaders() {
    const headers = { 'Content-Type': 'application/json', ...this.headers };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    return headers;
  }

  buildBody(messages, options, stream) {
    if (this.protocol === 'ollama') {
      return {
        model: options.model || this.model,
        messages: this.buildMessages(messages),
        stream,
        options: {
          temperature: options.temperature ?? this.temperature,
          num_predict: options.maxTokens ?? this.maxTokens
        }
      };
    }
    return {
      model: options.model || this.model,
      messages: this.buildMessages(messages),
      temperature: options.temperature ?? this.temperature,
      max_tokens: options.maxTokens ?? this.maxTokens,
      stream
    };
  }

  async chat(messages, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || this.timeoutMs);
    try {
      const response = await fetch(this.endpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(messages, options, false)),
        signal: controller.signal
      });
      const raw = await response.text();
      if (!response.ok) throw new Error(`Local provider error ${response.status}: ${clip(raw)}`);
      const data = JSON.parse(raw);
      const content = this.protocol === 'ollama'
        ? (data?.message?.content ?? '')
        : (data?.choices?.[0]?.message?.content ?? '');
      return {
        content,
        model: data?.model || options.model || this.model,
        usage: data?.usage || null,
        provider: this.name,
        protocol: this.protocol
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async *chatStream(messages, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || this.timeoutMs);
    try {
      const response = await fetch(this.endpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(messages, options, true)),
        signal: controller.signal
      });
      if (!response.ok) {
        const raw = await response.text();
        throw new Error(`Local provider error ${response.status}: ${clip(raw)}`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (this.protocol === 'ollama') {
            if (!trimmed) continue;
            try {
              const chunk = JSON.parse(trimmed);
              const delta = chunk?.message?.content || '';
              if (delta) yield { delta, content: delta, done: false };
              if (chunk?.done) {
                yield { delta: '', content: '', done: true };
                return;
              }
            } catch {
              continue;
            }
          } else {
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            try {
              const chunk = JSON.parse(payload);
              const delta = chunk?.choices?.[0]?.delta?.content || '';
              if (delta) yield { delta, content: delta, done: false };
            } catch {
              continue;
            }
          }
        }
      }
      yield { delta: '', content: '', done: true };
    } finally {
      clearTimeout(timer);
    }
  }
}

LocalProvider.presets = PRESETS;
module.exports = LocalProvider;
