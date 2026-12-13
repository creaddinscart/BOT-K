'use strict';

const $ = (selector) => document.querySelector(selector);

const PRESETS = {
  ollama: 'Ollama',
  lmstudio: 'LM Studio',
  openai: 'OpenAI-compatible endpoint',
  custom: 'Custom local endpoint'
};

const STORAGE_KEY = 'bot-k.sessions.v1';
const ACTIVE_KEY = 'bot-k.active.v1';

const state = {
  config: null,
  sessions: [],
  activeId: null,
  streaming: false,
  draft: [],
  editing: -1
};

function uid() {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatText(value) {
  const blocks = [];
  let text = String(value).replace(/```([\s\S]*?)```/g, (_, code) => {
    const token = `\u0000BLOCK${blocks.length}\u0000`;
    blocks.push(`<pre><code>${escapeHtml(code.replace(/^\n/, '').replace(/\n$/, ''))}</code></pre>`);
    return token;
  });
  text = escapeHtml(text)
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
  blocks.forEach((html, index) => {
    text = text.replace(`\u0000BLOCK${index}\u0000`, html);
  });
  return text;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

function createSession(provider) {
  return {
    id: uid(),
    title: 'New conversation',
    provider: provider || state.config?.defaultProvider || '',
    messages: [],
    createdAt: Date.now()
  };
}

function loadSessions() {
  try {
    state.sessions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    state.sessions = [];
  }
  if (!Array.isArray(state.sessions) || !state.sessions.length) state.sessions = [createSession()];
  const saved = localStorage.getItem(ACTIVE_KEY);
  state.activeId = state.sessions.some((item) => item.id === saved) ? saved : state.sessions[0].id;
  persist();
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sessions));
  localStorage.setItem(ACTIVE_KEY, state.activeId);
}

function active() {
  return state.sessions.find((item) => item.id === state.activeId) || null;
}

function providerLabel(id) {
  return state.config?.providers?.[id]?.name || id || 'BOT-K';
}

function aiName() {
  const custom = String(state.config?.app?.customName || '').trim();
  return custom ? `BOT-K # ${custom}` : 'BOT-K';
}

function renderSessions() {
  const host = $('#sessions');
  host.innerHTML = '';
  const sorted = state.sessions.slice().sort((a, b) => {
    const at = (s) => s.messages[s.messages.length - 1]?.at || s.createdAt;
    return at(b) - at(a);
  });
  sorted.forEach((session) => {
    const button = document.createElement('button');
    button.className = `session-item${session.id === state.activeId ? ' active' : ''}`;
    button.innerHTML = `<span class="session-title">${escapeHtml(session.title)}</span><span class="session-del" data-id="${session.id}" title="Delete">&times;</span>`;
    button.addEventListener('click', (event) => {
      if (event.target.classList.contains('session-del')) {
        event.stopPropagation();
        deleteSession(session.id);
        return;
      }
      state.activeId = session.id;
      persist();
      renderAll();
    });
    host.appendChild(button);
  });
}

function deleteSession(id) {
  state.sessions = state.sessions.filter((item) => item.id !== id);
  if (!state.sessions.length) state.sessions = [createSession()];
  if (state.activeId === id) state.activeId = state.sessions[0].id;
  persist();
  renderAll();
}

function renderMessages() {
  const host = $('#messages');
  const session = active();
  if (!session || !session.messages.length) {
    host.innerHTML = `
      <div class="empty">
        <div class="empty-mark">BK</div>
        <h2>${escapeHtml(aiName())}</h2>
        <p>Your model, your rules. Connect an API or a local model in Settings, then start talking.</p>
        <button class="primary-btn" id="emptySettingsBtn">Open Settings</button>
      </div>`;
    $('#emptySettingsBtn').addEventListener('click', openSettings);
    return;
  }
  host.innerHTML = session.messages.map((message) => {
    const who = message.role === 'user' ? 'You' : escapeHtml(aiName());
    return `
      <div class="msg ${message.role === 'user' ? 'user' : 'assistant'}">
        <div class="avatar">${message.role === 'user' ? 'Y' : 'B'}</div>
        <div class="msg-body">
          <div class="msg-meta">${who}</div>
          <div class="msg-text">${formatText(message.content)}</div>
        </div>
      </div>`;
  }).join('');
  host.scrollTop = host.scrollHeight;
}

