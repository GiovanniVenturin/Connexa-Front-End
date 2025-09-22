(function () {
  let rawHost = (typeof window !== 'undefined' && window.BACKEND_URL && String(window.BACKEND_URL)) || 'http://localhost:3000';
  function hostClean(h) { return String(h || '').replace(/\/+$/, ''); }
  function makeBase(h) { return hostClean(h) + '/api'; }

  let host = hostClean(rawHost);
  let API_BASE = makeBase(host);

  function setBaseUrl(newUrl) {
    host = hostClean(newUrl);
    API_BASE = makeBase(host);
  }

  function getToken() { try { return localStorage.getItem('token') || null; } catch { return null; } }
  function setToken(tok) { try { tok ? localStorage.setItem('token', tok) : localStorage.removeItem('token'); } catch { } }
  function clearToken() { setToken(null); }

  function isFormBody(data) {
    return (typeof FormData !== 'undefined' && data instanceof FormData) ||
      (typeof Blob !== 'undefined' && data instanceof Blob);
  }

  function buildHeaders(data) {
    const h = {};
    if (data !== undefined && data !== null && !isFormBody(data)) h['Content-Type'] = 'application/json';
    const t = getToken(); if (t) h['Authorization'] = 'Bearer ' + t;
    return h;
  }

  async function req(method, url, data) {
    const init = { method, headers: buildHeaders(data), credentials: 'include', mode: 'cors' };
    if (data !== undefined && data !== null) init.body = isFormBody(data) ? data : JSON.stringify(data);

    const res = await fetch(API_BASE + url, init);
    let body = null;
    const text = await res.text().catch(() => '');
    if (text) { try { body = JSON.parse(text); } catch { body = { raw: text }; } }

    if (!res.ok) {
      const msg = (body && (body.message || body.error)) || (res.status + ' ' + res.statusText) || 'Falha na requisição';
      throw new Error(msg);
    }
    return body || {};
  }

  const get = (u) => req('GET', u);
  const post = (u, d) => req('POST', u, d);
  const put = (u, d) => req('PUT', u, d);
  const del = (u, d) => req('DELETE', u, d);

  async function me() {
    try {
      const r = await get('/auth/me');
      return r && (r.user || (r.id || r.email ? r : null)) || null;
    } catch { return null; }
  }

  function connectSocket() {
    if (typeof window === 'undefined' || typeof window.io === 'undefined') {
      return { on() { }, off() { }, emit() { }, close() { }, connected: false };
    }
    const token = getToken();
    const opts = {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: token ? { token: 'Bearer ' + token } : undefined,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 500
    };
    try { return window.io(host, opts); }
    catch { return { on() { }, off() { }, emit() { }, close() { }, connected: false }; }
  }


  window.api = {
    get, post, put, del,
    me, connectSocket,
    setToken, getToken, clearToken,
    __HOST: host, __API_BASE: API_BASE, setBaseUrl
  };
})();
