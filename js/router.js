(function () {
  const routes = new Map();
  let outlet = null;
  let inited = false;

  function normalizeHash(h) {
    h = String(h || location.hash || '').replace(/^#/, '');
    if (!h) return '/login';
    if (h[0] !== '/') h = '/' + h;
    return h;
  }

  function getPathAndQuery() {
    const h = normalizeHash();
    const [path, qs = ""] = h.split('?');
    return { path, qs };
  }

  async function loadView(path) {
    if (!outlet) {
      outlet = document.getElementById('outlet');
      if (!outlet) throw new Error('Elemento #outlet não encontrado');
    }
    const clean = path.split('?')[0];
    const url = 'views' + clean + '.html';
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const html = await res.text();
        outlet.innerHTML = html || '';
        return;
      }
    } catch { }
    outlet.innerHTML = '';
  }

  function define(path, render) {
    if (!path || typeof render !== 'function') return;
    routes.set(path, render);
  }

  async function resolve() {
    try {
      const { path } = getPathAndQuery();
      const render = routes.get(path) || routes.get('/404');
      await loadView(path);
      if (typeof render === 'function') {
        render(document.getElementById('outlet'));
      } else if (routes.has('/404')) {
        routes.get('/404')(document.getElementById('outlet'));
      } else {
        outlet.innerHTML = '<div class="card"><h2>Página não encontrada</h2></div>';
      }
    } catch (err) {
      try { UI.toast(err.message || 'Falha ao resolver rota', 'error'); } catch { }
      if (outlet) outlet.innerHTML = '<div class="card"><h2>Erro ao carregar</h2></div>';
    }
  }

  function init(el) {
    if (inited) return;
    outlet = el || document.getElementById('outlet');
    if (!outlet) throw new Error('Elemento #outlet não encontrado');
    addEventListener('hashchange', resolve);
    inited = true;
    resolve();
  }

  function go(path) {
    path = String(path || '').replace(/^#*/, '');
    if (path[0] !== '/') path = '/' + path;
    location.hash = path;
  }

  window.Router = { define, init, go };
})();