function updateLastMessage(content) {
  const host = $('#messages');
  const target = host.querySelector('.msg:last-child .msg-text');
  if (target) {
    target.innerHTML = formatText(content);
    host.scrollTop = host.scrollHeight;
  }
}

function applyConfig() {
  const select = $('#providerSelect');
  const providers = state.config?.providers || {};
  const entries = Object.entries(providers);
  select.innerHTML = entries.length
    ? entries.map(([id, item]) => `<option value="${escapeHtml(id)}"${id === state.config.defaultProvider ? ' selected' : ''}>${escapeHtml(item.name || id)}</option>`).join('')
    : '<option value="">No provider configured</option>';
  $('#chatSubtitle').textContent = state.config?.app?.tagline || 'Bring your own model.';
  $('#aiNameDisplay').textContent = aiName();
  document.title = `${aiName()} - Chat Workspace`;
  $('#chatTitle').textContent = active()?.title || 'New conversation';
  updateMeta();
}

function updateMeta() {
  const id = $('#providerSelect').value;
  const provider = state.config?.providers?.[id];
  $('#metaProvider').textContent = provider ? provider.name : 'No provider selected';
  $('#metaModel').textContent = provider ? provider.model : '--';
}

function renderAll() {
  renderSessions();
  renderMessages();
  $('#chatTitle').textContent = active()?.title || 'New conversation';
}

function updateSendState() {
  $('#sendBtn').disabled = state.streaming;
  $('#input').disabled = state.streaming;
}

function autoResize() {
  const input = $('#input');
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
}

async function sendMessage() {
  const input = $('#input');
  const text = input.value.trim();
  if (!text || state.streaming) return;
  const session = active();
  if (!session) return;
  const provider = $('#providerSelect').value || session.provider || state.config?.defaultProvider;
  if (!provider) {
    openSettings();
    return;
  }

  session.provider = provider;
  session.messages.push({ role: 'user', content: text, at: Date.now() });
  if (session.messages.filter((m) => m.role === 'user').length === 1) {
    session.title = text.length > 36 ? `${text.slice(0, 36)}...` : text;
  }
  input.value = '';
  autoResize();
  state.streaming = true;
  updateSendState();
  renderAll();

  const placeholder = { role: 'assistant', content: '', provider: providerLabel(provider), at: Date.now() };
  session.messages.push(placeholder);
  renderMessages();

  const history = session.messages
    .filter((message) => message !== placeholder)
    .map(({ role, content }) => ({ role, content }));

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, stream: true, messages: history })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith('data:')) continue;
        let event;
        try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
        if (event.error) throw new Error(event.error);
        if (event.delta) {
          placeholder.content += event.delta;
          updateLastMessage(placeholder.content);
        }
      }
    }
    if (!placeholder.content) placeholder.content = '(No response content)';
    persist();
  } catch (error) {
    placeholder.content = placeholder.content ? `${placeholder.content}\n\nError: ${error.message}` : `Error: ${error.message}`;
    persist();
  } finally {
    state.streaming = false;
    updateSendState();
    renderMessages();
    input.focus();
  }
}

function openSettings() {
  const providers = state.config?.providers || {};
  state.draft = Object.entries(providers).map(([id, item]) => ({ id, ...item }));
  state.editing = state.draft.length ? 0 : -1;
  $('#settingsModal').hidden = false;
  $('#aiCustomName').value = String(state.config?.app?.customName || '');
  renderProviderList();
  renderEditor();
}

