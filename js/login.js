(function () {
  const { api, setSession, session, renderNav } = GW;
  renderNav();
  const $ = (id) => document.getElementById(id);
  if (session() && session().user) { window.location.href = 'index.html'; return; }

  function show(which) {
    const isLogin = which === 'login';
    $('login-form').hidden = !isLogin;
    $('register-form').hidden = isLogin;
    $('tab-login').setAttribute('aria-selected', String(isLogin));
    $('tab-register').setAttribute('aria-selected', String(!isLogin));
  }
  $('tab-login').addEventListener('click', () => show('login'));
  $('tab-register').addEventListener('click', () => show('register'));
  if (location.hash === '#register') show('register');

  async function submit(e, path, body, msgEl, btn) {
    e.preventDefault();
    msgEl.textContent = '';
    msgEl.className = 'msg';
    btn.disabled = true;
    try {
      const data = await api(path, { method: 'POST', body });
      setSession({ token: data.token, user: data.user });
      window.location.href = 'index.html';
    } catch (err) {
      msgEl.textContent = err.message;
      msgEl.className = 'msg error';
      btn.disabled = false;
    }
  }

  $('login-form').addEventListener('submit', (e) =>
    submit(e, '/auth/login', { email: $('l-email').value, password: $('l-pass').value },
      $('login-msg'), e.target.querySelector('button[type=submit]')));

  $('register-form').addEventListener('submit', (e) =>
    submit(e, '/auth/register', {
      name: $('g-name').value, email: $('g-email').value, password: $('g-pass').value,
      city: $('g-city').value, neighborhood: $('g-hood').value, backup_setup: $('g-backup').value,
    }, $('register-msg'), e.target.querySelector('button[type=submit]')));
})();
