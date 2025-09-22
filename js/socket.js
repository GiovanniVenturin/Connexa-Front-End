(function () {
  if (!window.api) { console.error('api.js deve ser carregado antes de socket.js'); return; }

  let sock = null;
  const groupHandlers = new Set();
  const generalHandlers = new Set();
  const joinedGroups = new Set();

  const seen = new Set();
  function notSeenYet(payload) {
    const key = payload?.id || `${payload?.userId || ''}|${payload?.groupId || ''}|${payload?.createdAt || ''}|${payload?.content || ''}`;
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    if (seen.size > 500) { const first = seen.values().next().value; seen.delete(first); }
    return true;
  }

  function bindCoreListeners(s) {
    if (s.__connexa_bound) return;
    s.__connexa_bound = true;

    s.on('connect', () => {
      for (const gid of joinedGroups) {
        s.emit('joinGroup', gid, () => { });
        s.emit('join', { room: 'group:' + gid });
      }
    });

    s.on('message:new', (payload) => {
      if (!notSeenYet(payload)) return;
      for (const h of groupHandlers) { try { h(payload); } catch { } }
    });

    s.on('general:message', (payload) => {
      if (!notSeenYet(payload)) return;
      for (const h of generalHandlers) { try { h(payload); } catch { } }
    });
  }

  function ensure() {
    if (sock && !sock.disconnected) return sock;
    sock = api.connectSocket();
    bindCoreListeners(sock);
    return sock;
  }

  function sendGeneral(text) {
    const s = ensure(); if (!s) return;
    const msg = String(text || '').trim();
    if (!msg) return;
    s.emit('general:message', msg);
  }

  window.ConnexaSocket = {
    onGroupMessage(handler) { groupHandlers.add(handler); return () => groupHandlers.delete(handler); },
    onGeneralMessage(handler) { generalHandlers.add(handler); return () => generalHandlers.delete(handler); },

    sendGeneral,

    joinGroup(groupId, cb) {
      const s = ensure(); if (!s) return;
      const id = String(groupId || '').trim();
      if (!id) { if (typeof cb === 'function') cb({ ok: false, reason: 'no-group' }); return; }
      joinedGroups.add(id);
      s.emit('joinGroup', id, (r) => { if (typeof cb === 'function') cb(r); });
      s.emit('join', { room: 'group:' + id });
    },

    leaveGroup(groupId, cb) {
      const s = ensure(); if (!s) return;
      const id = String(groupId || '').trim();
      if (!id) { if (typeof cb === 'function') cb({ ok: false, reason: 'no-group' }); return; }
      joinedGroups.delete(id);
      s.emit('leaveGroup', id, (r) => { if (typeof cb === 'function') cb(r); });
      s.emit('leave', { room: 'group:' + id });
    }
  };
})();