function closeSettings() {
  $('#settingsModal').hidden = true;
}

function renderProviderList() {
  const host = $('#providerList');
  host.innerHTML = '';
  state.draft.forEach((provider, index) => {
    const item = document.createElement('button');
    item.className = `provider-item${index === state.editing ? ' active' : ''}`;
    item.innerHTML = `
      <span class="provider-icon">${provider.type === 'local' ? 'L' : 'A'}</span>
      <span class="provider-info"><strong>${escapeHtml(provider.name || 'Untitled')}</strong><small>${escapeHtml(provider.model || '')}</small></span>
      <span class="provider-remove" data-index="${index}" title="Remove">&times;</span>`;
    item.addEventListener('click', (event) => {
      if (event.target.classList.contains('provider-remove')) {
        event.stopPropagation();
        state.draft.splice(index, 1);
        if (state.editing >= state.draft.length) state.editing = state.draft.length - 1;
        renderProviderList();
        renderEditor();
        return;
      }
      state.editing = index;
      renderProviderList();
      renderEditor();
    });
    host.appendChild(item);
  });
  if (!state.draft.length) host.innerHTML = '<div class="list-empty">No providers yet. Add one to get started.</div>';
}

function renderEditor() {
  const host = $('#editorColumn');
  const provider = state.draft[state.editing];
  if (!provider) {
    host.innerHTML = '<div class="editor-empty">Select a provider to edit, or add a new one.</div>';
    return;
  }
  const isLocal = provider.type === 'local';
  const presetOptions = Object.entries(PRESETS)
    .map(([key, label]) => `<option value="${key}"${provider.preset === key ? ' selected' : ''}>${label}</option>`)
    .join('');
  host.innerHTML = `
    <div class="editor">
      <div class="editor-head"><strong>Edit provider</strong><button class="small-btn danger" id="removeCurrent">Remove</button></div>
      <label>Display name<input data-field="name" value="${escapeHtml(provider.name || '')}" placeholder="My API" /></label>
      <label>Type<select data-field="type">
        <option value="api"${!isLocal ? ' selected' : ''}>Remote API</option>
        <option value="local"${isLocal ? ' selected' : ''}>Local model</option>
      </select></label>
      ${isLocal ? `<label>Preset<select data-field="preset">${presetOptions}</select></label>` : ''}
      <label>Base URL<input data-field="baseUrl" value="${escapeHtml(provider.baseUrl || '')}" placeholder="${isLocal ? 'http://localhost:11434' : 'https://api.openai.com/v1'}" /></label>
      <label>API key<input data-field="apiKey" type="password" value="${escapeHtml(provider.apiKey || '')}" placeholder="${isLocal ? 'Optional' : 'sk-...'}" autocomplete="off" /></label>
      ${provider.hasKey && !provider.apiKey ? '<div class="field-note">A key is already saved. Leave blank to keep it.</div>' : ''}
      <label>Model<input data-field="model" value="${escapeHtml(provider.model || '')}" placeholder="${isLocal ? 'llama3.2' : 'gpt-4o-mini'}" /></label>
      <div class="field-row">
        <label>Temperature<input data-field="temperature" type="number" step="0.1" min="0" max="2" value="${provider.temperature ?? 0.7}" /></label>
        <label>Max tokens<input data-field="maxTokens" type="number" min="1" value="${provider.maxTokens ?? 2048}" /></label>
      </div>
      <button class="ghost-btn test-btn" id="testProvider">Test connection</button>
      <div class="test-result" id="testResult"></div>
    </div>`;

  host.querySelectorAll('[data-field]').forEach((field) => {
    field.addEventListener('change', () => {
      const key = field.dataset.field;
      let value = field.value;
      if (key === 'temperature' || key === 'maxTokens') value = Number(value);
      provider[key] = value;
      if (key === 'type') {
        provider.preset = value === 'local' ? 'ollama' : undefined;
        renderProviderList();
        renderEditor();
      } else if (key === 'preset') {
        renderEditor();
      } else {
        renderProviderList();
      }
    });
  });

  $('#removeCurrent').addEventListener('click', () => {
    state.draft.splice(state.editing, 1);
    state.editing = Math.max(0, state.editing - 1);
    renderProviderList();
    renderEditor();
  });

  $('#testProvider').addEventListener('click', async () => {
    const result = $('#testResult');
    result.textContent = 'Testing...';
    result.className = 'test-result';
    try {
      const response = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: { ...provider } })
      });
      const data = await response.json();
      result.textContent = data.ok ? `Connected. Reply: ${String(data.reply || 'OK').slice(0, 60)}` : `Failed: ${data.error}`;
      result.className = `test-result ${data.ok ? 'ok' : 'err'}`;
    } catch (error) {
      result.textContent = `Failed: ${error.message}`;
      result.className = 'test-result err';
    }
  });
}

