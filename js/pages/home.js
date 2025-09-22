Router.define('/home', async (out) => {
  const me = await api.me();
  const nm = me && me.fullName ? me.fullName : '';
  out.innerHTML = `
    <h1 class="title">Bem-vindo(a) ao Connexa <span>${UI.escape(nm || '')}</span></h1>

    <section class="card">
      <div class="hero">
        <div class="hero-left">
          <h2>Bem-vindo à Connexa 👋</h2>
          <p class="muted">Organize-se com grupos, converse em tempo real e agende eventos.</p>
          <div class="row btn-group">
            <a class="btn" href="#/groups">Explorar grupos</a>
            <a class="btn ghost" href="#/my-groups">Meus grupos</a>
          </div>
        </div>
      </div>
    </section>

    <div class="feature-grid">
      <div class="card">
        <h3>Calendário unificado</h3>
        <p>Crie eventos pessoais ou de grupo, de forma simples (dia inteiro).</p>
      </div>
      <div class="card">
        <h3>Chat instantâneo</h3>
        <p>Chat geral e de grupo, estilo dock no canto inferior.</p>
      </div>
      <div class="card">
        <h3>Controle de grupos</h3>
        <p>Crie, pesquise, entre, saia e (se owner) exclua grupos.</p>
      </div>
    </div>
  `;
});
