'use strict';

const ApiProvider = require('./ApiProvider');
const LocalProvider = require('./LocalProvider');

const TYPES = {
  api: ApiProvider,
  local: LocalProvider
};

class ProviderRegistry {
  constructor(configs = {}) {
    this.configs = {};
    this.providers = new Map();
    this.load(configs);
  }

  load(configs = {}) {
    this.configs = configs && typeof configs === 'object' ? configs : {};
    this.providers.clear();
    for (const [id, raw] of Object.entries(this.configs)) {
      if (!raw || typeof raw !== 'object') continue;
      const config = { ...raw, id };
      const Ctor = TYPES[config.type] || ApiProvider;
      this.providers.set(id, new Ctor(config));
    }
    return this;
  }

  get(id) {
    return this.providers.get(id) || null;
  }

  has(id) {
    return this.providers.has(id);
  }

  list() {
    return Array.from(this.providers.values()).map((provider) => provider.toJSON());
  }

  ids() {
    return Array.from(this.providers.keys());
  }

  static types() {
    return Object.keys(TYPES);
  }

  static presets() {
    return LocalProvider.presets;
  }
}

ProviderRegistry.create = (config = {}) => {
  const Ctor = TYPES[config.type] || ApiProvider;
  return new Ctor(config);
};

module.exports = ProviderRegistry;
