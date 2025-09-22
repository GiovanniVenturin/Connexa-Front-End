Router.define('/group', async (out) => {
  const me = await api.me(); if (!me) { Router.go('/login'); return; }

  const qs = new URLSearchParams((location.hash.split('?')[1] || ''));
  const id = qs.get('id');
  if (!id) { out.innerHTML = '<div class="card"><h2>Grupo inválido</h2></div>'; return; }

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const countOf = (g) =>
    (g?._count && isNum(g._count.members)) ? g._count.members :
      (isNum(g?.memberCount) ? g.memberCount :
        (Array.isArray(g?.members) ? g.members.length : 0));
  const capOf = (g) => isNum(g?.capacity) ? g.capacity : null;
  const labelCount = (g) => {
    const cur = countOf(g); const cap = capOf(g);
    return `${cur} ${cur === 1 ? 'membro' : 'membros'}${cap == null ? '' : ' de ' + cap}`;
  };
  const fmtWhen = (ev) => {
    const s = new Date(ev.startsAt), e = new Date(ev.endsAt);
    const sameDay = s.toDateString() === e.toDateString();
    const isAllDay = s.getHours() === 0 && s.getMinutes() === 0 && ((e - s) >= 23 * 60 * 60 * 1000 || (e.getHours() === 23 && e.getMinutes() >= 55));
    if (isAllDay) return s.toLocaleDateString();
    if (sameDay) {
      const hs = s.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const he = e.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${s.toLocaleDateString()} — ${hs}–${he}`;
    }
    return `${s.toLocaleString()} – ${e.toLocaleString()}`;
  };

  out.innerHTML = `
    <div class="card" id="groupCard">
      <div class="row" style="justify-content:space-between;align-items:center">
        <div>
          <h2 id="gTitle">Grupo</h2>
          <div class="small muted" id="gCounts"></div>
          <div id="gVis" class="small badge"></div>
        </div>
        <div class="row" style="gap:8px">
          <button class="btn" id="btnInvite" style="display:none">Gerar link de convite</button>
          <input id="inviteLink" class="input" style="display:none;min-width:260px" readonly>
          <button class="btn ghost" id="btnCopy" style="display:none">Copiar</button>

          <button class="btn ghost" id="btnJoin" style="display:none">Entrar</button>
          <button class="btn" id="btnRequest" style="display:none">Pedir para entrar</button>

          <button class="btn ghost" id="btnLeave" style="display:none">Sair</button>
          <button class="btn danger" id="btnDelete" style="display:none">Excluir</button>
        </div>
      </div>

      <p id="gDesc" class="muted" style="margin-top:6px"></p>
      <div id="gLockMsg" class="info-box" style="display:none"></div>

      <div class="cards" style="margin-top:12px">
        <!-- Pedidos pendentes (admin/owner) -->
        <div class="card" id="pendingWrap" style="display:none">
          <div class="row" style="justify-content:space-between;align-items:center">
            <h3 style="margin-top:0">Pedidos pendentes</h3>
            <button class="btn ghost" id="btnReqReload">Atualizar</button>
          </div>
          <div id="pendingList" class="list"></div>
        </div>

        <!-- Membros -->
        <div class="card">
          <div class="row" style="justify-content:space-between;align-items:center">
            <h3 style="margin-top:0">Membros</h3>
            <div class="row" id="ownerTools" style="gap:8px; display:none">
              <select id="selTransfer" class="input" style="min-width:220px"></select>
              <button class="btn" id="btnTransfer">Transferir admin</button>
            </div>
          </div>
          <div id="membersList" class="list"></div>
        </div>

        <!-- Eventos do grupo -->
        <div class="card" id="evGroupWrap" style="display:none">
          <div class="row" style="justify-content:space-between;align-items:center">
            <h3 style="margin-top:0">Eventos do grupo</h3>
            <button class="btn ghost" id="btnEvReload">Atualizar</button>
          </div>
          <div id="evGroupList"></div>
        </div>

        <!-- Evento rápido (só data) -->
        <div class="card">
          <h3 style="margin-top:0">Evento rápido (só data)</h3>
          <form id="fEvent" class="form-grid">
            <input class="input" name="title" placeholder="Título do evento" required>
            <input class="input" name="date" type="date" required>
            <button class="btn">Criar evento</button>
          </form>
          <div id="evMsg"></div>
        </div>
      </div>

      <div id="gMsg" style="margin-top:8px"></div>
    </div>
  `;

  const el = {
    title: out.querySelector('#gTitle'),
    counts: out.querySelector('#gCounts'),
    vis: out.querySelector('#gVis'),
    desc: out.querySelector('#gDesc'),
    lockMsg: out.querySelector('#gLockMsg'),
    msg: out.querySelector('#gMsg'),
    members: out.querySelector('#membersList'),
    ownerTools: out.querySelector('#ownerTools'),
    selTransfer: out.querySelector('#selTransfer'),
    btnTransfer: out.querySelector('#btnTransfer'),
    btnLeave: out.querySelector('#btnLeave'),
    btnDelete: out.querySelector('#btnDelete'),
    btnInvite: out.querySelector('#btnInvite'),
    inviteLink: out.querySelector('#inviteLink'),
    btnCopy: out.querySelector('#btnCopy'),
    btnJoin: out.querySelector('#btnJoin'),
    btnRequest: out.querySelector('#btnRequest'),
    evGroupWrap: out.querySelector('#evGroupWrap'),
    evGroupList: out.querySelector('#evGroupList'),
    btnEvReload: out.querySelector('#btnEvReload'),
    fEvent: out.querySelector('#fEvent'),
    evMsg: out.querySelector('#evMsg'),
    pendingWrap: out.querySelector('#pendingWrap'),
    pendingList: out.querySelector('#pendingList'),
    btnReqReload: out.querySelector('#btnReqReload'),
  };

  let group = null;
  let isOwner = false;
  let isAdmin = false;
  let isMember = false;

  function applyRole(membership) {
    const role = (membership && membership.role) || '';
    isOwner = role === 'owner';
    isAdmin = role === 'admin' || isOwner;
    isMember = (membership && membership.status === 'accepted') || false;
  }

  function toggleButtons(privacy, membership) {
    const priv = (privacy || '').toLowerCase();
    const amMember = membership && membership.status === 'accepted';
    el.btnJoin.style.display = (!amMember && (priv !== 'private' && priv !== 'privado')) ? '' : 'none';
    el.btnRequest.style.display = (!amMember && (priv === 'private' || priv === 'privado')) ? '' : 'none';
    el.btnLeave.style.display = amMember ? '' : 'none';
    el.btnDelete.style.display = isOwner ? '' : 'none';
    el.ownerTools.style.display = isOwner ? '' : 'none';
    el.btnInvite.style.display = amMember ? '' : 'none';
    el.vis.textContent = (priv === 'private' || priv === 'privado') ? 'Privado' : 'Público';
  }

  function setEventFormEnabled(enabled) {
    el.fEvent.querySelectorAll('input,button').forEach(x => x.disabled = !enabled);
    if (!enabled) el.evMsg.innerHTML = '<div class="info-box">Entre no grupo para criar eventos.</div>';
    else el.evMsg.innerHTML = '';
  }

  async function fetchMembers() {
    try { const m = await api.get(`/groups/${id}/members`); return Array.isArray(m.members) ? m.members : []; }
    catch { return []; }
  }
  async function renderMembers() {
    const members = await fetchMembers();
    if (!members.length) {
      el.members.innerHTML = '<p class="muted">Nenhum membro listado (acesse após entrar).</p>';
      el.selTransfer.innerHTML = '';
      return members;
    }
    el.members.innerHTML = members.map(m => {
      const u = m.user || {};
      const uid = String(m.userId || u.id || '');
      const nm = UI.escape(u.fullName || u.name || u.email || 'Sem nome');
      const role = (m.role || m.groupRole || '').toLowerCase();
      const badge = role ? `<span class="badge">${UI.escape(role)}</span>` : '';
      const canKick = (isOwner || isAdmin) && uid && uid !== String(me.id);
      const kickBtn = canKick ? `<button class="btn danger" data-kick="${uid}">Remover</button>` : '';
      return `<div class="item"><div>${nm} ${badge}</div><div class="row">${kickBtn}</div></div>`;
    }).join('');
    if (isOwner) {
      el.selTransfer.innerHTML = members
        .filter(m => String(m.userId || (m.user && m.user.id) || '') !== String(me.id))
        .map(m => {
          const u = m.user || {};
          const uid = String(m.userId || u.id || '');
          const nm = UI.escape(u.fullName || u.name || u.email || 'Sem nome');
          return `<option value="${UI.escape(uid)}">${nm}</option>`;
        }).join('') || `<option value="">Sem membros elegíveis</option>`;
    } else {
      el.selTransfer.innerHTML = '';
    }
    return members;
  }

  async function loadRequests() {
    if (!isAdmin && !isOwner) { el.pendingWrap.style.display = 'none'; el.pendingList.innerHTML = ''; return; }
    try {
      const r = await api.get(`/groups/${id}/requests`);
      const reqs = r.requests || [];
      el.pendingWrap.style.display = '';
      el.pendingList.innerHTML = reqs.length
        ? reqs.map(p => {
          const u = p.user || {};
          const uid = String(u.id || p.userId);
          const nm = UI.escape(u.fullName || u.name || u.email || 'Sem nome');
          return `<div class="item">
              <div>${nm} <span class="badge">pendente</span></div>
              <div class="row" style="gap:6px">
                <button class="btn" data-accept="${uid}">Aceitar</button>
                <button class="btn ghost" data-deny="${uid}">Recusar</button>
              </div>
            </div>`;
        }).join('')
        : '<div class="muted">Sem pedidos pendentes.</div>';
    } catch {
      el.pendingWrap.style.display = '';
      el.pendingList.innerHTML = '<div class="error-box">Falha ao carregar pedidos.</div>';
    }
  }
  el.btnReqReload.onclick = loadRequests;
  el.pendingList.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-accept]'); const d = ev.target.closest('[data-deny]');
    try {
      if (a) { await api.post(`/groups/${id}/requests/${a.getAttribute('data-accept')}/accept`, {}); UI.toast('Pedido aceito.'); await Promise.all([loadRequests(), renderMembers(), loadGroupEvents()]); }
      else if (d) { await api.post(`/groups/${id}/requests/${d.getAttribute('data-deny')}/deny`, {}); UI.toast('Pedido recusado.'); await loadRequests(); }
    } catch (e) { UI.toast(e.message || 'Falha', 'error'); }
  });

  async function loadGroupEvents() {
    if (!isMember) { el.evGroupWrap.style.display = 'none'; el.evGroupList.innerHTML = ''; return; }
    try {
      const r = await api.get(`/calendar/groups/${id}`);
      const evts = Array.isArray(r.events) ? r.events : [];
      el.evGroupWrap.style.display = '';
      if (!evts.length) {
        el.evGroupList.innerHTML = '<div class="muted">Nenhum evento marcado para este grupo.</div>';
        return;
      }
      el.evGroupList.innerHTML = evts.map(evt => {
        const when = fmtWhen(evt);
        const title = UI.escape(evt.title || '(Sem título)');
        return `<div class="item">
          <div><strong>${title}</strong><div class="small muted">${when}</div></div>
          <div class="row" style="gap:6px">
            <button class="btn ghost" data-del="${evt.id}">Excluir</button>
          </div>
        </div>`;
      }).join('');
    } catch {
      el.evGroupWrap.style.display = '';
      el.evGroupList.innerHTML = '<div class="error-box">Falha ao carregar eventos do grupo.</div>';
    }
  }
  el.btnEvReload.onclick = loadGroupEvents;

  el.evGroupList?.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]'); if (!del) return;
    const idEv = del.getAttribute('data-del');
    if (!confirm('Excluir este evento?')) return;
    try { await api.del('/calendar/' + idEv); await loadGroupEvents(); }
    catch (err) { UI.toast(err.message || 'Falha ao excluir', 'error'); }
  });

  let socket = null;
  function setupRequestSockets() {
    try {
      socket = api.connectSocket();
      if (!socket || !socket.on) return;
      socket.on('group:request', (p) => { if (String(p.groupId) === String(id) && (isAdmin || isOwner)) { UI.toast('Novo pedido de entrada no grupo.'); loadRequests(); } });
      socket.on('group:request:accepted', (p) => { if (String(p.groupId) === String(id)) { UI.toast('Seu pedido foi aceito!'); load(); } });
      socket.on('group:request:denied', (p) => { if (String(p.groupId) === String(id)) { UI.toast('Seu pedido foi recusado.'); } });
    } catch { }
  }

  async function load() {
    try {
      const r = await api.get(`/groups/${id}`);
      group = r.group || r;

      el.title.textContent = group.subject || group.name || 'Grupo';
      el.desc.textContent = group.description || group.objective || '';
      el.counts.textContent = labelCount(group);

      applyRole(r.membership || null);
      toggleButtons(group.privacy || group.visibility, r.membership || null);

      el.lockMsg.style.display = 'none';

      if (isMember) {
        await renderMembers();
        await loadRequests();
        await loadGroupEvents();
      } else {
        el.members.innerHTML = '<p class="muted">Entre no grupo para ver a lista de membros.</p>';
        el.selTransfer.innerHTML = '';
        el.pendingWrap.style.display = 'none';
        el.evGroupWrap.style.display = 'none';
      }

      setEventFormEnabled(isMember);
      if (!socket) setupRequestSockets();

    } catch (e) {
      el.title.textContent = 'Grupo';
      el.desc.textContent = '';
      el.counts.textContent = '';
      el.vis.textContent = 'Privado';
      el.lockMsg.style.display = '';
      el.lockMsg.textContent = 'Grupo privado — solicite entrada para ver conteúdo.';
      el.btnRequest.style.display = '';
      el.btnJoin.style.display = 'none';
      el.btnLeave.style.display = 'none';
      el.btnDelete.style.display = 'none';
      el.ownerTools.style.display = 'none';
      el.btnInvite.style.display = 'none';
      setEventFormEnabled(false);
      el.members.innerHTML = '<p class="muted">Apenas membros aceitos podem ver a lista.</p>';
      el.evGroupWrap.style.display = 'none';
      try {
        const cat = await api.get('/groups/public');
        const g = (cat.groups || []).find(x => (x.id || x.uuid || x._id) === id) || null;
        if (g) {
          group = g;
          el.title.textContent = g.subject || g.name || 'Grupo';
          el.desc.textContent = g.description || g.objective || '';
          el.counts.textContent = labelCount(g);
          el.vis.textContent = (String(g.privacy || g.visibility).toLowerCase().includes('priv')) ? 'Privado' : 'Público';
        }
      } catch { }
    }
  }

  el.btnJoin.onclick = async () => { try { await api.post(`/groups/${id}/join`, {}); UI.toast('Você entrou no grupo.'); await load(); } catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao entrar'); } };
  el.btnRequest.onclick = async () => { try { await api.post(`/groups/${id}/requests`, {}); UI.toast('Pedido enviado ao administrador.'); el.btnRequest.disabled = true; el.btnRequest.textContent = 'Pedido enviado'; } catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao solicitar entrada'); } };
  el.btnLeave.onclick = async () => {
    const ok = (window.UI?.confirm) ? await UI.confirm({ title: 'Sair do grupo', message: 'Tem certeza que deseja sair?' }) : window.confirm('Tem certeza que deseja sair do grupo?');
    if (!ok) return;
    try { await api.del(`/groups/${id}/leave`); UI.toast('Você saiu do grupo.'); Router.go('/my-groups'); }
    catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao sair do grupo'); }
  };
  el.btnDelete.onclick = async () => {
    const ok = (window.UI?.confirm) ? await UI.confirm({ title: 'Excluir grupo', message: 'Esta ação não pode ser desfeita. Continuar?' }) : window.confirm('Excluir grupo? Esta ação não pode ser desfeita.');
    if (!ok) return;
    try { await api.del(`/groups/${id}`); UI.toast('Grupo excluído.'); Router.go('/my-groups'); }
    catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao excluir grupo'); }
  };
  el.members.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-kick]'); if (!btn) return;
    const uid = btn.getAttribute('data-kick');
    const ok = (window.UI?.confirm) ? await UI.confirm({ title: 'Remover membro', message: 'Remover esse membro do grupo?' }) : window.confirm('Remover esse membro do grupo?');
    if (!ok) return;
    try {
      try { await api.del(`/groups/${id}/members/${uid}`); }
      catch { await api.post(`/groups/${id}/kick`, { userId: uid }); }
      UI.toast('Membro removido.');
      await renderMembers();
    } catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao remover membro'); }
  });
  el.btnTransfer.onclick = async () => {
    const uid = el.selTransfer.value; if (!uid) { UI.toast('Selecione um membro para transferir a administração.', 'error'); return; }
    const ok = (window.UI?.confirm) ? await UI.confirm({ title: 'Transferir administração', message: 'Tem certeza que deseja transferir?' }) : window.confirm('Transferir a administração?');
    if (!ok) return;
    try {
      try { await api.post(`/groups/${id}/transfer`, { userId: uid }); }
      catch { await api.put(`/groups/${id}/owner`, { userId: uid }); }
      UI.toast('Administração transferida.'); await renderMembers();
    } catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao transferir administração'); }
  };

  el.btnInvite.onclick = async () => {
    try {
      let res;
      try { res = await api.post(`/groups/${id}/invites`, {}); }
      catch { res = await api.post(`/invites`, { groupId: id }); }
      const token = res?.token || res?.inviteToken || res?.code || res?.invite?.token;
      if (!token) throw new Error('Token de convite não retornado.');
      const link = location.origin + location.pathname + '#/invite?token=' + encodeURIComponent(token);
      el.inviteLink.value = link; el.inviteLink.style.display = ''; el.btnCopy.style.display = '';
      UI.toast('Link de convite gerado!');
    } catch (e) { UI.alert(el.msg, 'error', e.message || 'Falha ao gerar convite'); }
  };
  el.btnCopy.onclick = async () => { try { await navigator.clipboard.writeText(el.inviteLink.value); UI.toast('Copiado!'); } catch { UI.toast('Copie manualmente o link.'); } };

  el.fEvent.onsubmit = async (e) => {
    e.preventDefault();
    const data = UI.formToJSON(el.fEvent);
    const title = String(data.title || '').trim();
    const dateOnly = String(data.date || '').trim();
    if (!title || !dateOnly) { UI.alert(el.evMsg, 'error', 'Preencha título e data.'); return; }
    try {
      await api.post(`/calendar/groups/${id}`, { title, date: dateOnly, allDay: true });
      UI.alert(el.evMsg, 'ok', 'Evento criado!');
      el.fEvent.reset();
      await loadGroupEvents();
    } catch (err) {
      UI.alert(el.evMsg, 'error', err.message || 'Falha ao criar evento');
    }
  };

  await load();
});
