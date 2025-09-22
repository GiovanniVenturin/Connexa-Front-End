Router.define('/profile', async (out) => {
  const u = await api.me();
  if (!u) { Router.go('/login'); return; }

  const courses = (window.COURSES && window.COURSES.length) ? window.COURSES : [
    'Administração', 'Direito', 'Engenharia', 'Medicina', 'Odontologia', 'Psicologia', 'Sistemas de Informação'
  ];

  out.innerHTML = `
    <div class="card" style="max-width:720px;margin:20px auto">
      <h2>Meu perfil</h2>
      <form id="fProf" class="form-grid">
        <label>Nome completo<input name="fullName" class="input" value="${UI.escape(u.fullName || '')}"></label>
        <label>Curso
          <select name="course" class="input">
            ${courses.map(c => `<option value="${UI.escape(c)}" ${u.course === c ? 'selected' : ''}>${UI.escape(c)}</option>`).join('')}
          </select>
        </label>
        <label>Semestre
          <select name="semester" class="input">${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}" ${u.semester == n ? 'selected' : ''}>${n}</option>`).join('')}</select>
        </label>
        <label>E-mail<input name="email" type="email" class="input" value="${UI.escape(u.email || '')}" disabled></label>
        <div class="row"><button class="btn">Salvar</button><div id="pMsg"></div></div>
      </form>

      <div class="divider" style="margin-top: 40px;"></div>

      <!-- Seção de alterar senha movida para mais abaixo -->
      <div style="margin-top: 40px;">
        <button class="btn ghost" id="btnShowPwd">Alterar senha</button>
        <form id="fPwd" class="form-grid" style="display:none; margin-top:10px;">
          <input name="oldPassword" type="password" class="input" placeholder="Senha atual">
          <input name="newPassword" type="password" class="input" placeholder="Nova senha">
          <input name="confirmPassword" type="password" class="input" placeholder="Confirmar nova senha">
          <button class="btn">Confirmar alteração</button>
          <div id="pwdMsg"></div>
        </form>
      </div>

      <div class="divider" style="margin-top: 40px;"></div>

      <!-- Seção de excluir conta movida para mais abaixo -->
      <div style="margin-top: 40px;">
        <button class="btn danger" id="btnShowDelete">Excluir conta</button>
        <form id="fDel" class="form-grid" style="display:none; margin-top:10px;">
          <input name="password" type="password" class="input" placeholder="Confirme sua senha para excluir">
          <button class="btn danger">Excluir definitivamente</button>
          <div id="delMsg" class="small"></div>
        </form>
      </div>
    </div>`;

  out.querySelector('#fProf').onsubmit = async (e) => {
    e.preventDefault();
    const msg = out.querySelector('#pMsg');
    try {
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      await api.put('/auth/me', { fullName: data.fullName, course: data.course, semester: Number(data.semester) });
      UI.alert(msg, 'ok', 'Perfil atualizado.');
    } catch (err) { UI.alert(msg, 'error', err.message || 'Falha ao salvar'); }
  };

  const btnPwd = out.querySelector('#btnShowPwd');
  const fPwd = out.querySelector('#fPwd');
  btnPwd.onclick = () => { fPwd.style.display = (fPwd.style.display === 'none' || !fPwd.style.display) ? 'grid' : 'none'; };

  fPwd.onsubmit = async (e) => {
    e.preventDefault();
    const msg = out.querySelector('#pwdMsg');
    try {
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      if (data.newPassword !== data.confirmPassword) {
        UI.alert(msg, 'error', 'Senhas não conferem.'); return;
      }
      await api.put('/auth/password', { currentPassword: data.oldPassword, password: data.newPassword, confirmPassword: data.confirmPassword });
      UI.alert(msg, 'ok', 'Senha alterada com sucesso.');
      e.target.reset();
      fPwd.style.display = 'none';
    } catch (err) {
      UI.alert(msg, 'error', err.message || 'Falha ao alterar senha');
    }
  };

  const btnDel = out.querySelector('#btnShowDelete');
  const fDel = out.querySelector('#fDel');
  btnDel.onclick = () => { fDel.style.display = (fDel.style.display === 'none' || !fDel.style.display) ? 'grid' : 'none'; };

  fDel.onsubmit = async (e) => {
    e.preventDefault();
    const msg = out.querySelector('#delMsg');
    try {
      const fd = new FormData(e.target);
      const pass = fd.get('password') || '';
      if (!pass) {
        UI.alert(msg, 'error', 'Informe sua senha.');
        return;
      }
      const email = (u && u.email) || '';
      await api.post('/auth/login', { email, password: pass });
      if (!(await UI.confirm({ title: 'Excluir conta', message: 'Tem certeza? Esta ação não pode ser desfeita.' }))) return;
      await api.del('/auth/me', { password: pass });
      localStorage.removeItem('token');
      Router.go('/home');
    } catch (err) {
      UI.alert(msg, 'error', err.message || 'Falha ao excluir conta');
    }
  };
});
