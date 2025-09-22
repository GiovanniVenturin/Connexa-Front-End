try { document.documentElement.classList.add('dark'); } catch { };

(async function () {
  UI.ensureTheme();
  const outlet = document.getElementById('outlet');
  Router.init(outlet);
  ChatUI.mount();

  async function refreshAuth() {
    const u = await api.me();
    const authLinks = document.getElementById('authLinks');
    const userMenu = document.getElementById('userMenu');
    const userName = document.getElementById('userName');
    if (u) {
      authLinks.classList.add('hidden');
      userMenu.classList.remove('hidden');
      userName.textContent = u.fullName || u.email;
      ChatUI.setUser(u);
    } else {
      authLinks.classList.remove('hidden');
      userMenu.classList.add('hidden');
      ChatUI.setUser(null);
    }
  }
  await refreshAuth();

  document.getElementById('logoutBtn').onclick = async () => {
    try { await api.post('/auth/logout', {}); } catch { }
    localStorage.removeItem('token');
    location.hash = '/login';
    setTimeout(() => location.reload(), 200);
  };

  window.__refreshAuth = refreshAuth;
})();
