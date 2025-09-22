Router.define('/login', (out) => {
  out.innerHTML = `
    <div class="card" style="max-width:480px; margin:40px auto">
      <h2>Entrar</h2>
      <form id="fLogin" class="form-grid">
        <input name="email" type="email" placeholder="E-mail" class="input" required>
        <input name="password" type="password" placeholder="Senha" class="input" required>
        <button class="btn">Entrar</button>
      </form>
      <div id="loginMsg"></div>
      
      <div id="loginMsg"></div>
      <div style="margin-top:10px">
        <div class="small" style="margin-top:6px"><a href="#/forgot">Esqueci a senha</a></div>
        <div class="small">Não tem conta? <a href="#/register"><strong>Cadastre agora</strong></a></div>
      </div>
    </div>`;
  const form = out.querySelector('#fLogin');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = out.querySelector('#loginMsg');
    try {
      const r = await api.post('/auth/login', UI.formToJSON(form)); if (r && r.token) { localStorage.token = r.token; }
      if (r?.token) { localStorage.token = r.token; }
      if (r?.token) { localStorage.token = r.token; }
      await window.__refreshAuth();
      Router.go('/home');
    } catch (err) { UI.alert(msg, 'error', err.message || 'Falha ao autenticar'); }
  };
});

Router.define('/register', (out) => {
  out.innerHTML = `
    <div class="card" style="max-width:580px; margin:40px auto">
      <h2>Criar conta</h2>
      <form id="fReg" class="form-grid">
        <input name="fullName" placeholder="Nome completo" class="input" required>
        <select name="course" class="input" required><option value="" disabled selected>Selecione o curso</option></select>
        <select name="semester" class="input" required><option value="" disabled selected>Selecione o semestre</option></select>
        <input name="email" type="email" placeholder="E-mail" class="input" required>
        <input name="password" type="password" placeholder="Senha (mín. 8)" class="input" required>
        <input name="confirmPassword" type="password" placeholder="Confirmar senha" class="input" required>
        <button class="btn">Cadastrar</button>
      </form>
      <div id="regMsg"></div>
      
      <div id="loginMsg"></div>
      <div style="margin-top:10px">
        <div class="small" style="margin-top:6px"><a href="#/forgot">Esqueci a senha</a></div>
        <div class="small">Não tem conta? <a href="#/register"><strong>Cadastre agora</strong></a></div>
      </div>
    </div>`;

  const sel = out.querySelector('select[name="course"]');
  window.COURSES.forEach(c => {
    const o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
  });

  const s2 = out.querySelector('select[name="semester"]');
  for (let i = 1; i <= 10; i++) { const o = document.createElement('option'); o.value = i; o.textContent = i; s2.appendChild(o); }
  out.querySelector('#fReg').onsubmit = async (e) => {
    e.preventDefault();
    const msg = out.querySelector('#regMsg');
    try {
      await api.post('/auth/register', UI.formToJSON(e.target));
      UI.alert(msg, 'ok', 'Cadastro realizado! Confirme seu e-mail para ativar a conta.');
      setTimeout(() => Router.go('/login'), 800);
    } catch (err) { UI.alert(msg, 'error', err.message || 'Falha ao autenticar'); }
  };
});

Router.define('/forgot', async (out) => {
  out.innerHTML = `<div class="card">
      <h2>Recuperar senha</h2>
      <form id="fForgot" class="form-grid">
        <input name="email" type="email" class="input" placeholder="Seu e-mail" required>
        <button class="btn">Enviar link</button>
        <div id="msg"></div>
      </form>
    </div>`;
  const f = out.querySelector('#fForgot'); const msg = out.querySelector('#msg');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const email = (new FormData(f).get('email') || '').trim();
    try { await api.post('/auth/forgot-password', { email }); UI.alert(msg, 'ok', 'Enviamos as instruções (se o e-mail existir).'); }
    catch (err) { UI.alert(msg, 'error', err.message || 'Falha ao solicitar recuperação'); }
  };
});
