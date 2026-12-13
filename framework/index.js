'use strict';

const Provider = require('./Provider');
const ApiProvider = require('./ApiProvider');
const LocalProvider = require('./LocalProvider');
const ProviderRegistry = require('./ProviderRegistry');
const BotEngine = require('./BotEngine');

module.exports = {
  Provider,
  ApiProvider,
  LocalProvider,
  ProviderRegistry,
  BotEngine,
  version: '1.0.0'
};
