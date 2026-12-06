(() => {
  'use strict';
  // Preview other colour themes with ?theme=blush|classic|maroon|emerald|peacock|shyam|pitambar
  const th = new URLSearchParams(location.search).get('theme');
  if (/^(blush|classic|maroon|emerald|peacock|shyam|pitambar|yamuna)$/.test(th || '')) document.documentElement.dataset.theme = th;
  const S = window.SHOP;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const rupees = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------- time, always in the shop's time zone ---------- */
  const fmtParts = new Intl.DateTimeFormat('en-GB', { timeZone: S.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function shopNow() {
    const p = Object.fromEntries(fmtParts.formatToParts(new Date()).map(x => [x.type, x.value]));
    const ymd = `${p.year}-${p.month}-${p.day}`;
    return { ymd, mins: +p.hour * 60 + +p.minute, dow: dowOf(ymd) };
  }
  const toUTC = ymd => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const dowOf = ymd => toUTC(ymd).getUTCDay();
  const addDays = (ymd, n) => { const d = toUTC(ymd); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const niceDate = ymd => { const d = toUTC(ymd); return `${DAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
  const fmtTime = m => { const h = Math.floor(m / 60), mm = m % 60; return `${(h % 12) || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const ceilTo = (m, step) => Math.ceil(m / step) * step;

  /* ---------- open status and hours table ---------- */
  function renderStatus() {
    const now = shopNow(), el = $('#status'), h = S.hours[now.dow];
    let txt, open = false;
    if (h && now.mins >= h[0] && now.mins < h[1]) {
      open = true;
      txt = `Open now · closes at ${fmtTime(h[1])}`;
    } else if (h && now.mins < h[0]) {
      txt = `Closed · opens today at ${fmtTime(h[0])}`;
    } else {
      for (let i = 1; i <= 7; i++) {
        const nh = S.hours[(now.dow + i) % 7];
        if (nh) { txt = `Closed · opens ${i === 1 ? 'tomorrow' : DAYS[(now.dow + i) % 7]} at ${fmtTime(nh[0])}`; break; }
      }
    }
    el.className = 'status ' + (open ? 'open' : 'closed');
    el.querySelector('span').textContent = txt;
  }
  function renderHours() {
    const today = shopNow().dow;
    $('#hours').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => {
      const h = S.hours[d];
      return `<tr${d === today ? ' class="today" aria-current="date"' : ''}><th scope="row">${DAYS[d]}${d === today ? ' <span class="sr">(today)</span>' : ''}</th><td>${h ? `${fmtTime(h[0])} – ${fmtTime(h[1])}` : 'Closed'}</td></tr>`;
    }).join('');
  }

  /* ---------- pricing ---------- */
  const PURITY = { k24: '24K', k22: '22K', k18: '18K' };
  const FINENESS = { k24: '999', k22: '916', k18: '750' };
  function breakdown(weight, purity, making, stones = 0) {
    if (!S.rates) return null;
    const gold = Math.round(weight * S.rates[purity]);
    const mk = Math.round(gold * making);
    const gst = Math.round((gold + mk + stones) * S.gst);
    return { gold, making: mk, stones, gst, total: gold + mk + stones + gst };
  }
  const bdRows = (b, weight, purity, making) =>
    `<dt>Gold, ${weight.toFixed(2)} g × ${rupees(S.rates[purity])}</dt><dd>${rupees(b.gold)}</dd>` +
    `<dt>Making charge, ${Math.round(making * 100)}%</dt><dd>${rupees(b.making)}</dd>` +
    (b.stones ? `<dt>Stones</dt><dd>${rupees(b.stones)}</dd>` : '') +
    `<dt>GST, ${Math.round(S.gst * 100)}%</dt><dd>${rupees(b.gst)}</dd>` +
    `<dt class="tot">Total</dt><dd class="tot" data-testid="breakdown-total">${rupees(b.total)}</dd>`;

  /* ---------- rates and calculator ---------- */
  const istParts = iso => { const d = new Date(iso); return isNaN(d) ? null : Object.fromEntries(fmtParts.formatToParts(d).map(x => [x.type, x.value])); };
  const rateDay = iso => { const p = istParts(iso); return p ? `${p.year}-${p.month}-${p.day}` : ''; };
  const fmtStamp = iso => { const p = istParts(iso); return p ? `${niceDate(rateDay(iso))}, ${fmtTime(+p.hour * 60 + +p.minute)}` : ''; };
  async function getRate(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const r = await res.json();
    const k22 = Number(r.k22);
    if (!(k22 > 1000 && k22 < 100000)) throw new Error('bad rate');
    const k24 = Number(r.k24);
    return { k22, k24: k24 > 1000 && k24 < 100000 ? k24 : undefined, updated: r.updated, source: r.source || 'saved' };
  }
  async function loadRates() {
    let r = null;
    for (const url of [S.ratesUrl, S.fallbackRatesUrl]) {
      if (!url) continue;
      try { r = await getRate(url); break; } catch (e) { /* try the next source */ }
    }
    // 24K and 18K follow from the 22K (916) rate by fineness, for old gold estimates
    S.rates = r && { ...r, k24: r.k24 || Math.round(r.k22 * 24 / 22), k24live: !!r.k24, k18: Math.round(r.k22 * 750 / 916) };
  }
  function renderRates() {
    const box = $('#rateBox');
    if (!S.rates) {
      $('#ratePill').textContent = 'call us';
      box.innerHTML = `<p class="rate-down" data-testid="rate-unavailable">Today's rate isn't available right now. Please call or WhatsApp the shop for the rate.</p>`;
      $('#ratesAsOf').textContent = '';
      return;
    }
    // The shop types the morning Chennai rate on /admin.html. If it hasn't yet, the service sends an estimate from the market rate.
    const stamp = fmtStamp(S.rates.updated), src = S.rates.source;
    let about;
    if (rateDay(S.rates.updated) !== shopNow().ymd) about = stamp ? `Gold rate from ${stamp}. Today's rate may be different, so please check with the shop.` : "Please check today's rate with the shop.";
    else if (src === 'market') about = `Estimated market gold rate, updated ${stamp}. Today's Chennai rate may differ slightly.`;
    else about = `Today's ${src === 'shop' || src === 'chennai' ? 'Chennai ' : ''}gold rate, updated ${stamp}.`;
    $('#ratesAsOf').textContent = `${about} Every price on this page follows the 22K rate.`;
    $('#ratePill').textContent = rupees(S.rates.k22);
    box.innerHTML = `<div class="rate-main"><small>22K gold (916), per gram</small><b data-testid="rate-k22">${rupees(S.rates.k22)}</b></div><div class="rate-sub"><small>24K gold (999), per gram</small><b data-testid="rate-k24">${rupees(S.rates.k24)}</b></div><div class="rate-sub"><small>22K, 1 sovereign (8 g)</small><b data-testid="rate-sovereign">${rupees(S.rates.k22 * 8)}</b></div>`;
  }
  function renderCalc() {
    const w = parseFloat($('#cWeight').value), p = 'k22', m = parseFloat($('#cMaking').value);
    if (!S.rates) { $('#calcOut').innerHTML = '<dt>The calculator needs today\'s rate, which isn\'t available right now.</dt><dd></dd>'; return; }
    if (!(w > 0) || w > 1000) { $('#calcOut').innerHTML = '<dt>Enter a weight between 0.1 g and 1,000 g.</dt><dd></dd>'; return; }
    $('#calcOut').innerHTML = bdRows(breakdown(w, p, m), w, p, m);
  }
  ['cWeight', 'cMaking'].forEach(id => $('#' + id).addEventListener('input', renderCalc));
  $('#calcForm').addEventListener('submit', e => e.preventDefault());

  /* ---------- catalogue ---------- */
  const ICONS = {
    necklace: '<path d="M14 10c4 34 52 34 56 0" fill="none" stroke="url(#ga)" stroke-width="4" stroke-linecap="round"/><path d="M20 14c5 24 39 24 44 0" fill="none" stroke="url(#ga)" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"/><path d="M42 38c-6 0-9 4-9 9 0 6 9 12 9 12s9-6 9-12c0-5-3-9-9-9z" fill="url(#ga)"/><circle cx="42" cy="47" r="3.5" fill="#7a1f2e"/>',
    choker: '<path d="M12 18c8 18 52 18 60 0" fill="none" stroke="url(#ga)" stroke-width="9" stroke-linecap="round"/><g fill="#a3243a"><circle cx="24" cy="27" r="3"/><circle cx="34" cy="31" r="3"/><circle cx="42" cy="32" r="3.4"/><circle cx="50" cy="31" r="3"/><circle cx="60" cy="27" r="3"/></g><path d="M38 36l4 12 4-12z" fill="url(#ga)"/>',
    pendant: '<path d="M18 8c4 24 44 24 48 0" fill="none" stroke="url(#ga)" stroke-width="1.6"/><path d="M42 26c-8 6-10 16-0 26 10-10 8-20 0-26z" fill="url(#ga)"/><path d="M42 30v18" stroke="#9c6b1d" stroke-width="1.2"/>',
    bangle: '<ellipse cx="36" cy="34" rx="22" ry="14" fill="none" stroke="url(#ga)" stroke-width="6"/><ellipse cx="48" cy="30" rx="22" ry="14" fill="none" stroke="url(#ga)" stroke-width="6" opacity=".85"/>',
    jhumka: '<g fill="url(#ga)"><circle cx="30" cy="12" r="5"/><path d="M30 17v6"/><path d="M18 40c0-10 5-16 12-16s12 6 12 16z"/><circle cx="54" cy="12" r="5"/><path d="M42 40c0-10 5-16 12-16s12 6 12 16z"/></g><g fill="#7a1f2e"><circle cx="20" cy="44" r="2"/><circle cx="30" cy="45" r="2"/><circle cx="40" cy="44" r="2"/><circle cx="44" cy="44" r="2"/><circle cx="54" cy="45" r="2"/><circle cx="64" cy="44" r="2"/></g><path d="M30 17v8M54 17v8" stroke="url(#ga)" stroke-width="2"/>',
    stud: '<g fill="url(#ga)"><circle cx="28" cy="30" r="10"/><circle cx="56" cy="30" r="10"/></g><g fill="#fff6d8"><circle cx="28" cy="30" r="4"/><circle cx="56" cy="30" r="4"/></g>',
    ring: '<ellipse cx="42" cy="34" rx="22" ry="17" fill="none" stroke="url(#ga)" stroke-width="7"/><ellipse cx="42" cy="34" rx="22" ry="17" fill="none" stroke="#fff6d8" stroke-width="1" opacity=".6" transform="translate(-1 -2)"/>',
    chain: '<g fill="none" stroke="url(#ga)" stroke-width="3.4">' + Array.from({ length: 7 }, (_, i) => `<ellipse cx="${14 + i * 9.5}" cy="${30 + Math.sin(i / 6 * Math.PI) * 12}" rx="6" ry="4" transform="rotate(${i % 2 ? 30 : -30} ${14 + i * 9.5} ${30 + Math.sin(i / 6 * Math.PI) * 12})"/>`).join('') + '</g>',
    haram: '<path d="M10 6c3 40 61 40 64 0" fill="none" stroke="url(#ga)" stroke-width="3.4" stroke-linecap="round"/><path d="M16 10c4 30 48 30 52 0" fill="none" stroke="url(#ga)" stroke-width="2"/>' + [14,22,31,42,53,62,70].map((x,i)=>{const y=[14,26,34,37,34,26,14][i];return `<circle cx="${x}" cy="${y+4}" r="3.4" fill="url(#ga)" stroke="#9c6b1d" stroke-width=".8"/>`}).join('') + '<path d="M42 40c-7 0-10 5-10 10 0 7 10 13 10 13s10-6 10-13c0-5-3-10-10-10z" fill="url(#ga)"/><circle cx="42" cy="50" r="3.6" fill="#a3243a"/><circle cx="42" cy="50" r="1.4" fill="#f7e2a1"/>',
    mangomala: '<path d="M12 8c4 34 56 34 60 0" fill="none" stroke="url(#ga)" stroke-width="2.2"/>' + [[18,20,-40],[26,30,-25],[35,36,-10],[49,36,10],[58,30,25],[66,20,40]].map(([x,y,r])=>`<path transform="translate(${x} ${y}) rotate(${r})" d="M0-6c5 0 6 5 4 9-2 3-6 4-6 1 2-1 2-3 0-4-2-1-3-6 2-6z" fill="url(#ga)" stroke="#9c6b1d" stroke-width=".6"/>`).join('') + '<path transform="translate(42 44)" d="M0-8c7 0 8 7 5 12-3 4-8 5-8 1 3-1 3-4 0-5-3-1-4-8 3-8z" fill="url(#ga)"/><circle cx="43" cy="42" r="2.2" fill="#2f7a4a"/>',
    kada: '<ellipse cx="42" cy="34" rx="26" ry="17" fill="none" stroke="url(#ga)" stroke-width="10"/><ellipse cx="42" cy="34" rx="26" ry="17" fill="none" stroke="#9c6b1d" stroke-width=".8" stroke-dasharray="2 3"/><g transform="translate(42 17)"><path d="M-7 3c0-6 3-9 7-9s7 3 7 9z" fill="#1aa39a"/><circle cy="-2" r="2.4" fill="#1b3f8f"/><path d="M-3-6l3-5 3 5" fill="url(#ga)"/></g><circle cx="17" cy="34" r="2.6" fill="#a3243a"/><circle cx="67" cy="34" r="2.6" fill="#a3243a"/>',
    kidbangle: '<ellipse cx="34" cy="34" rx="15" ry="10" fill="none" stroke="url(#ga)" stroke-width="3"/><ellipse cx="50" cy="31" rx="15" ry="10" fill="none" stroke="url(#ga)" stroke-width="3"/>' + [22,30,38,46].map(x=>`<circle cx="${x}" cy="${42+Math.abs(x-34)/4}" r="1.6" fill="url(#ga)"/>`).join(''),
    navaratna: '<ellipse cx="42" cy="40" rx="18" ry="14" fill="none" stroke="url(#ga)" stroke-width="5"/><circle cx="42" cy="20" r="11" fill="url(#ga)"/>' + ['#b3261e','#f4f4f4','#1b3f8f','#2f7a4a','#e3a21a','#6b2fa0','#d9822b','#3a3a3a'].map((c,i)=>{const a=i/8*Math.PI*2;return `<circle cx="${42+Math.cos(a)*6.5}" cy="${20+Math.sin(a)*6.5}" r="2.3" fill="${c}"/>`}).join('') + '<circle cx="42" cy="20" r="2.8" fill="#c2410c"/>',
    rope: '<g fill="none" stroke="url(#ga)" stroke-width="4" stroke-linecap="round">' + Array.from({length:12},(_,i)=>`<path d="M${8+i*6} ${30+Math.sin(i/11*Math.PI)*14-4}l5 8"/>`).join('') + '</g><path d="M8 26C30 52 54 52 76 26" fill="none" stroke="#9c6b1d" stroke-width=".8"/>',
    thali: '<path d="M14 6c4 34 52 34 56 0" fill="none" stroke="url(#ga)" stroke-width="2.4" stroke-dasharray="3 2"/><path d="M42 34c-8 0-12 6-12 12s5 12 12 12 12-6 12-12-4-12-12-12z" fill="url(#ga)"/><ellipse cx="42" cy="46" rx="6" ry="8" fill="none" stroke="#9c6b1d" stroke-width="1.2"/><circle cx="42" cy="46" r="2" fill="#9c6b1d"/><circle cx="34" cy="36" r="2.4" fill="#b3261e"/><circle cx="50" cy="36" r="2.4" fill="#2f7a4a"/>',
    coinlakshmi: '<circle cx="42" cy="32" r="24" fill="url(#ga)"/><circle cx="42" cy="32" r="19" fill="none" stroke="#9c6b1d" stroke-width="1.2" stroke-dasharray="1.5 2"/><g fill="#9c6b1d"><path d="M42 18c4 5 4 10 0 14-4-4-4-9 0-14z"/><path d="M42 32c-5-1-9-4-10-9 5 0 9 4 10 9zM42 32c5-1 9-4 10-9-5 0-9 4-10 9z"/><path d="M33 40h18v2H33z"/></g><text x="42" y="51" text-anchor="middle" font-family="Georgia,serif" font-size="6" font-weight="700" fill="#6d4a0f">916 · 8 g</text>',
    coin: '<circle cx="42" cy="32" r="22" fill="url(#ga)"/><circle cx="42" cy="32" r="17" fill="none" stroke="#9c6b1d" stroke-width="1.4"/><text x="42" y="37" text-anchor="middle" font-family="Georgia,serif" font-size="12" font-weight="700" fill="#6d4a0f">1 g</text>'
  };
  const GRAD = '<defs><linearGradient id="ga" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f7e2a1"/><stop offset=".55" stop-color="#d9a640"/><stop offset="1" stop-color="#9c6b1d"/></linearGradient></defs>';
  const TAGS = { bridal: 'Bridal', light: 'Lightweight' };
  let priced = [], byId = {};
  function priceItems() {
    priced = S.items.map((it, i) => ({ purity: 'k22', ...it, order: i, b: breakdown(it.weight, it.purity || 'k22', it.making, it.stones) }));
    byId = Object.fromEntries(priced.map(i => [i.id, i]));
  }
  priceItems();
  const catFromPath = () => { const m = location.pathname.match(/^\/jewellery\/([a-z-]+)\/?$/); return m && S.categories.some(c => c.id === m[1]) ? m[1] : 'all'; };
  const state = { cat: catFromPath(), sort: 'featured', q: '', tags: new Set() };
  const catName = id => (S.categories.find(c => c.id === id) || { name: 'The collection' }).name;
  const catUrl = id => id === 'all' ? '/jewellery' : `/jewellery/${id}`;
  const SAVED_KEY = 'pj-saved-v1';
  let saved = [];
  try { saved = (JSON.parse(localStorage.getItem(SAVED_KEY)) || []).filter(id => byId[id]); } catch { saved = []; }

  function renderCats() {
    const cats = [{ id: 'all', name: 'All' }, ...S.categories];
    const icon = { all: 'haram', necklaces: 'necklace', bangles: 'kada', earrings: 'jhumka', rings: 'navaratna', chains: 'rope', coins: 'coinlakshmi' };
    $('#cats').innerHTML = cats.map(c => `<button type="button" role="tab" data-cat="${c.id}" aria-selected="${c.id === state.cat}" tabindex="${c.id === state.cat ? 0 : -1}"><span class="cc" aria-hidden="true"><svg viewBox="0 0 84 64">${GRAD}${ICONS[icon[c.id] || 'coin']}</svg></span><span class="cn">${esc(c.name)}</span></button>`).join('');
    $('#catnav').innerHTML = cats.map(c => `<a href="${catUrl(c.id)}" data-nav-cat="${c.id}"${c.id === state.cat ? ' aria-current="page"' : ''}>${c.id === 'all' ? 'All jewellery' : esc(c.name)}</a>`).join('') + '<a href="/#rates">Gold rate</a><a href="/#sell">Old gold</a>';
    $('#shop-h').textContent = state.cat === 'all' ? 'The collection' : catName(state.cat);
    document.title = state.cat === 'all' ? `${S.name} · 22K gold at today's rate` : `${catName(state.cat)} · ${S.name}`;
  }
  function setCat(cat, push) {
    state.cat = cat; renderCats(); renderGrid();
    if (push && location.pathname !== catUrl(cat)) history.pushState({ cat }, '', catUrl(cat));
  }
  addEventListener('popstate', () => setCat(catFromPath(), false));
  $('#catnav').addEventListener('click', e => {
    const a = e.target.closest('[data-nav-cat]'); if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); setCat(a.dataset.navCat, true); $('#shop').scrollIntoView();
  });
  const heart = it => `<button type="button" class="heart" data-save="${it.id}" aria-pressed="${saved.includes(it.id)}" aria-label="Save ${esc(it.name)}" data-testid="save-${it.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>`;
  function renderGrid() {
    const q = state.q.trim().toLowerCase();
    let list = priced.filter(it => (state.cat === 'all' || it.cat === state.cat) &&
      [...state.tags].every(t => t === 'stones' ? it.stones > 0 : it.tags.includes(t)) &&
      (!q || `${it.name} ${catName(it.cat)}`.toLowerCase().includes(q)));
    const tot = x => x.b ? x.b.total : x.weight;
    const sorts = { featured: (a, b) => a.order - b.order, 'price-asc': (a, b) => tot(a) - tot(b), 'price-desc': (a, b) => tot(b) - tot(a), 'weight-asc': (a, b) => a.weight - b.weight };
    list = list.sort(sorts[state.sort]);
    $('#grid').innerHTML = list.map(it => `<li class="piece" data-testid="piece" data-id="${it.id}">
      ${it.photo ? `<figure class="ic photo"><img src="/assets/products/${it.id}.webp" alt="${esc(it.name)}" width="600" height="600" loading="lazy" decoding="async">${S.photoLabel ? `<figcaption>${esc(S.photoLabel)}</figcaption>` : ''}</figure>` : `<div class="ic" aria-hidden="true"><svg viewBox="0 0 84 64">${GRAD}${ICONS[it.icon] || ICONS.coin}</svg></div>`}
      ${heart(it)}
      <div><h3>${esc(it.name)}</h3><p class="spec">22K (916) · ${it.weight.toFixed(2)} g${it.stones ? ' · with stones' : ''}</p></div>
      <div class="tags"><span class="tag hm">BIS hallmark</span>${it.tags.map(t => `<span class="tag ${t}">${TAGS[t]}</span>`).join('')}</div>
      ${it.b ? `<div class="price-row"><span class="price" data-testid="price">${rupees(it.b.total)}</span><span class="spec">incl. GST</span></div>
      <details class="why"><summary>How this price is made</summary><dl class="bd">${bdRows(it.b, it.weight, it.purity, it.making)}</dl></details>` : `<div class="price-row"><span class="price small" data-testid="price">${S.rates === undefined ? 'Loading today\'s price…' : 'Price on request'}</span></div>`}
    </li>`).join('');
    $('#gridEmpty').hidden = list.length > 0;
    $('#gridCount').textContent = `${list.length} ${list.length === 1 ? 'piece' : 'pieces'} shown`;
  }
  $('#cats').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    setCat(b.dataset.cat, true);
    $(`#cats [data-cat="${state.cat}"]`).focus();
  });
  $('#cats').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const tabs = [...$('#cats').children], i = tabs.indexOf(document.activeElement);
    tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click();
  });
  $('#fSort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  document.querySelectorAll('.fchip').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.tag, on = !state.tags.has(t);
    on ? state.tags.add(t) : state.tags.delete(t);
    b.setAttribute('aria-pressed', on); renderGrid();
  }));
  let qT;
  $('#q').addEventListener('input', e => {
    clearTimeout(qT);
    qT = setTimeout(() => { state.q = e.target.value; renderGrid(); }, 150);
  });
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { state.q = e.target.value; renderGrid(); $('#shop').scrollIntoView(); } });

  /* ---------- saved pieces ---------- */
  const savedTotal = () => saved.reduce((a, id) => a + (byId[id].b ? byId[id].b.total : 0), 0);
  function persist() { try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { /* private mode */ } }
  function toggleSave(id) {
    const on = !saved.includes(id);
    saved = on ? [...saved, id] : saved.filter(x => x !== id);
    persist();
    document.querySelectorAll(`[data-save="${id}"]`).forEach(b => b.setAttribute('aria-pressed', on));
    renderBag();
    toast(on ? `${byId[id].name} saved` : `${byId[id].name} removed`);
    const btn = $('#bagBtn'); btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
  }
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-save]'); if (s) { toggleSave(s.dataset.save); return; }
    const r = e.target.closest('[data-unsave]'); if (r) { toggleSave(r.dataset.unsave); (saved.length ? $('#bagList [data-unsave]') : $('#bagClose')).focus(); }
  });
  function renderBag() {
    $('#bagCount').textContent = saved.length;
    $('#bagList').innerHTML = saved.map(id => { const it = byId[id]; return `<li data-testid="saved-line" data-id="${id}"><div class="nm"><b>${esc(it.name)}</b><span>${PURITY[it.purity]} · ${it.weight.toFixed(2)} g${it.b ? ' · ' + rupees(it.b.total) : ''}</span></div><button type="button" class="x" data-unsave="${id}" aria-label="Remove ${esc(it.name)}">&times;</button></li>`; }).join('');
    $('#bagEmpty').hidden = saved.length > 0;
    $('#holdForm').hidden = saved.length === 0;
    $('#bagTotal').textContent = rupees(savedTotal());
  }

  let lastFocus = null, closeT, focusT;
  function openBag() {
    lastFocus = document.activeElement;
    $('#holdDone').hidden = true; $('#bagBody').hidden = false;
    renderBag(); renderHoldSlots();
    const bagEl = $('#bag'), scrim = $('#scrim');
    bagEl.hidden = false; scrim.hidden = false;
    clearTimeout(closeT);
    void bagEl.offsetWidth; // let the slide-in transition start from off-screen
    bagEl.classList.add('on'); scrim.classList.add('on');
    $('#bagBtn').setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    focusT = setTimeout(() => $('#bagClose').focus(), 50);
  }
  function closeBag() {
    const bagEl = $('#bag'), scrim = $('#scrim');
    bagEl.classList.remove('on'); scrim.classList.remove('on');
    $('#bagBtn').setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    clearTimeout(closeT); clearTimeout(focusT);
    closeT = setTimeout(() => { bagEl.hidden = true; scrim.hidden = true; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $('#bagBtn').addEventListener('click', openBag);
  $('#bagClose').addEventListener('click', closeBag);
  $('#scrim').addEventListener('click', closeBag);
  document.addEventListener('keydown', e => {
    if (!$('#bag').classList.contains('on')) return;
    if (e.key === 'Escape') { closeBag(); return; }
    if (e.key === 'Tab') {
      const f = [...$('#bag').querySelectorAll('button,input,select,textarea,[tabindex="-1"]:not([hidden])')].filter(x => !x.disabled && x.offsetParent !== null && x.tabIndex >= 0);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- visit slots (shared by both forms) ---------- */
  const LEAD = 60, STEP = 30;
  function slotsFor(ymd) {
    const now = shopNow(), h = S.hours[dowOf(ymd)];
    if (!h) return null;
    let start = h[0];
    if (ymd === now.ymd) start = Math.max(start, ceilTo(now.mins + LEAD, STEP));
    const out = [];
    for (let m = start; m <= h[1] - STEP; m += STEP) out.push(m);
    return out;
  }
  function renderHoldSlots() {
    const sel = $('#hSlot'), keep = sel.value, today = shopNow().ymd;
    let html = '<option value="">Choose a time</option>', days = 0;
    for (let i = 0; i < 10 && days < 3; i++) {
      const ymd = addDays(today, i), s = slotsFor(ymd);
      if (!s || !s.length) continue;
      days++;
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : niceDate(ymd);
      html += `<optgroup label="${label}">${s.map(m => `<option value="${ymd} ${hhmm(m)}">${label}, ${fmtTime(m)}</option>`).join('')}</optgroup>`;
    }
    sel.innerHTML = html;
    if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
  }
  /* ---------- validation helpers ---------- */
  const PHONE = /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/;
  const cleanPhone = v => v.replace(/[\s-]/g, '');
  function setErr(input, msg) {
    const err = document.getElementById(input.id + 'Err');
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) { err.textContent = msg || ''; if (msg) input.setAttribute('aria-describedby', err.id); else input.removeAttribute('aria-describedby'); }
    return !msg;
  }
  const checkName = el => setErr(el, el.value.trim().length < 2 ? 'Please enter your name.' : '');
  const checkPhone = el => setErr(el, !el.value.trim() ? 'Please enter your mobile number.' : !PHONE.test(cleanPhone(el.value.trim())) ? 'Enter a 10-digit Indian mobile number, like 98765 43210.' : '');
  // Enquiries go to the shop on WhatsApp: the visitor taps Send in their own WhatsApp.
  function sendBlock(text) {
    const wa = S.contact && S.contact.whatsapp;
    if (!wa) return '<p class="fine" data-testid="send-pending">Preview: this request will go to the shop on WhatsApp once their number is added.</p>';
    return `<a class="btn primary" data-testid="send-whatsapp" href="https://wa.me/${encodeURIComponent(wa)}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Send on WhatsApp</a><p class="fine">Tap Send in WhatsApp to confirm. The shop will reply to you there.</p>`;
  }
  const tick = '<div class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';

  $('#holdForm').addEventListener('submit', e => {
    e.preventDefault();
    const slot = $('#hSlot'), name = $('#hName'), phone = $('#hPhone');
    const ok = [setErr(slot, slot.value ? '' : 'Please choose a visit time.'), checkName(name), checkPhone(phone)];
    if (ok.includes(false)) { $('#holdForm [aria-invalid=true]').focus(); return; }
    const label = slot.options[slot.selectedIndex].text, n = saved.length;
    $('#holdDone').innerHTML = `${tick}<h3>Almost done</h3><p>Thanks, ${esc(name.value.trim())}. ${n} ${n === 1 ? 'piece' : 'pieces'} will be kept ready for your visit <strong>${esc(label.replace(/^(\w)/, c => c.toLowerCase()))}</strong>.</p>${sendBlock(`Hello ${S.name}, please keep these pieces ready for my visit ${label.toLowerCase()}:\n${saved.map(id => `- ${byId[id].name} (${byId[id].weight.toFixed(2)} g)`).join('\n')}\nName: ${name.value.trim()}\nMobile: ${phone.value.trim()}`)}<button type="button" class="btn ghost" id="holdClose">Back to the collection</button>`;
    $('#holdForm').reset();
    $('#bagBody').hidden = true; $('#holdDone').hidden = false; $('#holdDone').focus();
    $('#holdClose').addEventListener('click', closeBag);
  });
  ['hName', 'hPhone'].forEach(id => $('#' + id).addEventListener('blur', e => { if (e.target.value) (id === 'hName' ? checkName : checkPhone)(e.target); }));

  /* ---------- old gold estimate ---------- */
  const KARAT = { 24: 'k24', 22: 'k22', 18: 'k18' };
  const round10 = n => Math.round(n / 10) * 10;
  function renderOld() {
    const wEl = $('#gWeight'), w = parseFloat(wEl.value), p = $('#gPurity').value;
    const mode = document.querySelector('input[name=mode]:checked').value, f = S.buyback[mode], out = $('#oldOut');
    if (!wEl.value) { setErr(wEl, ''); out.innerHTML = '<span>Enter a weight to see an estimate.</span>'; return; }
    if (!(w > 0) || w > 2000) { setErr(wEl, 'Enter a weight between 0.1 g and 2,000 g.'); out.innerHTML = '<span>Enter a weight to see an estimate.</span>'; return; }
    setErr(wEl, '');
    if (!S.rates) { out.innerHTML = '<span>Estimates need today\'s rate, which isn\'t available right now. Please call the shop.</span>'; return; }
    const verb = mode === 'cash' ? 'You would receive about' : 'Exchange value about';
    if (p === 'unknown') {
      const lo = round10(w * S.rates.k18 * f), hi = round10(w * S.rates.k22 * f);
      out.innerHTML = `<span>${verb}</span><b data-testid="estimate-value">${rupees(lo)} to ${rupees(hi)}</b><span>The exact figure depends on the purity test, done in front of you.</span>`;
    } else {
      const v = round10(w * S.rates[KARAT[p]] * f);
      out.innerHTML = `<span>${verb}</span><b data-testid="estimate-value">${rupees(v)}</b><span>${w.toFixed(2)} g at ${rupees(S.rates[KARAT[p]])} a gram${mode === 'cash' ? `, less ${Math.round((1 - S.buyback.cash) * 100)}%` : ''}. Final value after a purity test. Stones and wax are not counted.</span>`;
    }
  }
  $('#oldForm').addEventListener('input', renderOld);
  $('#oldForm').addEventListener('submit', e => e.preventDefault());

  /* ---------- visit booking ---------- */
  function validDate(ymd) {
    const today = shopNow().ymd;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return 'Please pick a date.';
    if (ymd < today) return 'That date has passed. Please pick another.';
    if (ymd > addDays(today, 30)) return 'We take bookings up to 30 days ahead.';
    if (!S.hours[dowOf(ymd)]) return `We're closed on ${DAYS[dowOf(ymd)]}s. Please pick another day.`;
    return '';
  }
  function renderBookingTimes() {
    const d = $('#bDate'), sel = $('#bTime'), keep = sel.value;
    const err = d.value ? validDate(d.value) : '';
    setErr(d, err);
    if (!d.value || err) { sel.innerHTML = `<option value="">${d.value ? 'No times for that date' : 'Pick a date first'}</option>`; return; }
    const slots = slotsFor(d.value);
    if (!slots.length) { setErr(d, 'No visits left today. Please pick another date.'); sel.innerHTML = '<option value="">No times for that date</option>'; return; }
    sel.innerHTML = '<option value="">Choose a time</option>' + slots.map(m => `<option value="${hhmm(m)}">${fmtTime(m)}</option>`).join('');
    if (slots.some(m => hhmm(m) === keep)) sel.value = keep;
    setErr(sel, '');
  }
  function initBookingDate() { const today = shopNow().ymd, d = $('#bDate'); d.min = today; d.max = addDays(today, 30); }
  $('#bDate').addEventListener('change', renderBookingTimes);
  $('#bTime').addEventListener('change', e => setErr(e.target, ''));
  ['bName', 'bPhone'].forEach(id => $('#' + id).addEventListener('blur', e => { if (e.target.value) (id === 'bName' ? checkName : checkPhone)(e.target); }));
  $('#bookForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = $('#bDate'), t = $('#bTime'), name = $('#bName'), phone = $('#bPhone'), reason = $('#bReason');
    const dErr = validDate(d.value);
    const ok = [setErr(d, dErr), setErr(t, !dErr && !t.value ? 'Please choose a time.' : ''), checkName(name), checkPhone(phone)];
    if (ok.includes(false)) { $('#bookForm [aria-invalid=true]').focus(); return; }
    const [hh, mm] = t.value.split(':').map(Number);
    const when = `${niceDate(d.value)} at ${fmtTime(hh * 60 + mm)}`;
    const what = reason.options[reason.selectedIndex].text.toLowerCase();
    const done = $('#bookDone');
    done.innerHTML = `${tick}<h3>Almost done</h3><p>Thanks, ${esc(name.value.trim())}. We'll see you on <strong>${when}</strong> to ${esc(what)}.</p>${sendBlock(`Hello ${S.name}, I'd like to visit on ${when} to ${what}.\nName: ${name.value.trim()}\nMobile: ${phone.value.trim()}`)}<button type="button" class="linkish" id="bookAgain">Book another visit</button>`;
    $('#bookForm').hidden = true; done.hidden = false; done.focus();
    $('#bookAgain').addEventListener('click', () => {
      $('#bookForm').reset(); renderBookingTimes();
      done.hidden = true; $('#bookForm').hidden = false; d.focus();
    });
  });

  /* ---------- contact ---------- */
  function renderContact() {
    const c = S.contact || {};
    const lines = [];
    lines.push(c.address ? `<p data-testid="address">${esc(c.address)}</p>` : '<p class="todo" data-testid="address">Address to be added.</p>');
    const links = [];
    if (c.phone) links.push(`<a class="btn ghost" href="tel:${esc(c.phone.replace(/\s/g, ''))}">Call ${esc(c.phone)}</a>`);
    if (c.whatsapp) links.push(`<a class="btn primary" href="https://wa.me/${esc(c.whatsapp)}" rel="noopener">WhatsApp us</a>`);
    if (c.mapsUrl) links.push(`<a class="btn ghost" href="${esc(c.mapsUrl)}" rel="noopener">Directions</a>`);
    if (links.length) lines.push(`<div class="acts">${links.join('')}</div>`);
    $('#contact').innerHTML = lines.join('');
  }

  /* ---------- misc ---------- */
  let tT;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(tT); tT = setTimeout(() => el.classList.remove('on'), 2200);
  }
  const top = $('#top');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });

  function tickClock() { renderStatus(); renderHours(); initBookingDate(); }
  if (state.cat !== 'all') requestAnimationFrame(() => $('#shop').scrollIntoView());
  renderContact(); renderCats(); renderGrid(); renderBag(); tickClock(); renderBookingTimes();
  loadRates().then(() => { priceItems(); renderRates(); renderCalc(); renderGrid(); renderBag(); renderOld(); document.body.dataset.rates = S.rates ? 'ready' : 'unavailable'; });
  setInterval(tickClock, 60000);
})();
