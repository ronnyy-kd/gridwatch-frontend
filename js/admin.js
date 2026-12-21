(function () {
  const { api, session, esc, timeAgo, statusClass, toast, renderNav } = GW;
  renderNav();
  const $ = (id) => document.getElementById(id);
  const s = session();
  if (!s || !s.user || s.user.role !== 'admin') {
    document.querySelector('main').innerHTML =
      '<h1>Admins only</h1><p>This page is for GridWatch administrators. <a href="login.html">Log in with an admin account</a> or <a href="index.html">go back to the feed</a>.</p>';
    return;
  }

  let advisories = [];
  let tips = [];

  async function loadMetrics() {
    try {
      const m = await api('/admin/metrics');
      const items = [
        [m.total_reports, 'Total reports'],
        [m.active_outage_areas, 'Areas with an active outage'],
        [m.registered_users, 'Registered users'],
        [m.advisories_published, 'Advisories published'],
      ];
      $('metrics').innerHTML = items.map(([n, l]) => `<div class="card metric"><strong>${n}</strong><span>${l}</span></div>`).join('');
    } catch (e) { $('metrics').innerHTML = `<p class="msg error">${esc(e.message)}</p>`; }
  }

  async function loadReports() {
    try {
      const rows = await api('/reports');
      if (!rows.length) { $('admin-reports').innerHTML = '<p class="empty">No reports yet.</p>'; return; }
      $('admin-reports').innerHTML = rows.map((r) => `
        <div class="card admin-item" data-id="${r.id}">
          <div class="grow">
            <strong>${esc(r.area)}</strong> <span class="pill ${statusClass(r.status)}">${esc(r.status)}</span>
            ${r.verified ? '<span class="verified">Verified</span>' : ''}
            <div>${esc(r.notes || '')}</div>
            <div class="meta">${esc(r.reporter)}, ${esc(timeAgo(r.created_at))}, ${r.confirmations} confirmed</div>
          </div>
          <div class="report-actions">
            <button type="button" class="btn small secondary verify-btn">${r.verified ? 'Remove verification' : 'Verify'}</button>
            <button type="button" class="btn small danger remove-btn">Remove</button>
          </div>
        </div>`).join('');
    } catch (e) { $('admin-reports').innerHTML = `<p class="msg error">${esc(e.message)}</p>`; }
  }

  $('admin-reports').addEventListener('click', async (e) => {
    const card = e.target.closest('.admin-item');
    if (!card) return;
    const id = card.dataset.id;
    try {
      if (e.target.closest('.verify-btn')) {
        await api(`/admin/reports/${id}/verify`, { method: 'PATCH' });
        toast('Report updated');
      } else if (e.target.closest('.remove-btn')) {
        if (!window.confirm('Remove this report permanently?')) return;
        await api(`/admin/reports/${id}`, { method: 'DELETE' });
        toast('Report removed');
      } else return;
      loadReports(); loadMetrics();
    } catch (err) { toast(err.message); }
  });

  // ----- advisories -----
  async function loadAdvisories() {
    advisories = await api('/advisories');
    $('adv-list').innerHTML = advisories.length ? advisories.map((a) => `
      <div class="card admin-item" data-id="${a.id}">
        <div class="grow"><strong>${esc(a.title)}</strong><div>${esc(a.body)}</div></div>
        <div class="report-actions">
          <button type="button" class="btn small secondary edit-btn">Edit</button>
          <button type="button" class="btn small danger del-btn">Delete</button>
        </div>
      </div>`).join('') : '<p class="empty">No advisories yet. Publish one above.</p>';
  }
  function resetAdv() {
    $('adv-id').value = ''; $('adv-title').value = ''; $('adv-body').value = '';
    $('adv-submit').textContent = 'Publish advisory'; $('adv-cancel').hidden = true;
  }
  $('adv-cancel').addEventListener('click', resetAdv);
  $('adv-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('adv-id').value;
    const body = { title: $('adv-title').value, body: $('adv-body').value };
    const msg = $('adv-msg'); msg.textContent = ''; msg.className = 'msg';
    try {
      await api(id ? `/admin/advisories/${id}` : '/admin/advisories', { method: id ? 'PUT' : 'POST', body });
      toast(id ? 'Advisory saved' : 'Advisory published');
      resetAdv(); loadAdvisories(); loadMetrics();
    } catch (err) { msg.textContent = err.message; msg.className = 'msg error'; }
  });
  $('adv-list').addEventListener('click', async (e) => {
    const card = e.target.closest('.admin-item'); if (!card) return;
    const a = advisories.find((x) => String(x.id) === card.dataset.id);
    if (e.target.closest('.edit-btn')) {
      $('adv-id').value = a.id; $('adv-title').value = a.title; $('adv-body').value = a.body;
      $('adv-submit').textContent = 'Save changes'; $('adv-cancel').hidden = false;
      $('adv-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (e.target.closest('.del-btn')) {
      if (!window.confirm('Delete this advisory?')) return;
      try { await api(`/admin/advisories/${a.id}`, { method: 'DELETE' }); toast('Advisory deleted'); loadAdvisories(); loadMetrics(); }
      catch (err) { toast(err.message); }
    }
  });

  // ----- tips -----
  async function loadTips() {
    tips = await api('/tips');
    $('tip-list').innerHTML = tips.map((t) => `
      <div class="card admin-item" data-id="${t.id}">
        <div class="grow"><strong>${esc(t.title)}</strong> <span class="meta">${esc(t.category)}</span></div>
        <div class="report-actions">
          <button type="button" class="btn small secondary edit-btn">Edit</button>
          <button type="button" class="btn small danger del-btn">Delete</button>
        </div>
      </div>`).join('');
  }
  function resetTip() {
    ['tip-id', 'tip-title', 'tip-cat', 'tip-content'].forEach((id) => { $(id).value = ''; });
    $('tip-submit').textContent = 'Add guide'; $('tip-cancel').hidden = true;
  }
  $('tip-cancel').addEventListener('click', resetTip);
  $('tip-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('tip-id').value;
    const body = { title: $('tip-title').value, category: $('tip-cat').value, content: $('tip-content').value };
    const msg = $('tip-msg'); msg.textContent = ''; msg.className = 'msg';
    try {
      await api(id ? `/admin/tips/${id}` : '/admin/tips', { method: id ? 'PUT' : 'POST', body });
      toast(id ? 'Guide saved' : 'Guide added');
      resetTip(); loadTips();
    } catch (err) { msg.textContent = err.message; msg.className = 'msg error'; }
  });
  $('tip-list').addEventListener('click', async (e) => {
    const card = e.target.closest('.admin-item'); if (!card) return;
    const t = tips.find((x) => String(x.id) === card.dataset.id);
    if (e.target.closest('.edit-btn')) {
      $('tip-id').value = t.id; $('tip-title').value = t.title; $('tip-cat').value = t.category; $('tip-content').value = t.content;
      $('tip-submit').textContent = 'Save changes'; $('tip-cancel').hidden = false;
      $('tip-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (e.target.closest('.del-btn')) {
      if (!window.confirm('Delete this guide?')) return;
      try { await api(`/admin/tips/${t.id}`, { method: 'DELETE' }); toast('Guide deleted'); loadTips(); }
      catch (err) { toast(err.message); }
    }
  });

  loadMetrics(); loadReports(); loadAdvisories(); loadTips();
})();
