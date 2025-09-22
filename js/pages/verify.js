Router.define('/verify', async (out) => {
    const qs = new URLSearchParams((location.hash.split('?')[1] || ''));
    const token = (qs.get('token') || '').trim();

    if (!token) {
        out.innerHTML = `
      <div class="card" style="max-width:480px; margin:40px auto">
        <h2>Verificação inválida</h2>
        <p class="muted">Token ausente ou link incorreto.</p>
        <a href="#/login">Ir para login</a>
      </div>`;
        return;
    }

    out.innerHTML = `
    <div class="card" style="max-width:480px; margin:40px auto">
      <h2>Verificando conta...</h2>
      <div id="vMsg" class="muted">Aguarde...</div>
    </div>
  `;

    const msg = out.querySelector('#vMsg');

    try {
        const res = await api.get('/auth/verify?token=' + encodeURIComponent(token));
        UI.alert(msg, 'ok', res?.message || 'Conta confirmada com sucesso!');
        setTimeout(() => Router.go('/login'), 2000);
    } catch (err) {
        UI.alert(msg, 'error', err?.message || 'Token inválido ou expirado.');
    }
});
