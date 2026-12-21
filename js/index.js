(function () {
  const { api, session, esc, timeAgo, fmtDate, statusClass, toast, renderNav } = GW;
  renderNav();
  const me = session();

  const $ = (id) => document.getElementById(id);

  // ---------- Official advisories ----------
  async function loadAdvisories() {
    try {
      const list = await api('/advisories');
      $('advisories').innerHTML = list.slice(0, 3).map((a) =>
        `<div class="advisory"><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p><span class="meta">Official advisory, ${esc(fmtDate(a.updated_at))}</span></div>`
      ).join('');
    } catch { /* advisories are optional */ }
  }

  // ---------- Area status board (latest report per area, last 24h) ----------
  async function loadBoard() {
    const board = $('board');
    try {
      const rows = await api('/reports?recency=24h');
      const latest = new Map();
      rows.forEach((r) => { const k = r.area.trim().toLowerCase(); if (!latest.has(k)) latest.set(k, r); });
      if (!latest.size) {
        board.innerHTML = '<p class="empty">No reports in the last 24 hours. Post one below to start the board.</p>';
        return;
      }
      board.innerHTML = [...latest.values()].map((r) =>
        `<button type="button" class="tile ${statusClass(r.status)}" data-area="${esc(r.area)}">
           <span class="area">${esc(r.area)}</span>
           <span class="state">${esc(r.status)}</span>
           <span class="when">${esc(timeAgo(r.created_at))}${r.confirmations ? ', ' + r.confirmations + ' confirmed' : ''}</span>
         </button>`).join('');
    } catch (e) {
      board.innerHTML = `<p class="msg error">${esc(e.message)}</p>`;
    }
  }
  $('board').addEventListener('click', (e) => {
    const tile = e.target.closest('.tile');
    if (!tile) return;
    $('summary-area').value = tile.dataset.area;
    loadSummary();
    $('summary-box').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // ---------- Area summary ----------
  async function loadSummary() {
    const area = $('summary-area').value.trim();
    const out = $('summary-out');
    if (!area) { out.innerHTML = '<p class="msg error">Type an area, like East Legon or Madina.</p>'; return; }
    out.textContent = 'Loading…';
    try {
      const d = await api('/reports/summary?area=' + encodeURIComponent(area));
      if (!d.last_report_at) {
        out.innerHTML = `<p class="empty">No reports for “${esc(area)}” yet. Be the first to post one.</p>`;
        return;
      }
      const lines = d.breakdown.map((b) => `<li><span class="pill ${statusClass(b.status)}">${esc(b.status)}</span> ${b.count} ${b.count === 1 ? 'report' : 'reports'}</li>`).join('');
      out.innerHTML = `
        <p><strong>${esc(area)}</strong>: latest report says <span class="pill ${statusClass(d.current_status)}">${esc(d.current_status)}</span>
        <span class="meta">(${esc(timeAgo(d.last_report_at))})</span></p>
        <p>${d.total_last_24h} ${d.total_last_24h === 1 ? 'report' : 'reports'} in the last 24 hours.</p>
        <ul>${lines || '<li class="meta">Nothing in the last 24 hours.</li>'}</ul>`;
    } catch (e) {
      out.innerHTML = `<p class="msg error">${esc(e.message)}</p>`;
    }
  }
  $('summary-form').addEventListener('submit', (e) => { e.preventDefault(); loadSummary(); });

  // ---------- Post a report ----------
  if (me && me.user) {
    $('report-form').hidden = false;
    $('login-prompt').hidden = true;
    if (me.user.neighborhood) {
      $('r-area').value = me.user.neighborhood;
      $('summary-area').value = me.user.neighborhood;
      loadSummary();
    }
  }
  $('report-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('report-msg');
    msg.textContent = '';
    msg.className = 'msg';
    try {
      await api('/reports', {
        method: 'POST',
        body: {
          area: $('r-area').value,
          status: $('r-status').value,
          duration: $('r-duration').value,
          notes: $('r-notes').value,
        },
      });
      toast('Report posted');
      $('r-duration').value = '';
      $('r-notes').value = '';
      loadBoard();
      loadFeed();
      loadSummary();
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'msg error';
    }
  });

  // ---------- Feed with search and filters ----------
  async function loadFeed() {
    const feed = $('feed');
    const params = new URLSearchParams();
    const area = $('f-area').value.trim();
    if (area) params.set('area', area);
    if ($('f-status').value) params.set('status', $('f-status').value);
    if ($('f-recency').value) params.set('recency', $('f-recency').value);
    if ($('f-q').value.trim()) params.set('q', $('f-q').value.trim());
    try {
      const rows = await api('/reports?' + params.toString());
      if (!rows.length) {
        feed.innerHTML = '<p class="empty">No reports match these filters. Try a wider time range or clear the area.</p>';
        return;
      }
      feed.innerHTML = rows.map((r) => `
        <article class="card report" data-id="${r.id}">
          <div class="report-top">
            <strong>${esc(r.area)}</strong>
            <span class="pill ${statusClass(r.status)}">${esc(r.status)}</span>
            ${r.verified ? '<span class="verified">Verified by admin</span>' : ''}
            <span class="meta">${esc(timeAgo(r.created_at))} (${esc(fmtDate(r.created_at))})</span>
          </div>
          ${r.duration ? `<div>Expected: ${esc(r.duration)}</div>` : ''}
          ${r.notes ? `<div>${esc(r.notes)}</div>` : ''}
          <div class="report-actions">
            <button type="button" class="btn small secondary confirm-btn${r.confirmed_by_me ? ' confirmed' : ''}">
              ${r.confirmed_by_me ? 'You confirmed this' : 'Confirm this report'}
            </button>
            <span class="meta"><span class="count">${r.confirmations}</span> confirmed, posted by ${esc(r.reporter)}</span>
          </div>
        </article>`).join('');
    } catch (e) {
      feed.innerHTML = `<p class="msg error">${esc(e.message)}</p>`;
    }
  }
  $('feed').addEventListener('click', async (e) => {
    const btn = e.target.closest('.confirm-btn');
    if (!btn) return;
    if (!me || !me.user) { toast('Log in to confirm reports'); return; }
    const card = btn.closest('.report');
    try {
      const r = await api(`/reports/${card.dataset.id}/confirm`, { method: 'POST' });
      card.querySelector('.count').textContent = r.confirmations;
      btn.classList.toggle('confirmed', r.confirmed);
      btn.textContent = r.confirmed ? 'You confirmed this' : 'Confirm this report';
      loadBoard();
    } catch (err) {
      toast(err.message);
    }
  });

  let t;
  ['f-area', 'f-q'].forEach((id) => $(id).addEventListener('input', () => { clearTimeout(t); t = setTimeout(loadFeed, 350); }));
  ['f-status', 'f-recency'].forEach((id) => $(id).addEventListener('change', loadFeed));
  $('f-clear').addEventListener('click', () => {
    ['f-area', 'f-q', 'f-status', 'f-recency'].forEach((id) => { $(id).value = ''; });
    loadFeed();
  });

  loadAdvisories();
  loadBoard();
  loadFeed();
})();
