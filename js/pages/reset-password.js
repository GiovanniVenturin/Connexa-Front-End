Router.define('/reset-password', (out) => {
  const qs = new URLSearchParams((location.hash.split('?')[1] || ''));
  const token = (qs.get('token') || '').trim();

  if (!token) {
    out.innerHTML = `
      <div class="card" style="max-width:480px; margin:40px auto">
        <h2>Link inválido</h2>
        <p class="muted">Token ausente ou link incorreto.</p>
        <div class="row" style="justify-content:space-between">
          <a href="#/forgot">Pedir novo link</a>
        </div>
      </div>`;
    return;
  }

  out.innerHTML = `
    <div class="card" style="max-width:480px; margin:40px auto">
      <h2>Definir nova senha</h2>
      <form id="fReset" class="form-grid">
        <input type="password" name="password" class="input" placeholder="Nova senha" minlength="6" required>
        <input type="password" name="confirm" class="input" placeholder="Confirmar senha" minlength="6" required>
        <button class="btn" id="btnReset">Redefinir senha</button>
      </form>
      <div id="rMsg"></div>
      <div class="row" style="justify-content:space-between">
        <a href="#/login">Ir para login</a>
      </div>
    </div>
  `;

  const form = out.querySelector('#fReset');
  const msg = out.querySelector('#rMsg');
  const btn = out.querySelector('#btnReset');

  function showFieldErrors(errors) {
    if (!errors || typeof errors !== 'object') return false;
    const first = Object.values(errors)[0];
    UI.alert(msg, 'error', String(first || 'Dados inválidos'));
    return true;
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const pass = String(fd.get('password') || '').trim();
    const conf = String(fd.get('confirm') || '').trim();

    if (!pass || !conf) { UI.alert(msg, 'error', 'Preencha todos os campos.'); return; }
    if (pass.length < 6) { UI.alert(msg, 'error', 'A senha deve ter pelo menos 6 caracteres.'); return; }
    if (pass !== conf) { UI.alert(msg, 'error', 'As senhas não coincidem.'); return; }

    btn.disabled = true;
    btn.textContent = 'Enviando...';
    UI.alert(msg, 'info', 'Processando...');

    try {
      await api.post('/auth/reset-password', {
        token,
        password: pass,
        confirmPassword: conf
      });

      UI.alert(msg, 'ok', 'Senha redefinida com sucesso. Você já pode fazer login.');
      setTimeout(() => Router.go('/login'), 1200);
    } catch (err) {
      const serverMsg = err?.message || err?.response?.message;
      const serverErrors = err?.errors || err?.response?.errors;
      if (!showFieldErrors(serverErrors)) {
        UI.alert(msg, 'error', serverMsg || 'Dados inválidos');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Redefinir senha';
    }
  };
});

Router.define('/reset-password/:token', (out, params) => {
  const token = (params?.token || '').trim();
  location.hash = `#/reset-password?token=${encodeURIComponent(token)}`;
});
