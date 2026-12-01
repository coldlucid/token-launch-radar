// Token Radar — the dashboard. Renders window.RADAR (written by main.ts from
// the same board the gate scores), so the page shows exactly the ranked rows,
// their implied values and their farm plans. No network, no framework.

(function () {
  var R = window.RADAR;
  if (!R || !R.rows) { document.body.textContent = 'No radar data.'; return; }

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function fmtMoney(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(v) {
    if (v === null || v === undefined) return '<span class="flat">—</span>';
    var c = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
    return '<span class="' + c + '">' + (v > 0 ? '+' : '') + v.toFixed(1) + '%</span>';
  }
  function fmtAge(d) {
    if (d === null || d === undefined) return '—';
    if (d < 365) return d + 'd';
    return (d / 365).toFixed(1) + 'y';
  }
  function chainsHtml(chains) {
    return chains.slice(0, 3).map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') +
      (chains.length > 3 ? '<span class="chip">+' + (chains.length - 3) + '</span>' : '');
  }

  // ---- header stats -------------------------------------------------------
  var totalImplied = R.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
  var medImplied = R.rows.slice().sort(function (a, b) { return a.implied_value_usd - b.implied_value_usd; })[Math.floor(R.rows.length / 2)].implied_value_usd;
  $('stats').innerHTML =
    '<div class="stat"><b>' + R.board_size + '</b><span>protocols ranked</span></div>' +
    '<div class="stat"><b>' + R.watchlist_size + '</b><span>on the watchlist</span></div>' +
    '<div class="stat"><b>' + R.early_size + '</b><span>early finds below the floor</span></div>' +
    '<div class="stat"><b>' + fmtMoney(totalImplied) + '</b><span>total implied value</span></div>' +
    '<div class="stat"><b>' + fmtMoney(medImplied) + '</b><span>median implied value</span></div>' +
    '<div class="stat"><b>' + esc(R.as_of) + '</b><span>snapshot date</span></div>';

  // ---- the model, stated --------------------------------------------------
  var multRows = R.multiples.map(function (m) {
    return '<tr><td>' + esc(m.category) + '</td><td class="num">' + m.tokens + '</td><td class="num">' + m.multiple.toFixed(3) + '×</td></tr>';
  }).join('');
  $('model').innerHTML =
    '<h2>How an implied value is made</h2>' +
    '<p>Every row is scored by the same formula, from the snapshot alone. The multiple is <b>not</b> a guess: it is the median market-cap per dollar of TVL of the tokens that already trade in the same category, computed from this snapshot; a category with fewer than ' + R.model.min_category_tokens + ' traded tokens falls back to the whole-market median of ' + R.global_multiple.toFixed(3) + '×.</p>' +
    '<div class="formula">implied = TVL × multiple × (1 + clamp(7-day change, −50…100%) × 0.6) × (0.7 + min(age, 3y) ÷ 3y × 0.5)</div>' +
    '<p>Growth lifts a rising protocol and cuts a falling one; age lifts a protocol that has run longer with no token. No name is ever special-cased.</p>' +
    '<details><summary>Category multiples, computed from this snapshot</summary>' +
    '<table class="mult"><thead><tr><th>Category</th><th class="num">Traded tokens</th><th class="num">Multiple</th></tr></thead><tbody>' + multRows +
    '<tr><td>Everywhere else (market median)</td><td class="num">—</td><td class="num">' + R.global_multiple.toFixed(3) + '×</td></tr></tbody></table></details>';

  // ---- filters ------------------------------------------------------------
  var cats = [], chains = [];
  R.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();
  $('cat').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  $('chain').innerHTML = '<option value="">All chains</option>' + chains.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');

  var state = { q: '', cat: '', chain: '', minTvl: 0, wl: false, sort: 'rank', detail: null };

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (state.wl && !r.watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (q && (r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0 && (r.category || '').toLowerCase().indexOf(q) < 0)) return false;
      return true;
    });
    var k = state.sort;
    rows.sort(function (a, b) {
      if (k === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (k === 'implied') return b.implied_value_usd - a.implied_value_usd;
      if (k === 'growth') return (b.change_7d === null ? -Infinity : b.change_7d) - (a.change_7d === null ? -Infinity : a.change_7d);
      if (k === 'age') return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days);
      return a.rank - b.rank;
    });
    return rows;
  }

  function renderBoard() {
    var rows = filtered();
    $('count').textContent = rows.length + ' of ' + R.rows.length + ' shown';
    if (!rows.length) { $('rows').innerHTML = '<tr><td colspan="9"><div class="empty">Nothing matches this filter.</div></td></tr>'; return; }
    $('rows').innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="sel"' : '') + '>' +
        '<td><span class="rank' + (r.rank <= 3 ? ' top' : '') + '">' + r.rank + '</span></td>' +
        '<td><span class="pname">' + esc(r.name) + '</span>' + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '<br><span class="pcat">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + chainsHtml(r.chains) + '</td>' +
        '<td class="num">' + fmtMoney(r.tvl_usd) + '</td>' +
        '<td class="num">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + fmtAge(r.age_days) + '</td>' +
        '<td class="num imp">' + fmtMoney(r.implied_value_usd) + '</td>' +
        '<td><button class="farm-btn" data-farm="' + esc(r.slug) + '">Farm plan</button></td></tr>';
    }).join('');
    $('boardNote').textContent = 'Implied values are this radar’s own claim, from the snapshot’s figures. “Records no token” is what the snapshot says — not proof a token does not exist.';
  }

  function splitStep(s) {
    var i = s.indexOf(' Cost: ');
    var j = s.indexOf(' Time: ');
    if (i < 0 || j < 0) return { text: s, cost: '', time: '' };
    return { text: s.slice(0, i), cost: s.slice(i + 7, j), time: s.slice(j + 7).replace(/\.$/, '') };
  }

  function renderDetail() {
    var el = $('detail');
    var r = null;
    if (state.detail) { for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === state.detail) { r = R.rows[i]; break; } }
    if (!r) { el.hidden = true; el.innerHTML = ''; return; }
    var base = Math.round(r.tvl_usd * r.multiple);
    var steps = r.farm_steps.map(function (s) {
      var p = splitStep(s);
      return '<li><div class="st">' + esc(p.text) + '<div class="meta">Cost: <b>' + esc(p.cost) + '</b> · Time: <b>' + esc(p.time) + '</b></div></div></li>';
    }).join('');
    el.innerHTML =
      '<button class="dclose" id="dclose">Close</button>' +
      '<h2>#' + r.rank + ' · ' + esc(r.name) + '</h2>' +
      '<p class="dsub">' + esc(r.slug) + ' · ' + esc(r.category || 'Uncategorized') + ' · ' + chainsHtml(r.chains) + (r.watchlist ? ' <span class="wl">WATCHLIST</span>' : '') + '</p>' +
      '<div class="dgrid">' +
      '<div class="dstat"><b>' + fmtMoney(r.implied_value_usd) + '</b><span>implied value</span></div>' +
      '<div class="dstat"><b>' + fmtMoney(r.tvl_usd) + '</b><span>TVL</span></div>' +
      '<div class="dstat"><b>' + fmtPct(r.change_7d).replace(/<[^>]+>/g, '') + '</b><span>7-day change</span></div>' +
      '<div class="dstat"><b>' + fmtAge(r.age_days) + '</b><span>tracked, no token</span></div>' +
      '<div class="dstat"><b>' + r.multiple.toFixed(3) + '×</b><span>multiple · ' + esc(r.multiple_source) + '</span></div>' +
      '</div>' +
      '<div class="dmodel"><strong>Why this value.</strong> <code>' + fmtMoney(r.tvl_usd) + ' TVL × ' + r.multiple.toFixed(3) + ' multiple = ' + fmtMoney(base) + ' base</code> · growth ×' + r.growth_multiplier.toFixed(2) + ' · maturity ×' + r.maturity_multiplier.toFixed(2) + ' = <span class="res">' + fmtMoney(r.implied_value_usd) + ' implied</span>. Listed ' + esc(r.listed_at || 'date unknown') + '; the snapshot records no token for this protocol.</div>' +
      '<h3>How to farm it</h3><ol class="steps">' + steps + '</ol>';
    el.hidden = false;
    $('dclose').addEventListener('click', function () { setDetail(null); });
  }

  function renderLive() {
    $('liveRows').innerHTML = R.live.map(function (p) {
      return '<tr><td><span class="pname">' + esc(p.name) + '</span><br><span class="pcat">' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(p.category || '—') + '</td><td>' + chainsHtml(p.chains) + '</td>' +
        '<td class="num">' + fmtMoney(p.tvl_usd) + '</td><td class="num">' + fmtMoney(p.mcap_usd) + '</td>' +
        '<td class="num">' + fmtPct(p.change_7d) + '</td></tr>';
    }).join('');
  }

  function setHash() {
    var parts = [];
    if (state.detail) parts.push('detail=' + encodeURIComponent(state.detail));
    if (state.cat) parts.push('cat=' + encodeURIComponent(state.cat));
    if (state.wl) parts.push('wl=1');
    try { history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname + location.search); } catch (e) { /* file: URLs may refuse */ }
  }

  function setDetail(slug, scroll) {
    state.detail = slug;
    renderDetail();
    renderBoard();
    setHash();
    if (slug && scroll) { var el = $('detail'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }
  }

  function applyHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h) return;
    var params = new URLSearchParams(h);
    var cat = params.get('cat');
    if (cat) { state.cat = cat; $('cat').value = cat; }
    if (params.get('wl') === '1') { state.wl = true; $('wl').checked = true; }
    var d = params.get('detail');
    if (d) state.detail = d;
  }

  // ---- events -------------------------------------------------------------
  $('q').addEventListener('input', function () { state.q = $('q').value; renderBoard(); });
  $('cat').addEventListener('change', function () { state.cat = $('cat').value; renderBoard(); setHash(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; renderBoard(); setHash(); });
  $('minTvl').addEventListener('change', function () { state.minTvl = Number($('minTvl').value); renderBoard(); });
  $('wl').addEventListener('change', function () { state.wl = $('wl').checked; renderBoard(); setHash(); });
  $('sort').addEventListener('change', function () { state.sort = $('sort').value; renderBoard(); });
  document.querySelectorAll('#board thead th[data-k]').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-k');
      state.sort = k === 'name' ? 'rank' : k;
      var sel = $('sort');
      if (sel.querySelector('option[value="' + state.sort + '"]')) sel.value = state.sort;
      renderBoard();
    });
  });
  $('rows').addEventListener('click', function (e) {
    var b = e.target.closest('[data-farm]');
    var tr = e.target.closest('tr[data-slug]');
    if (!tr) return;
    setDetail(tr.getAttribute('data-slug'), false);
  });

  var src = String(R.source || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  $('src').textContent = 'Data: DefiLlama protocols snapshot, ' + src + '. Snapshot date ' + R.as_of + '.';

  applyHash();
  renderBoard();
  renderDetail();
  renderLive();
  if (state.detail) { var d = $('detail'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'start' }); }
})();
