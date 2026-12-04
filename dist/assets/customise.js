/* Adrion journey calculator: every change reprints the receipt. */
(() => {
  const root = document.getElementById('journey-calculator');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const D = JSON.parse($('#cz-data').textContent);
  const cache = new Map();
  const str = (sel) => { if (!cache.has(sel)) { const el = $(`#cz-strings ${sel}`); cache.set(sel, el ? el.textContent.trim() : ''); } return cache.get(sel); };
  const S = (k) => str(`[data-k="${k}"]`) || k;
  const lang = document.documentElement.lang || 'en';
  const money = new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const J = Object.fromEntries(D.journeys.map((j) => [j.id, j]));
  const ST = Object.fromEntries(D.styles.map((s) => [s.id, s]));
  const ACT = Object.fromEntries(D.activities.map((a) => [a.id, a]));
  const ADD = Object.fromEntries(D.addons.map((a) => [a.id, a]));
  const SEA = Object.fromEntries(D.seasons.map((s) => [s.id, s]));

  const q = new URLSearchParams(location.search);
  const state = { style: 'signature', journey: J[q.get('j')] ? q.get('j') : D.def, guests: 4, nights: 0, season: 'spring', removed: new Set(), addons: new Set() };
  const sel = $('select[name="journey"]');
  sel.value = state.journey;
  if (q.get('s') && ST[q.get('s')] && (q.get('s') !== 'reserve' || J[state.journey].reserveOk)) state.style = q.get('s');

  const PR = new Intl.PluralRules(lang);
  const plural = (n, one, many) => { const c = PR.select(n); return `${n} ${c === 'one' ? S(one) : c === 'few' ? S(many + 'Few') : S(many)}`; };
  const jTitle = (id) => { const o = sel.querySelector(`option[value="${CSS.escape(id)}"]`); return o ? o.textContent.trim() : id; };

  /* ---------- the price ---------- */
  function compute() {
    const j = J[state.journey], st = ST[state.style], sea = SEA[state.season], N = state.guests;
    // Per-person price for the group size. Where the site published prices for 4, 5 and 6 guests, use them exactly;
    // other sizes follow a fixed part (vehicle, host) shared by the group plus a part per guest, fitted to those prices.
    let basePP;
    if (j.g) {
      const [p4, p5, p6] = j.g;
      if (N === 4) basePP = p4; else if (N === 5 && p5) basePP = p5; else if (N === 6) basePP = p6;
      else { const v = (6 * p6 - 4 * p4) / 2, F = 4 * p4 - 4 * v; basePP = Math.max(v, F / N + v); }
    } else basePP = j.base * (0.72 + (0.28 * j.nref) / N);
    // Same hotels in every style (Tomislav, 4 Dec): the style changes only the tour leader and the chef.
    const lines = [];
    const base = basePP * N;
    const days = (j.oneDay ? 1 : j.days) + (j.oneDay ? 0 : state.nights);
    const pricedWithLeader = j.ptier !== 'classic';
    lines.push({ k: 'base', label: `${S('base')}, ${plural(N, 'guest', 'guests')}`, v: base });
    if (sea.mult !== 1) lines.push({ k: 'season', label: `${S('season')}: ${str(`[data-season-name="${sea.id}"]`)}`, v: base * (sea.mult - 1) });
    if (!j.oneDay && state.nights) lines.push({ k: 'nights', label: `${S('extraNights')}, ${plural(state.nights, 'night', 'nights')}`, v: state.nights * D.night * sea.mult * N });
    if (st.id === 'classic' && pricedWithLeader) lines.push({ k: 'leader', label: `${S('noLeader')} (${plural(days, 'day', 'days')})`, v: -D.leaderDay * days, minus: true });
    if (st.id !== 'classic' && !pricedWithLeader) lines.push({ k: 'leader', label: `${S('leader')} (${plural(days, 'day', 'days')})`, v: D.leaderDay * days });
    if (st.id === 'reserve') lines.push({ k: 'chef', label: `${S('chefIncl')} (${plural(days, 'day', 'days')})`, v: D.chefDay * days });
    for (const id of state.removed) {
      const n = j.acts[id]; if (!n) continue;
      lines.push({ k: 'rm-' + id, label: `${S('without')}: ${str(`[data-act-name="${id}"]`)} (${plural(n, 'day', 'days')})`, v: -ACT[id].price * n * N, minus: true });
    }
    for (const id of state.addons) {
      const a = ADD[id];
      if (id === 'chef' && st.id === 'reserve') continue; // included in Reserve
      lines.push({ k: 'add-' + id, label: str(`[data-addon-name="${id}"]`), v: a.per === 'person' ? a.price * N : a.per === 'day' ? a.price * days : a.price });
    }
    const total = Math.max(0, lines.reduce((s, l) => s + l.v, 0));
    return { j, st, lines, total, pp: total / N };
  }

  /* ---------- number roll ---------- */
  const shown = new WeakMap();
  function roll(el, to) {
    const from = shown.get(el);
    shown.set(el, to);
    if (from === undefined || reduce.matches || from === to) { el.textContent = money.format(Math.round(to)); return; }
    const t0 = performance.now(), dur = 520;
    const step = (now) => {
      const f = Math.min(1, (now - t0) / dur), e = 1 - (1 - f) ** 3;
      el.textContent = money.format(Math.round(from + (to - from) * e));
      if (f < 1 && shown.get(el) === to) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- activity switches for the chosen journey ---------- */
  function renderActs() {
    const j = J[state.journey];
    const ul = $('[data-acts]');
    const ids = Object.keys(j.acts);
    if (!ids.length) { ul.innerHTML = `<li class="cz-empty">${S('notInJourney')}</li>`; return; }
    ul.innerHTML = ids.map((id) => {
      const n = j.acts[id], on = !state.removed.has(id);
      return `<li><label class="cz-toggle${on ? '' : ' is-off'}"><input type="checkbox" data-act="${id}"${on ? ' checked' : ''}><span class="cz-toggle__track" aria-hidden="true"></span><span class="cz-toggle__text"><span class="cz-toggle__name">${str(`[data-act-name="${id}"]`)}</span><span class="cz-toggle__meta">${plural(n, 'day', 'days')} ${S('inJourney')}</span><span class="cz-toggle__instead">${str(`[data-act-instead="${id}"]`)}</span></span></label></li>`;
    }).join('');
    $$('[data-act]', ul).forEach((cb) => cb.addEventListener('change', () => {
      cb.checked ? state.removed.delete(cb.dataset.act) : state.removed.add(cb.dataset.act);
      cb.closest('.cz-toggle').classList.toggle('is-off', !cb.checked);
      render();
    }));
  }

  /* ---------- the receipt ---------- */
  let prevLines = new Map();
  function render() {
    const r = compute(), j = r.j;
    // left column bits
    $$('.cz-thumb').forEach((t) => (t.hidden = t.dataset.thumb !== j.id));
    const region = str(`[data-region="${j.region}"]`);
    $('[data-jmeta]').textContent = [j.oneDay ? S('oneDay') : plural(j.days, 'day', 'days'), region].filter(Boolean).join(', ');
    $('[data-jlink]').setAttribute('href', (document.documentElement.lang !== 'en' ? '/' + lang : '') + j.id);
    const nightsBox = $('[data-stepper="nights"]');
    nightsBox.classList.toggle('is-disabled', j.oneDay);
    $$('button', nightsBox).forEach((b) => (b.disabled = j.oneDay));
    $$('[data-addon-meta]').forEach((m) => {
      const a = ADD[m.dataset.addonMeta];
      const incl = a.id === 'chef' && r.st.id === 'reserve';
      m.textContent = incl ? S('inReserve') : `${money.format(a.price)} ${a.per === 'person' ? S('perPerson') : a.per === 'day' ? S('perDay') : S('perGroup')}`;
      const cb = $(`[data-addon="${a.id}"]`);
      cb.disabled = incl;
      if (incl) cb.checked = true; else cb.checked = state.addons.has(a.id);
      cb.closest('.cz-toggle').classList.toggle('is-included', incl);
    });
    // Reserve only with a charter journey
    const rb = $('.cz-style[data-style="reserve"]');
    rb.setAttribute('aria-disabled', String(!j.reserveOk));
    rb.tabIndex = j.reserveOk ? 0 : -1;
    $('[data-reserve-off]').hidden = j.reserveOk;

    // receipt
    $('[data-rtitle]').textContent = jTitle(j.id);
    $('[data-rfacts]').textContent = [str(`[data-style-name="${r.st.id}"]`), j.oneDay ? S('oneDay') : plural(j.days + state.nights, 'day', 'days'), plural(state.guests, 'guest', 'guests'), str(`[data-season-name="${state.season}"]`)].join(' / ');
    const now = new Map(r.lines.map((l) => [l.k, l]));
    $('[data-lines]').innerHTML = r.lines.map((l) => `<li class="cz-r__line${l.minus ? ' is-minus' : ''}${l.v < 0 && !l.minus ? ' is-less' : ''}${prevLines.size && (!prevLines.has(l.k) || Math.round(prevLines.get(l.k).v) !== Math.round(l.v)) ? ' is-new' : ''}"><span class="cz-r__lab">${l.label}</span><span class="cz-r__dots" aria-hidden="true"></span><span class="cz-r__amt">${l.v < 0 ? '−' : ''}${money.format(Math.abs(Math.round(l.v)))}</span></li>`).join('');
    prevLines = now;
    roll($('[data-pp]'), r.pp);
    roll($('[data-total]'), r.total);
    roll($('[data-barpp]'), r.pp);
    const incl = $(`#cz-strings [data-jincl="${CSS.escape(j.id)}"]`);
    const items = incl ? [...incl.children] : [];
    $('[data-incl]').innerHTML = items.map((s) => `<li>${s.textContent}</li>`).join('');
    $('[data-incl-count]').textContent = items.length ? `(${items.length})` : '';
    $('.cz-r__incl').hidden = !items.length;
    $('[data-stampstyle]').textContent = str(`[data-style-name="${r.st.id}"]`);
    const d = new Date();
    const ref = (Math.round(r.total) % 9973).toString().padStart(4, '0');
    $('[data-no]').textContent = `${S('no')} ADR-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-${ref}`;
    $('[data-date]').textContent = d.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
    // a barcode drawn from the reference, so it changes with the estimate
    let bars = '', x = 0, seed = +ref + 17;
    while (x < 100) { seed = (seed * 9301 + 49297) % 233280; const w = 0.6 + (seed % 5) * 0.45; bars += `<i style="left:${x.toFixed(2)}%;width:${w.toFixed(2)}%"></i>`; x += w + 0.7 + ((seed >> 3) % 4) * 0.5; }
    $('[data-barcode]').innerHTML = bars;
    root.dataset.style = r.st.id;
  }

  /* ---------- controls ---------- */
  function setStyle(id) {
    state.style = id;
    $$('.cz-style').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.style === id)));
    $$('.cz-stylepanel').forEach((p) => (p.hidden = p.dataset.panel !== id));
  }
  $$('.cz-style').forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') === 'true') { $('[data-reserve-off]').classList.add('is-flash'); setTimeout(() => $('[data-reserve-off]').classList.remove('is-flash'), 900); return; }
    setStyle(b.dataset.style);
    render();
  }));
  $$('[data-season]').forEach((b) => b.addEventListener('click', () => {
    state.season = b.dataset.season;
    $$('[data-season]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    render();
  }));
  // arrow keys inside radio groups
  $$('[role="radiogroup"]').forEach((g) => g.addEventListener('keydown', (e) => {
    if (!/Arrow(Left|Right|Up|Down)/.test(e.key)) return;
    const items = $$('[role="radio"]', g).filter((x) => x.getAttribute('aria-disabled') !== 'true'), i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const n = items[(i + (/Left|Up/.test(e.key) ? -1 : 1) + items.length) % items.length];
    n.focus(); n.click();
  }));
  sel.addEventListener('change', () => {
    state.journey = sel.value; state.removed.clear();
    if (state.style === 'reserve' && !J[state.journey].reserveOk) setStyle('signature');
    renderActs(); render();
  });
  const limits = { guests: [1, 12], nights: [0, 4] };
  $$('[data-stepper]').forEach((box) => {
    const k = box.dataset.stepper, out = $('[data-val]', box);
    const set = (v) => { state[k] = Math.max(limits[k][0], Math.min(limits[k][1], v)); out.textContent = state[k]; $('[data-dec]', box).disabled = state[k] <= limits[k][0]; $('[data-inc]', box).disabled = state[k] >= limits[k][1]; render(); };
    $('[data-dec]', box).addEventListener('click', () => set(state[k] - 1));
    $('[data-inc]', box).addEventListener('click', () => set(state[k] + 1));
    $('[data-dec]', box).disabled = state[k] <= limits[k][0];
  });
  $$('[data-addon]').forEach((cb) => cb.addEventListener('change', () => { cb.checked ? state.addons.add(cb.dataset.addon) : state.addons.delete(cb.dataset.addon); render(); }));
  $('.cz-form').addEventListener('submit', (e) => e.preventDefault());

  addEventListener('beforeprint', () => { $('.cz-r__incl').open = true; });
  $('[data-print]').addEventListener('click', () => window.print());
  $('[data-request]').addEventListener('click', () => {
    const r = compute();
    const parts = [jTitle(r.j.id), $('[data-rfacts]').textContent.replace(/\s+·\s+/g, ', ')];
    if (state.nights && !r.j.oneDay) parts.push(`${S('extraNights')}: ${state.nights}`);
    r.lines.filter((l) => l.k.startsWith('rm-') || l.k.startsWith('add-')).forEach((l) => parts.push(l.label));
    parts.push(`${S('total')}: ${money.format(Math.round(r.total))} (${S('sample')})`);
    const nav = document.querySelector('nav.bar a[href*="inquire"]');
    location.href = (nav ? nav.getAttribute('href') : '/inquire') + '?' + new URLSearchParams({ source: 'customise', brief: `${S('brief')}: ${parts.join(', ')}`, party: String(state.guests) });
  });

  // print the receipt in once, the first time the printer is on screen
  root.classList.add('cz--js');
  const printNow = () => root.classList.add('cz--printed');
  if (reduce.matches || !('IntersectionObserver' in window)) printNow();
  else { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { printNow(); io.disconnect(); } }, { threshold: 0.4 }); io.observe($('.cz-slot')); }
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => root.classList.toggle('is-receipt-visible', e.isIntersecting)), { threshold: 0.15 }).observe($('.cz-receipt'));

  setStyle(state.style);
  renderActs();
  render();
})();
