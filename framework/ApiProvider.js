'use strict';

const Provider = require('./Provider');

function clip(text) {
  return String(text || '').slice(0, 300);
}

class ApiProvider extends Provider {
  constructor(config = {}) {
    super(config);
    this.type = 'api';
    this.baseUrl = String(config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    this.apiKey = String(config.apiKey || '');
    this.model = String(config.model || 'gpt-4o-mini');
    this.temperature = Number.isFinite(Number(config.temperature)) ? Number(config.temperature) : 0.7;
    this.maxTokens = Number.isFinite(Number(config.maxTokens)) ? Number(config.maxTokens) : 2048;
    this.timeoutMs = Number.isFinite(Number(config.timeoutMs)) ? Number(config.timeoutMs) : 120000;
    this.headers = config.headers || {};
  }

  get available() {
    return Boolean(this.apiKey && this.baseUrl);
  }

  endpoint() {
    return `${this.baseUrl}/chat/completions`;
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

  async chat(messages, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || this.timeoutMs);
    try {
      const response = await fetch(this.endpoint(), {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          model: options.model || this.model,
          messages: this.buildMessages(messages),
          temperature: options.temperature ?? this.temperature,
          max_tokens: options.maxTokens ?? this.maxTokens,
          stream: false
        }),
        signal: controller.signal
      });
      const raw = await response.text();
      if (!response.ok) throw new Error(`Provider error ${response.status}: ${clip(raw)}`);
      const data = JSON.parse(raw);
      return {
        content: data?.choices?.[0]?.message?.content ?? '',
        model: data?.model || options.model || this.model,
        usage: data?.usage || null,
        provider: this.name,
        protocol: 'openai'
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
        body: JSON.stringify({
          model: options.model || this.model,
          messages: this.buildMessages(messages),
          temperature: options.temperature ?? this.temperature,
          max_tokens: options.maxTokens ?? this.maxTokens,
          stream: true
        }),
        signal: controller.signal
      });
      if (!response.ok) {
        const raw = await response.text();
        throw new Error(`Provider error ${response.status}: ${clip(raw)}`);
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
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const chunk = JSON.parse(payload);
            const delta = chunk?.choices?.[0]?.delta?.content;
            if (delta) yield { delta, content: delta, done: false };
          } catch {
            continue;
          }
        }
      }
      yield { delta: '', content: '', done: true };
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = ApiProvider;
