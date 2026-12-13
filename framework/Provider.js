'use strict';

class Provider {
  constructor(config = {}) {
    this.id = config.id || '';
    this.name = config.name || this.id || 'Unnamed Provider';
    this.type = config.type || 'generic';
    this.model = config.model || '';
    this.config = config;
  }

  get available() {
    return true;
  }

  async chat(messages, options = {}) {
    throw new Error(`${this.constructor.name} does not implement chat().`);
  }

  async *chatStream(messages, options = {}) {
    throw new Error(`${this.constructor.name} does not implement chatStream().`);
  }

  async test() {
    const reply = await this.chat(
      [{ role: 'user', content: 'Reply with the single word: OK' }],
      { maxTokens: 16 }
    );
    return { ok: true, reply: reply.content };
  }

  toJSON() {
    return { id: this.id, name: this.name, type: this.type, model: this.model };
  }
}

module.exports = Provider;
