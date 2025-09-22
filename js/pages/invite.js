Router.define('/invite', async (out) => {
  const u = await api.me(); if (!u) { Router.go('/login'); return; }
  const token = new URLSearchParams(location.hash.split('?')[1] || '').get('token');
  if (!token) { out.innerHTML = '<div class="card">Convite inválido.</div>'; return; }
  try {
    const info = await api.get('/invites/' + token);
    out.innerHTML = `
      <div class="card">
        <h2>Convite para ${info.group?.subject || '(grupo)'}</h2>
        <p class="small">Capacidade: ${info.group?.capacity ?? '—'} • Membros: ${info.memberCount ?? '—'}</p>
        <button id="accept" class="btn">Aceitar</button>
        <div id="invMsg"></div>
      </div>`;
    document.getElementById('accept').onclick = async () => {
      const msg = document.getElementById('invMsg');
      try { await api.post('/invites/' + token + '/accept', {}); UI.alert(msg, 'ok', 'Você entrou no grupo!'); } catch (err) { UI.alert(msg, 'error', err.message); }
    };
  } catch (e) {
    out.innerHTML = '<div class="card">Convite inválido ou expirado.</div>';
  }
});
