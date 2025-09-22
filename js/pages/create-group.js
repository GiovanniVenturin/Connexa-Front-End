Router.define('/create-group', async (out) => {
  const u = await api.me(); if (!u) { Router.go('/login'); return; }

  out.innerHTML = `
    <div class="card" style="max-width:720px;margin:20px auto">
      <h2>Novo grupo</h2>
      <form id="fNew" class="form-grid">
        <label>
          Assunto (nome do grupo)
          <input class="input" name="subject" placeholder="Ex.: Grupo de estudos" required>
        </label>

        <label>
          Descrição
          <textarea class="input" name="description" rows="3" placeholder="Objetivo do grupo (opcional)"></textarea>
        </label>

        <label>
          Modalidade
          <select class="input" name="modality" required>
            <option value="">Selecionar…</option>
            <option value="presencial">Presencial</option>
            <option value="online">Online</option>
            <option value="hibrido">Híbrido</option>
          </select>
        </label>

        <label>
          Local (se presencial)
          <input class="input" name="location" placeholder="Ex.: Sala 12, Bloco B">
        </label>

        <label>
          Privacidade
          <select class="input" name="privacy" required>
            <option value="public">Público</option>
            <option value="private">Privado</option>
          </select>
        </label>

        <label>
          Quantidade máxima (obrigatório)
          <input type="number" min="1" step="1" name="capacity" class="input" placeholder="Ex.: 10" required>
        </label>

        <div class="row">
          <button class="btn">Criar</button>
          <a class="btn ghost" href="#/my-groups">Cancelar</a>
        </div>
      </form>

      <div id="newMsg"></div>
    </div>`;

  const form = out.querySelector('#fNew');
  const msg = out.querySelector('#newMsg');

  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const raw = UI.formToJSON(form);
      const data = {
        subject: String(raw.subject || '').trim(),
        description: String(raw.description || '').trim(),
        modality: String(raw.modality || '').trim(),
        location: String(raw.location || '').trim(),
        privacy: String(raw.privacy || '').trim(),
        capacity: Math.max(1, parseInt(raw.capacity, 10) || 1)
      };

      const res = await api.post('/groups', data);
      const gid = res?.group?.id || res?.id;
      if (!gid) {
        UI.alert(msg, 'error', 'Grupo criado, mas o backend não retornou o ID. Abra em "Meus grupos".');
        return;
      }
      Router.go('/group?id=' + gid);
    } catch (err) {
      UI.alert(msg, 'error', err.message || 'Falha ao criar grupo');
    }
  };
});
