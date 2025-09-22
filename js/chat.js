(function () {
  let socketAPI = null;
  let currentUser = null;
  let currentGroupId = null;
  let joined = new Set();
  let nameMap = new Map();
  let activeTab = 'general';

  const CACHE_GENERAL_KEY = 'chat.general.v1';
  const UI_KEY = 'chat.ui.state.v1';

  function loadGeneralCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_GENERAL_KEY) || '[]'); } catch { return []; }
  }
  function saveGeneralCache(list) {
    try { localStorage.setItem(CACHE_GENERAL_KEY, JSON.stringify(list.slice(-200))); } catch { }
  }
  function pushGeneralCache(msg) {
    const cur = loadGeneralCache(); cur.push(msg); saveGeneralCache(cur);
  }

  function wipeGeneral() {
    try { localStorage.removeItem(CACHE_GENERAL_KEY); } catch { }
    if (activeTab === 'general') {
      const body = el('chatBody'); if (body) body.innerHTML = '';
    }
  }

  function saveUIState(partial) {
    try {
      const cur = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
      localStorage.setItem(UI_KEY, JSON.stringify({ ...cur, ...partial }));
    } catch { }
  }
  function loadUIState() {
    try { return JSON.parse(localStorage.getItem(UI_KEY) || '{}'); } catch { return {}; }
  }

  function el(id) { return document.getElementById(id); }
  function open() { el('chatPanel')?.classList.add('open'); saveUIState({ open: true }); }
  function close() {
    el('chatPanel')?.classList.remove('open');
    saveUIState({ open: false });

    wipeGeneral();
  }
  function fabShow() { el('chatFab')?.classList.remove('hidden'); }
  function fabHide() { el('chatFab')?.classList.add('hidden'); }

  function setTab(name) {
    activeTab = name;
    saveUIState({ tab: name });
    document.querySelectorAll('.chat-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    const pickerWrap = el('groupPickerWrap');
    if (pickerWrap) pickerWrap.style.display = (name === 'group') ? 'flex' : 'none';
    const body = el('chatBody'); if (body) body.innerHTML = '';

    if (name === 'general') {
      const items = loadGeneralCache();
      items.forEach(m => appendMessage({ scope: 'general', ...m }));
    }
  }

  function fallbackName(uid) {
    return currentUser && String(uid) === String(currentUser.id) ? 'Você' : `Usuário ${String(uid || '').slice(0, 6)}`;
  }
  function displayNameOf(uid, supplied) {
    return supplied || nameMap.get(String(uid)) || fallbackName(uid);
  }
  function formatTime(ts) { try { return new Date(ts).toLocaleString(); } catch { return ''; } }

  function appendMessage({ scope, id, content, message, createdAt, ts, userId, groupId, displayName }) {
    if (scope === 'group') {
      if (!currentGroupId || String(groupId) !== String(currentGroupId)) return;
    }
    const pane = el('chatBody'); if (!pane) return;
    const me = currentUser && String(userId) === String(currentUser.id);
    const who = displayName || displayNameOf(userId);
    const when = createdAt || ts || Date.now();
    const text = content ?? message ?? '';

    const div = document.createElement('div');
    div.className = 'msg' + (me ? ' me' : '');
    div.innerHTML = `<div class="small muted">${formatTime(when)}</div><div><strong>${UI.escape(who)}:</strong> ${UI.escape(text)}</div>`;
    pane.appendChild(div);
    pane.scrollTop = pane.scrollHeight;

    if (scope === 'general') {
      pushGeneralCache({ id, content: text, createdAt: when, userId, displayName: who });
    }
  }

  async function loadGroupHistory(gid) {
    nameMap.clear();
    try {
      const m = await api.get(`/groups/${gid}/members`);
      (m.members || []).forEach(mm => {
        const u = mm.user || {};
        const n = u.fullName || u.email || (`Usuário ${String(u.id || '').slice(0, 6)}`);
        nameMap.set(String(mm.userId || u.id), n);
      });
    } catch { }

    try {
      const data = await api.get(`/groups/${gid}/messages?limit=50`);
      const items = (data.items || []).map(x => ({
        scope: 'group',
        id: x.id,
        content: x.content,
        createdAt: x.createdAt,
        userId: x.userId,
        groupId: x.groupId,
        displayName: x.displayName
      }));
      const pane = el('chatBody'); if (pane) pane.innerHTML = '';
      items.forEach(appendMessage);
    } catch { }
  }

  async function loadMyGroupsToPicker() {
    try {
      const res = await api.get('/groups');
      const sel = el('groupPicker'); if (!sel) return;
      sel.innerHTML = '<option value="">Selecione um grupo…</option>';
      (res.groups || []).forEach(g => {
        const opt = document.createElement('option');
        const name = g.subject || g.name || g.id;
        const count = (g._count && Number.isFinite(g._count.members)) ? g._count.members : (g.memberCount || '');
        opt.value = g.id;
        opt.textContent = `${name}${count ? ` (${count})` : ''}`;
        sel.appendChild(opt);
      });
    } catch { }
  }

  function joinSelectedGroup() {
    const gid = el('groupPicker')?.value;
    if (!gid) return;
    currentGroupId = gid;
    saveUIState({ groupId: gid });
    setTab('group');
    if (!joined.has(gid)) {
      socketAPI.joinGroup(gid, (r) => { if (r?.ok) { joined.add(gid); } });
    }
    loadGroupHistory(gid);
    open();
  }

  async function send() {
    const input = el('chatInput'); if (!input) return;
    const txt = input.value.trim(); if (!txt) return;

    if (activeTab === 'general') {
      if (socketAPI && typeof socketAPI.sendGeneral === 'function') {
        socketAPI.sendGeneral(txt);
      } else {
        UI.toast('Conexão de chat geral indisponível no momento', 'warning');
      }
    } else if (activeTab === 'group' && currentGroupId) {
      try {
        await api.post(`/groups/${currentGroupId}/messages`, { content: txt });
      } catch (e) {
        UI.toast(e?.message || 'Falha ao enviar', 'error');
      }
    }
    input.value = '';
  }

  function mount() {
    if (window.__CHAT_MOUNTED) return;
    window.__CHAT_MOUNTED = true;

    socketAPI = window.ConnexaSocket;
    el('chatFab')?.addEventListener('click', open);
    el('chatClose')?.addEventListener('click', close);
    document.querySelectorAll('.chat-tabs .tab')
      .forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
    el('btnJoinGroup')?.addEventListener('click', joinSelectedGroup);
    el('chatSend')?.addEventListener('click', send);
    el('chatInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });

    socketAPI.onGeneralMessage((m) => appendMessage({ scope: 'general', ...m }));
    socketAPI.onGroupMessage((m) => appendMessage({ scope: 'group', ...m }));

    const state = loadUIState();
    if (state.open) open();

    if (state.tab === 'group' && state.groupId) {
      loadMyGroupsToPicker().finally(() => {
        const sel = el('groupPicker');
        if (sel) sel.value = state.groupId;
        currentGroupId = state.groupId;
        setTab('group');
        if (!joined.has(state.groupId)) {
          socketAPI.joinGroup(state.groupId, (r) => { if (r?.ok) { joined.add(state.groupId); } });
        }
        loadGroupHistory(state.groupId);
      });
    } else {
      setTab('general');
    }
  }

  function setUser(u) {
    currentUser = u;
    if (u) {
      fabShow();
    } else {
      fabHide();
      close();
    }
  }

  async function focusGroup(gid) {
    setTab('group');
    await loadMyGroupsToPicker();
    const sel = el('groupPicker');
    if (sel) sel.value = gid;
    joinSelectedGroup();
  }

  window.ChatUI = { mount, setUser, focusGroup, setTab, open, close };

  document.addEventListener('DOMContentLoaded', () => {
    if (!el('chatPanel')) return;
    mount();
    const groupTab = document.querySelector('.chat-tabs .tab[data-tab="group"]');
    if (groupTab) groupTab.addEventListener('click', loadMyGroupsToPicker);
  });
})();
