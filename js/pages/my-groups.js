Router.define('/my-groups', async (out) => {
  const me = await api.me();
  if (!me) {
    Router.go('/login');
    return;
  }

  out.innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h2>Meus grupos</h2>
        <a class="btn" href="#/create-group">Criar grupo</a>
      </div>
      <div id="list" style="margin-top:16px"></div> <!-- Aumentei o espaçamento superior -->
      <div id="msg"></div>
    </div>`;

  const list = out.querySelector('#list');
  const msg = out.querySelector('#msg');

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const countOf = (g) =>
    (g?._count && isNum(g._count.members)) ? g._count.members :
      (isNum(g?.memberCount) ? g.memberCount :
        (Array.isArray(g?.members) ? g.members.length : 0));
  const capOf = (g) => isNum(g?.capacity) ? g.capacity : null;
  const labelCount = (cur, cap) => `${cur} ${cur === 1 ? 'membro' : 'membros'}${cap == null ? '' : ' de ' + cap}`;

  async function load() {
    try {
      const r = await api.get('/groups');
      const items = Array.isArray(r) ? r : (r.groups || r.memberships || []);
      const groups = (items || []).map(it => it.group || it).filter(g => g && (g.id || g.uuid || g._id));

      if (!groups.length) {
        list.innerHTML = '<p class="muted">Você ainda não participa de grupos.</p>';
        return;
      }

      list.innerHTML = groups.map(g => {
        const id = g.id || g.uuid || g._id;
        const name = UI.escape(g.subject || g.name || 'Sem nome');
        const desc = UI.escape(g.description || g.objective || '');
        const cur = countOf(g);
        const cap = capOf(g);
        return `
          <div class="item" style="margin-bottom:12px;"> <!-- Aumentei a margem inferior -->
            <div>
              <strong>${name}</strong>
              ${desc ? `<div class="small muted" style="margin-top:4px;">${desc}</div>` : ''}
              <div class="small badge" style="margin-top:4px;">${labelCount(cur, cap)}</div>
            </div>
            <div class="row" style="margin-top:8px;">
              <a class="btn ghost" href="#/group?id=${id}">Abrir</a>
              <button class="btn danger" data-leave="${id}">Sair</button>
            </div>
          </div>`;
      }).join('');
    } catch (e) {
      UI.alert(msg, 'error', e.message || 'Falha ao carregar grupos');
    }
  }

  list.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-leave]');
    if (!btn) return;
    const ok = (window.UI?.confirm)
      ? await UI.confirm({ title: 'Sair do grupo', message: 'Tem certeza que deseja sair?' })
      : window.confirm('Tem certeza que deseja sair do grupo?');
    if (!ok) return;
    try {
      await api.del(`/groups/${btn.getAttribute('data-leave')}/leave`);
      UI.toast('Você saiu do grupo.');
      await load();
    } catch (e) {
      UI.alert(msg, 'error', e.message || 'Falha ao sair do grupo');
    }
  });

  await load();
});
