(function () {
  const { api, session, esc, toast, renderNav } = GW;
  renderNav();
  const me = session();
  const $ = (id) => document.getElementById(id);

  async function loadCategories() {
    try {
      const cats = await api('/tips/categories');
      $('t-cat').innerHTML = '<option value="">All topics</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join('');
    } catch { /* filter still works without the list */ }
  }

  async function loadTips() {
    const params = new URLSearchParams();
    if ($('t-cat').value) params.set('category', $('t-cat').value);
    if ($('t-q').value.trim()) params.set('q', $('t-q').value.trim());
    if ($('t-saved').value) {
      if (!me || !me.user) { $('tips').innerHTML = '<p class="empty">Log in to see your saved guides.</p>'; return; }
      params.set('bookmarked', 'true');
    }
    try {
      const tips = await api('/tips?' + params.toString());
      if (!tips.length) { $('tips').innerHTML = '<p class="empty">No guides match. Try another topic or clear the search.</p>'; return; }
      $('tips').innerHTML = tips.map((t) => `
        <article class="card tip" data-id="${t.id}">
          <span class="cat">${esc(t.category)}</span>
          <h3>${esc(t.title)}</h3>
          <p>${esc(t.content)}</p>
          <button type="button" class="btn small secondary save-btn${t.bookmarked ? ' confirmed' : ''}">${t.bookmarked ? 'Saved' : 'Save guide'}</button>
        </article>`).join('');
    } catch (e) {
      $('tips').innerHTML = `<p class="msg error">${esc(e.message)}</p>`;
    }
  }

  $('tips').addEventListener('click', async (e) => {
    const btn = e.target.closest('.save-btn');
    if (!btn) return;
    if (!me || !me.user) { toast('Log in to save guides'); return; }
    try {
      const r = await api(`/tips/${btn.closest('.tip').dataset.id}/bookmark`, { method: 'POST' });
      btn.classList.toggle('confirmed', r.bookmarked);
      btn.textContent = r.bookmarked ? 'Saved' : 'Save guide';
      if (!r.bookmarked && $('t-saved').value) loadTips();
    } catch (err) { toast(err.message); }
  });

  let t;
  $('t-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(loadTips, 300); });
  $('t-cat').addEventListener('change', loadTips);
  $('t-saved').addEventListener('change', loadTips);
  loadCategories();
  loadTips();
})();
