// Shared helpers used by every page: API calls, login session, nav bar, small utilities.
(function () {
  const BASE = window.GW_API_BASE;
  const KEY = 'gw_session';

  function session() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
  }
  function setSession(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
  function clearSession() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

  async function api(path, opts = {}) {
    const s = session();
    const headers = { 'Content-Type': 'application/json' };
    if (s && s.token) headers.Authorization = 'Bearer ' + s.token;
    let res;
    try {
      res = await fetch(BASE + path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
    } catch {
      throw new Error('Cannot reach the server. Check your connection and try again. The free server can take up to a minute to wake up.');
    }
    let data = null;
    try { data = await res.json(); } catch { /* no body */ }
    if (res.status === 401 && s) clearSession();
    if (!res.ok) throw new Error((data && data.error) || 'Something went wrong. Please try again.');
    return data;
  }

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function timeAgo(iso) {
    const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (secs < 60) return 'just now';
    const mins = Math.floor(secs / 60);
    if (mins < 60) return mins + ' min ago';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    const days = Math.floor(hrs / 24);
    return days + (days === 1 ? ' day ago' : ' days ago');
  }

  function fmtDate(iso) {
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function statusClass(status) {
    return status === 'Power On' ? 'on' : status === 'Outage' ? 'out' : 'low';
  }

  let toastTimer;
  function toast(text) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3000);
  }

  function logout() { clearSession(); window.location.href = 'index.html'; }

  function renderNav() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const s = session();
    const page = location.pathname.split('/').pop() || 'index.html';
    const link = (href, label) =>
      `<a href="${href}"${page === href ? ' aria-current="page"' : ''}>${label}</a>`;
    let html = link('index.html', 'Power feed') + link('tips.html', 'Safety tips');
    if (s && s.user) {
      if (s.user.role === 'admin') html += link('admin.html', 'Admin');
      html += link('profile.html', 'My profile') + '<button type="button" id="logout-btn">Log out</button>';
    } else {
      html += link('login.html', 'Log in or sign up');
    }
    nav.innerHTML = html;
    const btn = document.getElementById('logout-btn');
    if (btn) btn.addEventListener('click', logout);
  }

  window.GW = { api, session, setSession, clearSession, esc, timeAgo, fmtDate, statusClass, toast, renderNav, logout };
})();
