'use strict';

const ProviderRegistry = require('./ProviderRegistry');

class BotEngine {
  constructor(config = {}) {
    this.config = config;
    this.registry = new ProviderRegistry(config.providers || {});
    this.defaultProviderId = config.defaultProvider || this.firstProviderId();
  }

  firstProviderId() {
    const ids = this.registry.ids();
    return ids.length ? ids[0] : '';
  }

  configure(config = {}) {
    this.config = config;
    this.registry.load(config.providers || {});
    this.defaultProviderId = config.defaultProvider || this.firstProviderId();
    return this;
  }

  listProviders() {
    return this.registry.list();
  }

  defaultProvider() {
    return this.registry.get(this.defaultProviderId);
  }

  resolveProvider(id) {
    const target = id || this.defaultProviderId;
    const provider = this.registry.get(target);
    if (!provider) throw new Error(`Unknown provider: ${target || '(none configured)'}`);
    return provider;
  }

  async chat(id, messages, options = {}) {
    return this.resolveProvider(id).chat(messages, options);
  }

  chatStream(id, messages, options = {}) {
    return this.resolveProvider(id).chatStream(messages, options);
  }

  async test(id) {
    return this.resolveProvider(id).test();
  }
}

module.exports = BotEngine;
