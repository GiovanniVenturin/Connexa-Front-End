Router.define('/groups', async (out) => {
  const me = await api.me(); if (!me) { Router.go('/login'); return; }

  out.innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h2>Explorar grupos</h2>
        <a class="btn" href="#/create-group">Criar grupo</a>
      </div>
      <form id="fSearch" class="form-grid" style="margin-top:8px">
        <input name="q" class="input" placeholder="Buscar por nome/assunto...">
        <div class="row">
          <button class="btn">Procurar</button>
          <span id="sCount" class="small right"></span>
        </div>
      </form>
      <div id="warn" class="small muted" style="margin:6px 0 0 2px"></div>
      <div class="list" id="exploreList" style="margin-top:6px"></div>
    </div>`;

  const list = out.querySelector('#exploreList');
  const sCount = out.querySelector('#sCount');
  const warn = out.querySelector('#warn');

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const countOf = (g) =>
    (g?._count && isNum(g._count.members)) ? g._count.members :
      (isNum(g?.memberCount) ? g.memberCount :
        (Array.isArray(g?.members) ? g.members.length : 0));
  const capOf = (g) => isNum(g?.capacity) ? g.capacity : null;
  const labelCount = (cur, cap) => `${cur} ${cur === 1 ? 'membro' : 'membros'}${cap == null ? '' : ' de ' + cap}`;

  async function fetchAll() {
    let catalog = [], source = 'public';
    try {
      const r = await api.get('/groups/public');
      catalog = (r.groups || r.items || r) || [];
      if (!Array.isArray(catalog)) catalog = [];
    } catch {
      source = 'mine';
      try {
        const r = await api.get('/groups');
        catalog = (r.groups || r.memberships || r) || [];
        if (Array.isArray(catalog)) catalog = catalog.map(it => it.group || it);
        else catalog = [];
      } catch { catalog = []; }
    }

    let mySet = new Set();
    try {
      const rMine = await api.get('/groups');
      const mine = (rMine.groups || rMine.memberships || rMine) || [];
      (Array.isArray(mine) ? mine : []).forEach(it => {
        const g = it.group || it;
        const gid = g.id || g.uuid || g._id;
        if (gid) mySet.add(String(gid));
      });
    } catch { }

    return { catalog, source, mySet };
  }

  async function load() {
    const q = (out.querySelector('input[name="q"]').value || '').toLowerCase().trim();
    const { catalog, source, mySet } = await fetchAll();

    warn.textContent = (source === 'mine')
      ? 'Obs.: o backend não expôs /groups/public. Mostrando apenas grupos que você já participa.'
      : '';

    const items = (catalog || [])
      .map(it => it.group || it)
      .filter(g => !!(g && (g.id || g.uuid || g._id)))
      .filter(g => ((g.subject || g.name || '').toLowerCase().includes(q)));

    sCount.textContent = `${items.length} resultado(s)`;
    list.innerHTML = items.length ? '' : '<p class="muted">Nenhum grupo encontrado.</p>';

    items.forEach(g => {
      const id = g.id || g.uuid || g._id;
      const name = UI.escape(g.subject || g.name || 'Sem nome');
      const desc = UI.escape(g.description || g.objective || '');
      const cur = countOf(g);
      const cap = capOf(g);
      const privacy = (g.privacy || g.visibility || '').toLowerCase();
      const isPrivate = privacy === 'private' || privacy === 'privado';
      const isMember = mySet.has(String(id));

      let actions = '';
      if (isMember) {
        actions = `
          <a class="btn ghost" href="#/group?id=${id}">Abrir</a>
          <button class="btn danger" data-leave="${id}">Sair</button>`;
      } else if (isPrivate) {
        actions = `
          <button class="btn" data-request="${id}">Pedir para entrar</button>`;
      } else {
        actions = `
          <a class="btn ghost" href="#/group?id=${id}">Abrir</a>
          <button class="btn" data-join="${id}">Entrar</button>`;
      }

      const row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = `
        <div>
          <strong>${name}</strong>
          ${desc ? `<div class="muted">${desc}</div>` : ''}
          <div class="small badge">${labelCount(cur, cap)}</div>
          <div class="small ${isPrivate ? 'badge' : 'muted'}" style="margin-top:4px">${isPrivate ? 'Privado' : 'Público'}</div>
        </div>
        <div class="row">${actions}</div>`;
      list.appendChild(row);
    });
  }

  out.querySelector('#fSearch').onsubmit = (e) => { e.preventDefault(); load(); };

  list.addEventListener('click', async (ev) => {
    const j = ev.target.closest('[data-join]');
    const r = ev.target.closest('[data-request]');
    const l = ev.target.closest('[data-leave]');
    try {
      if (j) {
        const id = j.getAttribute('data-join');
        await api.post(`/groups/${id}/join`, {});
        UI.toast('Você entrou no grupo.');
        await load();
      }
      if (r) {
        const id = r.getAttribute('data-request');
        await api.post(`/groups/${id}/requests`, {});
        UI.toast('Pedido enviado ao administrador.');
        await load();
      }
      if (l) {
        const id = l.getAttribute('data-leave');
        const ok = (window.UI?.confirm)
          ? await UI.confirm({ title: 'Sair do grupo', message: 'Tem certeza que deseja sair?' })
          : window.confirm('Tem certeza que deseja sair do grupo?');
        if (!ok) return;
        await api.del(`/groups/${id}/leave`);
        UI.toast('Você saiu do grupo.');
        await load();
      }
    } catch (e) {
      UI.toast(e.message || 'Falha', 'error');
    }
  });

  await load();
});