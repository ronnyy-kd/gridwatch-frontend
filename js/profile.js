(function () {
  const { api, session, setSession, renderNav, toast } = GW;
  renderNav();
  const $ = (id) => document.getElementById(id);
  const s = session();
  if (!s || !s.user) { window.location.href = 'login.html'; return; }

  function fill(u) {
    $('p-email').textContent = 'Signed in as ' + u.email + (u.role === 'admin' ? ' (admin)' : '');
    $('p-name').value = u.name || '';
    $('p-city').value = u.city || '';
    $('p-hood').value = u.neighborhood || '';
    $('p-backup').value = u.backup_setup || 'none';
  }

  api('/auth/me').then(fill).catch((e) => {
    if (!session()) { window.location.href = 'login.html'; return; }
    $('p-msg').textContent = e.message; $('p-msg').className = 'msg error';
  });

  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('p-msg');
    msg.textContent = ''; msg.className = 'msg';
    const body = {
      name: $('p-name').value, city: $('p-city').value,
      neighborhood: $('p-hood').value, backup_setup: $('p-backup').value,
    };
    if ($('p-pass').value) body.password = $('p-pass').value;
    try {
      const u = await api('/auth/me', { method: 'PUT', body });
      setSession({ token: s.token, user: u });
      $('p-pass').value = '';
      fill(u);
      toast('Profile saved');
    } catch (err) {
      msg.textContent = err.message; msg.className = 'msg error';
    }
  });
})();
