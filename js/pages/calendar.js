Router.define('/calendar', async (out) => {
  out.innerHTML = `
    <div class="card" style="max-width:1000px;margin:20px auto">
      <h2>Calendário</h2>

      <div id="monthNav" class="row" style="justify-content:space-between;align-items:center;margin:10px 0">
        <button class="btn ghost" id="prevMonth" aria-label="Mês anterior">◀</button>
        <div id="monthLabel" class="h5"></div>
        <button class="btn ghost" id="nextMonth" aria-label="Próximo mês">▶</button>
      </div>

      <div id="monthGrid" class="calendar-grid" style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px"></div>

      <form id="fCalNew" class="form-grid" style="margin:16px 0">
        <input name="title" class="input" placeholder="Título" required>
        <div class="row" style="gap:8px;align-items:center">
          <label class="small">Dia selecionado
            <input name="day" type="date" class="input">
          </label>
          
          
        </div>
        <input name="location" class="input" placeholder="Local (opcional)">
        <input name="description" class="input" placeholder="Descrição (opcional)">
        <label>Escopo
          <select name="scope" class="input">
            <option value="personal">Pessoal</option>
          </select>
        </label>
        <button class="btn">Adicionar</button>
      </form>

      <div id="calNewMsg"></div>
      <div id="calList"></div>
    </div>`;

  const listEl = out.querySelector('#calList');
  const scopeSel = out.querySelector('select[name="scope"]');
  const fCalNew = out.querySelector('#fCalNew');
  const calNewMsg = out.querySelector('#calNewMsg');
  const monthGrid = out.querySelector('#monthGrid');
  const monthLabel = out.querySelector('#monthLabel');
  const prevBtn = out.querySelector('#prevMonth');
  const nextBtn = out.querySelector('#nextMonth');
  const dayInput = out.querySelector('input[name="day"]');

  let current = new Date();
  current.setDate(1);

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

  function renderMonth() {
    const y = current.getFullYear(), m = current.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const startWeekday = (first.getDay() + 6) % 7;
    const days = last.getDate();
    monthLabel.textContent = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    const cells = [];
    const weekNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    cells.push(...weekNames.map(w => `<div class="small muted" style="text-align:center">${w}</div>`));
    for (let i = 0; i < startWeekday; i++) cells.push(`<div></div>`);
    for (let d = 1; d <= days; d++) {
      const theDate = new Date(y, m, d);
      const value = ymd(theDate);
      const selected = (dayInput && dayInput.value === value) ? 'selected' : '';
      cells.push(`<button type="button" class="btn ${selected}" data-date="${value}" style="padding:8px">${d}</button>`);
    }
    monthGrid.innerHTML = cells.join('');
  }

  if (monthGrid) {
    monthGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-date]'); if (!b) return;
      const value = b.getAttribute('data-date');
      if (dayInput) { dayInput.value = value; }
      monthGrid.querySelectorAll('[data-date]').forEach(el => el.classList.remove('selected'));
      b.classList.add('selected');
    });
  }
  if (prevBtn) prevBtn.onclick = () => { current.setMonth(current.getMonth() - 1); renderMonth(); };
  if (nextBtn) nextBtn.onclick = () => { current.setMonth(current.getMonth() + 1); renderMonth(); };

  async function loadGroupsToScope() {
    try {
      const r = await api.get('/groups');
      const items = r.groups || r.memberships || [];
      items.forEach(it => {
        const g = it.group || it;
        const opt = document.createElement('option');
        opt.value = 'group:' + g.id;
        opt.textContent = 'Grupo: ' + (g.name || g.subject || g.id);
        scopeSel && scopeSel.appendChild(opt);
      });
    } catch (e) { }
  }

  function render(items) {
    const evts = Array.isArray(items) ? items : (items?.events || []) || [];
    if (!listEl) { return; }

    function isAllDay(evt) {
      try {
        const s = new Date(evt.startsAt), e = new Date(evt.endsAt);
        return s.getHours() === 0 && s.getMinutes() === 0 &&
          e.getHours() === 0 && e.getMinutes() === 0 &&
          (e - s) >= 24 * 60 * 60 * 1000;
      } catch { return false; }
    }

    listEl.innerHTML = evts.map(evt => {
      const title = evt.title || '(Sem título)';
      const s = new Date(evt.startsAt);
      const e = new Date(evt.endsAt);

      const when = isAllDay(evt)
        ? s.toLocaleDateString('pt-BR') + ' (dia inteiro)'
        : `${s.toLocaleString('pt-BR')} — ${e.toLocaleString('pt-BR')}`;

      const gName = evt.group ? (evt.group.subject || evt.group.id) :
        (evt.groupId ? evt.groupId : null);
      const scope = gName ? ('Grupo: ' + gName) : 'Pessoal';

      return `<div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <div>
          <strong>${UI.escape(title)}</strong>
          <div class="muted small">${UI.escape(scope)}</div>
        </div>
        <div class="row" style="gap:6px">
          <button class="btn ghost" data-edit data-id="${evt.id}">Editar</button>
          <button class="btn danger" data-del data-id="${evt.id}">Excluir</button>
        </div>
      </div>
      <div class="small">${when}</div>
    </div>`;
    }).join('') || '<div class="muted">Sem eventos.</div>';
  }


  async function load() {
    try { const data = await api.get('/calendar/me'); render(data); }
    catch (e) { if (listEl) listEl.innerHTML = '<div class="error-box">Falha ao carregar eventos.</div>'; }
  }

  if (fCalNew) {
    fCalNew.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const form = new FormData(fCalNew);
        const day = form.get('day') || '';
        const st = (form.get('startTime') || '').trim();
        const et = (form.get('endTime') || '').trim();
        if (!day) {
          UI.alert(calNewMsg, 'error', 'Selecione um dia no calendário.');
          return;
        }
        const [h1, m1] = (st || '09:00').split(':').map(x => parseInt(x, 10));
        const [h2, m2] = (et || '10:00').split(':').map(x => parseInt(x, 10));
        const d1 = new Date(day + 'T00:00:00');
        d1.setHours(h1 || 9, m1 || 0, 0, 0);
        const d2 = new Date(day + 'T00:00:00');
        d2.setHours(h2 || 10, m2 || 0, 0, 0);
        if (d2 <= d1) { d2.setTime(d1.getTime() + 60 * 60 * 1000); }

        const payload = {
          title: String(form.get('title') || ''),
          description: String(form.get('description') || '') || undefined,
          location: String(form.get('location') || '') || undefined,
          startsAt: d1.toISOString(),
          endsAt: d2.toISOString()
        };
        let url = '/calendar/personal';
        const scope = form.get('scope') || 'personal';
        if (String(scope).startsWith('group:')) {
          const gid = String(scope).split(':')[1];
          url = '/calendar/groups/' + gid;
        }
        await api.post(url, payload);
        UI.alert(calNewMsg, 'ok', 'Evento criado');
        fCalNew.reset();
        renderMonth();
        await load();
      } catch (err) { UI.alert(calNewMsg, 'error', err.message || 'Falha ao criar evento'); }
    };
  }

  if (listEl) {
    listEl.addEventListener('click', async (e) => {
      const btnDel = e.target.closest('[data-del]');
      const btnEd = e.target.closest('[data-edit]');
      if (btnDel) {
        const id = btnDel.getAttribute('data-id'); if (!id) return;
        if (!confirm('Excluir este evento?')) return;
        try { await api.del('/calendar/' + id); await load(); }
        catch (err) { UI.toast(err.message || 'Falha ao excluir', 'error'); }
      } else if (btnEd) {
        const id = btnEd.getAttribute('data-id'); if (!id) return;
        const title = prompt('Novo título:');
        if (!title) return;
        try { await api.put('/calendar/' + id, { title }); await load(); }
        catch (err) { UI.toast(err.message || 'Falha ao editar', 'error'); }
      }
    });
  }

  renderMonth();
  await loadGroupsToScope();
  await load();
});

(function () {
  if (document.getElementById('calExtraCSS')) return;
  const css = document.createElement('style'); css.id = 'calExtraCSS';
  css.textContent = '.calendar-grid .day.has-event{ outline:2px solid rgba(149,76,233,.45); box-shadow: inset 0 0 0 2px rgba(149,76,233,.15);}';
  document.head.appendChild(css);
})();