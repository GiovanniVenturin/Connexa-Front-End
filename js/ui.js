
(function () {
  window.UI = window.UI || {};
  UI.toast = function (msg, type = 'info', ms = 4000) {
    const host = document.createElement('div'); host.className = 'toast';
    const box = document.createElement('div');
    box.className = (type === 'error' ? 'error-box' : type === 'ok' ? 'ok-box' : 'info-box');
    box.textContent = String(msg || '');
    host.appendChild(box);
    document.body.appendChild(host);
    setTimeout(() => host.remove(), ms);
  };
  UI.escape = UI.escape || function (s) { s = (s === undefined || s === null) ? '' : String(s); return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  UI.alert = function (container, type = 'info', msg = '') {
    const box = document.createElement('div');
    box.className = (type === 'error' ? 'error-box' : type === 'ok' ? 'ok-box' : 'info-box');
    box.textContent = String(msg || '');
    if (container) container.innerHTML = '';
    (container || document.body).appendChild(box);
  };
  UI.formToJSON = function (form) {
    const d = {}; new FormData(form).forEach((v, k) => d[k] = v); return d;
  };
  function setTheme(v) {
    document.documentElement.setAttribute('data-theme', v); document.documentElement.classList.toggle('dark', v === 'dark');
    localStorage.setItem('theme', v);
  }
  function toggleTheme() {
    const cur = localStorage.getItem('theme') || 'dark';
    setTheme(cur === 'light' ? 'dark' : 'light');
  }
  UI.ensureTheme = function () {
    setTheme(localStorage.getItem('theme') || 'dark');
    const btn = document.getElementById('themeBtn');
    if (btn) btn.onclick = toggleTheme;
  };
})();

window.addEventListener('error', (e) => {
  try { UI.toast(e.message || 'Erro inesperado', 'error', 4200); } catch { }
});
window.addEventListener('unhandledrejection', (e) => {
  try { UI.toast((e.reason && (e.reason.message || e.reason)) || 'Erro inesperado', 'error', 4200); } catch { }
});

UI.mountCarousel = function (elOrId, slides) {
  const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
  if (!el) return;
  slides = slides && slides.length ? slides : [
    { title: 'Conecte-se', desc: 'Encontre grupos da sua turma e colabore.' },
    { title: 'Converse', desc: 'Chat por grupo com histórico salvo.' },
    { title: 'Organize', desc: 'Calendário e eventos do seu grupo.' }
  ];
  const wrap = document.createElement('div'); wrap.className = 'card';
  const t = document.createElement('div'); let i = 0;
  function render() {
    const s = slides[i % slides.length];
    t.innerHTML = `<h3>${s.title}</h3><p class="muted">${s.desc}</p>`;
  }
  wrap.appendChild(t); el.appendChild(wrap); render();
  setInterval(() => { i++; render(); }, 3500);
};

UI.modal = function (html) {
  const wrap = document.createElement('div');
  wrap.style.position = 'fixed'; wrap.style.inset = '0'; wrap.style.background = 'rgba(0,0,0,.5)';
  wrap.style.display = 'flex'; wrap.style.alignItems = 'center'; wrap.style.justifyContent = 'center'; wrap.style.zIndex = '9999';
  wrap.innerHTML = `<div class="card" style="min-width:320px; max-width:520px">${html}</div>`;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
  return wrap;
};
UI.confirm = function ({ title = 'Confirmação', message = 'Tem certeza?', okText = 'Confirmar', cancelText = 'Cancelar' } = {}) {
  return new Promise((resolve) => {
    const md = UI.modal(`<h3 style="margin-top:0">${UI.escape(title)}</h3><p class="small">${UI.escape(message)}</p>
      <div class="row" style="justify-content:flex-end">
        <button class="btn ghost" id="__c">${UI.escape(cancelText)}</button>
        <button class="btn danger" id="__o">${UI.escape(okText)}</button>
      </div>`);
    md.querySelector('#__c').onclick = () => { md.remove(); resolve(false); };
    md.querySelector('#__o').onclick = () => { md.remove(); resolve(true); };
  });
};