async function saveSettings() {
  const providers = {};
  state.draft.forEach((item, index) => {
    const id = item.id && !item.id.startsWith('__') ? item.id : `provider_${index + 1}`;
    const copy = { ...item };
    delete copy.id;
    delete copy.hasKey;
    providers[id] = copy;
  });
  const payload = {
    ...state.config,
    app: {
      ...state.config?.app,
      customName: $('#aiCustomName').value.trim()
    },
    providers,
    defaultProvider: providers[state.config?.defaultProvider] ? state.config.defaultProvider : Object.keys(providers)[0] || ''
  };
  try {
    const data = await api('/api/config', { method: 'PUT', body: JSON.stringify(payload) });
    state.config = data.config;
    applyConfig();
    closeSettings();
  } catch (error) {
    alert(`Could not save: ${error.message}`);
  }
}

async function loadStatus() {
  try {
    const data = await api('/api/status');
    $('#status').innerHTML = `<i></i> Online &middot; v${escapeHtml(data.version)}`;
    $('#status').classList.add('online');
  } catch {
    $('#status').innerHTML = '<i></i> Offline';
  }
}

function bindEvents() {
  $('#newChatBtn').addEventListener('click', () => {
    const session = createSession($('#providerSelect').value || state.config?.defaultProvider);
    state.sessions.push(session);
    state.activeId = session.id;
    persist();
    renderAll();
    $('#input').focus();
  });
  $('#sendBtn').addEventListener('click', sendMessage);
  $('#input').addEventListener('input', autoResize);
  $('#input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  $('#toggleSidebar').addEventListener('click', () => $('#sidebar').classList.toggle('collapsed'));
  $('#providerSelect').addEventListener('change', updateMeta);
  $('#sessionSearch').addEventListener('input', (event) => {
    const query = event.target.value.trim().toLowerCase();
    document.querySelectorAll('#sessions .session-item').forEach((item) => {
      item.hidden = query ? !item.textContent.toLowerCase().includes(query) : false;
    });
  });
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#closeSettings').addEventListener('click', closeSettings);
  $('#cancelSettings').addEventListener('click', closeSettings);
  $('#saveSettings').addEventListener('click', saveSettings);
  $('#settingsModal').addEventListener('click', (event) => {
    if (event.target === $('#settingsModal')) closeSettings();
  });
  $('#addProviderBtn').addEventListener('click', () => {
    state.draft.push({
      id: '',
      type: 'api',
      name: 'New Provider',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      temperature: 0.7,
      maxTokens: 2048
    });
    state.editing = state.draft.length - 1;
    renderProviderList();
    renderEditor();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('#settingsModal').hidden) closeSettings();
  });
}

async function init() {
  bindEvents();
  loadSessions();
  try {
    state.config = await api('/api/config');
  } catch {
    state.config = { app: { name: 'BOT-K', version: '1.0.0', tagline: 'Bring your own model.' }, providers: {}, defaultProvider: '' };
  }
  applyConfig();
  renderAll();
  loadStatus();
}

init();
