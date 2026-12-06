/* Change 21: the results view rebuilt on the partner API's real fields (cards: what SearchListing returns;
   the stay panel: what GetListing returns), a clustered map, a type-to-search Where and a filters drawer
   with the partner's own filter switches. Change 20c (below) set up the two states.
   Change 20c: accommodation page, two states.
   Page: compact availability bar in the header, the original text, one frame with two pictures that
   crossfades as each key comes into view, keys that turn over to their facts.
   Results view: after "Check availability"; the text steps aside, the search lives in the address
   (?where=&in=&out=&guests=) so Back works and a search can be shared. Samples in the prototype. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('main');
  const lang = document.documentElement.lang || 'en';
  const money = new Intl.NumberFormat(lang === 'en' ? 'en-IE' : lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => matchMedia('(max-width: 860px)').matches;
  const S = (k) => ($(`#sr-strings [data-k="${k}"]`) || {}).textContent || k;

  /* ---------- keys and the two-picture frame ---------- */
  const frame = $('.tb__frame');
  const setBase = (b) => {
    if (!frame) return;
    $$('.tb__img', frame).forEach((i) => i.classList.toggle('is-on', i.dataset.base === b));
    $$('[data-cap]', frame).forEach((c) => (c.hidden = c.dataset.cap !== b));
    $$('.sk').forEach((k) => k.classList.toggle('is-active', k.dataset.key === b));
  };
  $$('.sk__fob').forEach((b) => b.addEventListener('click', () => {
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    setBase(b.closest('.sk').dataset.key);
  }));
  if ('IntersectionObserver' in window) {
    const turned = new Set();
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const k = e.target;
      setBase(k.dataset.key);
      // each tag turns once, the first time it is well in view, so the facts are found
      if (!reduce && !turned.has(k)) { turned.add(k); const f = $('.sk__fob', k); setTimeout(() => { if (f.getAttribute('aria-pressed') === 'false') f.setAttribute('aria-pressed', 'true'); }, 650); }
    }), { threshold: 0.65 });
    $$('.sk').forEach((k) => io.observe(k));
  }
  setBase('inland');


  /* ---------- availability bar ---------- */
  const form = $('form[data-stays]');
  const sec = $('#stay-results');
  if (!form || !sec) return;
  const where = $('#sb-where', form), dIn = $('#sb-in', form), dOut = $('#sb-out', form), guests = $('#sb-guests', form);
  const opener = $('.sb__open', form);
  const setOpen = (on) => { form.classList.toggle('is-open', on); opener.setAttribute('aria-expanded', String(on)); };
  opener.addEventListener('click', () => { setOpen(!form.classList.contains('is-open')); if (form.classList.contains('is-open')) cbIn.focus(); });
  const today = new Date().toISOString().slice(0, 10);
  dIn.min = today; dOut.min = today;
  const checkDates = () => dOut.setCustomValidity(dIn.value && dOut.value && dOut.value <= dIn.value ? S('outAfter') : '');
  dIn.addEventListener('input', () => { if (dIn.value) dOut.min = dIn.value; checkDates(); });
  dOut.addEventListener('input', checkDates);

  /* ---------- Where: a type-to-search list (Change 21) ----------
     The live site would fill it from the partner's full place list (900+ towns), so a long select is no use. */
  const cbIn = $('#sb-where-in', form), cbPop = $('.cb__pop', form), cbNone = $('.cb__none', form);
  const opts = $$('.cb__o', form);
  const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
  const optText = (o) => $('.cb__t', o).textContent;
  let active = -1;
  const visibleOpts = () => opts.filter((o) => !o.hidden);
  function cbOpen(on) {
    cbPop.hidden = !on; cbIn.setAttribute('aria-expanded', String(on));
    if (!on) { cbIn.removeAttribute('aria-activedescendant'); active = -1; }
  }
  function cbFilter(q) {
    const f = fold(q.trim());
    opts.forEach((o) => { o.hidden = f !== '' && !fold(o.textContent).includes(f); });
    $$('.cb__gwrap', form).forEach((g) => (g.hidden = !$$('.cb__o', g).some((o) => !o.hidden)));
    const none = !visibleOpts().length;
    cbNone.hidden = !none; cbNone.textContent = none ? S('noMatch') : '';
    setActive(f && !none ? 0 : -1);
  }
  function setActive(i) {
    const v = visibleOpts();
    v.forEach((o) => o.classList.remove('is-active'));
    active = Math.max(-1, Math.min(v.length - 1, i));
    if (active < 0) { cbIn.removeAttribute('aria-activedescendant'); return; }
    v[active].classList.add('is-active');
    cbIn.setAttribute('aria-activedescendant', v[active].id);
    v[active].scrollIntoView({ block: 'nearest' });
  }
  function setWhere(v) {
    const o = opts.find((x) => x.dataset.v === v) || opts[0];
    where.value = o.dataset.v;
    opts.forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    cbIn.value = o.dataset.v ? optText(o) : '';
  }
  const whereLabel = () => { const o = opts.find((x) => x.dataset.v === where.value); return o && o.dataset.v ? optText(o) : S('anywhere'); };
  cbIn.addEventListener('focus', () => { cbFilter(''); cbOpen(true); cbIn.select(); });
  cbIn.addEventListener('click', () => { if (cbPop.hidden) { cbFilter(''); cbOpen(true); } });
  cbIn.addEventListener('input', () => { cbOpen(true); cbFilter(cbIn.value); });
  cbIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (cbPop.hidden) { cbFilter(''); cbOpen(true); } setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter' && !cbPop.hidden && active >= 0) { e.preventDefault(); setWhere(visibleOpts()[active].dataset.v); cbOpen(false); }
    else if (e.key === 'Escape' && !cbPop.hidden) { e.preventDefault(); e.stopPropagation(); setWhere(where.value); cbOpen(false); }
  });
  opts.forEach((o) => {
    o.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the box
    o.addEventListener('click', () => { setWhere(o.dataset.v); cbOpen(false); });
  });
  cbIn.addEventListener('blur', () => setTimeout(() => {
    if (cbPop.hidden) return;
    // leaving with a typed name that matches exactly one place picks it; anything else goes back
    const v = visibleOpts();
    if (cbIn.value.trim() && v.length === 1) setWhere(v[0].dataset.v); else if (!cbIn.value.trim()) setWhere(''); else setWhere(where.value);
    cbOpen(false);
  }, 120));

  /* ---------- state: filters as the partner API names them ----------
     type    -> filterObjectType (VILLA) / filterUnitType (HOUSE, APARTMENT, ROOM)
     f       -> filterPool, filterAirCondition, filterParking, filterPets, filterHeating, filterInternet,
                filterWashingMachine, filterDishwasher, filterBabyCrib, filterBoatMooring, filterStoneHouses
     rooms   -> filterRoomNumbers,  beach -> filterBeachDistance (metres)
     where   -> filterRegionId / filterRivieraId / filterIslandId / filterDestinationId
     In the prototype the samples are filtered here; the live site sends these to the partner. */
  const F = { types: new Set(), f: new Set(), rooms: 0, beach: 0 };
  const PAGE = 24;
  let limit = PAGE;
  const chip = (k) => $(`[data-chip="${k}"]`, sec);
  const panel = $('#sr-panel'), side = $('.sr-side', sec), grid = $('.sr-grid', sec), strip = $('.sr-strip', sec);
  const sw = $('[data-switch]', sec), moreBtn = $('[data-more]', sec);
  const cards = $$('.sr-card', sec);
  const cardOf = (id) => cards.find((c) => c.dataset.id === id);
  const plural = new Intl.PluralRules(lang);
  const guestWord = (n) => ({ one: S('guest'), few: S('guestsFew') })[plural.select(n)] || S('guests');
  const fmtDate = (v) => new Date(v + 'T12:00:00').toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long' });
  let nights = 0, open = null;

  function areaMatch(c, v) {
    if (!v || v === 'country:HR') return true;
    const [k, id] = [v.slice(0, v.indexOf(':')), v];
    if (k === 'region') return c.dataset.region === id;
    if (k === 'riviera') return c.dataset.riviera === id;
    if (k === 'island') return c.dataset.island === id.slice(7);
    if (k === 'dest') return c.dataset.dest === id.slice(5);
    return true;
  }
  function fits(c, st) {
    const n = +guests.value || 1;
    if (!areaMatch(c, where.value) || +c.dataset.cap < n) return false;
    if (st.types.size && !st.types.has(c.dataset.type)) return false;
    const has = c.dataset.f.split(' ');
    for (const k of st.f) if (!has.includes(k)) return false;
    if (st.rooms && +c.dataset.rooms < st.rooms) return false;
    if (st.beach && +c.dataset.beach > st.beach) return false;
    return true;
  }
  const priceOf = (c) => {
    const total = +c.dataset.night * nights, d = +c.dataset.disc;
    return { total, old: d ? Math.round(total / (1 - d) / 10) * 10 : 0, from: +c.dataset.units > 1 };
  };
  const nightsText = () => (nights === 1 ? S('for1') : S('for').replace('{n}', nights));
  const pillLabel = (id) => { const c = cardOf(id); return nights ? money.format(priceOf(c).total) : c.dataset.cap; };

  function render(keepLimit) {
    if (!keepLimit) limit = PAGE;
    const ok = cards.filter((c) => fits(c, F));
    const loaded = ok.slice(0, limit);
    cards.forEach((c) => {
      const on = loaded.includes(c);
      c.hidden = !on;
      const sc = $(`[data-sc="${c.dataset.id}"]`, sec);
      sc.hidden = !on;
      if (!on) return;
      const p = priceOf(c);
      $('[data-po]', c).textContent = nights && p.old ? money.format(p.old) : '';
      $('[data-pn]', c).textContent = nights ? `${p.from ? S('from') + ' ' : ''}${money.format(p.total)}` : S('addDates');
      $('[data-pt]', c).textContent = nights ? `${p.from ? '' : S('total') + ' '}${nightsText()}` : '';
      $('[data-scp]', sc).textContent = nights ? `${p.from ? S('from') + ' ' : ''}${money.format(p.total)} ${nightsText()}` : S('addDates');
    });
    const fit = ok.length === 1 ? S('fit1') : S('fit').replace('{n}', ok.length);
    const showing = ok.length > loaded.length ? ` ${S('showing').replace('{a}', loaded.length).replace('{b}', ok.length)}` : '';
    $('[data-count]', sec).textContent = `${fit}${showing} ${S('sampleNote')}`;
    const rest = ok.length - loaded.length;
    moreBtn.hidden = rest <= 0;
    moreBtn.textContent = S('more').replace('{n}', Math.min(PAGE, rest));
    $('[data-empty]', sec).hidden = ok.length > 0;
    // the chips and the Filters button show what is on
    ['villa', 'house', 'apartment', 'room'].forEach((t) => chip(t).setAttribute('aria-pressed', String(F.types.has(t))));
    chip('pool').setAttribute('aria-pressed', String(F.f.has('pool')));
    const nOn = [...F.f].filter((k) => k !== 'pool').length + (F.rooms ? 1 : 0) + (F.beach ? 1 : 0);
    const badge = $('.sr-fbtn__n', sec); badge.hidden = !nOn; badge.textContent = nOn; badge.value = nOn;
    if (open && !loaded.includes(cardOf(open))) closeStay(false);
    MAP.set(loaded.map((c) => c.dataset.id), !keepLimit);
  }
  moreBtn.addEventListener('click', () => {
    const first = cards.filter((c) => !c.hidden).length;
    limit += PAGE; render(true);
    const next = cards.filter((c) => !c.hidden)[first];
    if (next) $('.sr-card__btn', next).focus();
  });
  function summary() {
    const n = +guests.value || 1;
    const d = dIn.value && dOut.value ? `${fmtDate(dIn.value)} ${S('to')} ${fmtDate(dOut.value)}` : S('anydates');
    $('[data-sum]', sec).textContent = `${whereLabel()}, ${d}, ${n} ${guestWord(n)}`;
  }
  function hi(id) {
    cards.forEach((c) => c.classList.toggle('is-on', c.dataset.id === id));
    $$('.sr-sc', sec).forEach((c) => c.classList.toggle('is-on', c.dataset.sc === id));
    MAP.highlight(id);
  }

  /* ---------- the map: clustered markers that split as you zoom (Change 21) ----------
     Close stays merge into one bubble with a count, the way Booking and Airbnb do it; zooming in splits
     them; single stays show their price for your dates. Clustering by Supercluster (open source, the
     library Mapbox maps use), run on our own drawn map, so no map account or key is needed. */
  const MAP = (() => {
    const box = $('[data-map]', sec), svg = $('.mp__svg', box), layer = $('.mp__marks', box), pop = $('.mp__pop', box);
    const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
    const P = Object.fromEntries(JSON.parse($('#sr-points').textContent).map((p) => [p.id, p]));
    // Supercluster measures distance in web-map (Mercator) pixels. Our map is a flat drawing, so we hand it
    // the drawing's own x/y as small coordinates near the equator, where Mercator is flat too: then its
    // "pixels at zoom z" are exactly our screen pixels at scale sOf(z), and bubbles never overlap.
    const K = 360 / (256 * 183.17);
    const toLon = (x) => x * K, toLat = (y) => -y * K, fromLon = (lng) => lng / K, fromLat = (lat) => -lat / K;
    const zOf = (s) => Math.log2(183.17 * s), sOf = (z) => 2 ** z / 183.17; // map scale <-> clustering zoom level
    const ZMAX = 10;
    const SC = window.Supercluster && (window.Supercluster.default || window.Supercluster);
    let cw = 0, ch = 0, cx = W / 2, cy = H / 2, s = 0.5, ids = [], index = null, needFit = true, onId = null, anim = 0, touched = false;
    const els = new Map();
    const sMin = () => Math.min(cw / W, ch / H) * 0.85;
    const clampView = () => { s = Math.max(sMin(), Math.min(sOf(ZMAX), s)); cx = Math.max(0, Math.min(W, cx)); cy = Math.max(0, Math.min(H, cy)); };
    const vb = () => [cx - cw / 2 / s, cy - ch / 2 / s, cw / s, ch / s];

    function build() {
      if (SC) {
        index = new SC({ radius: 62, maxZoom: ZMAX });
        index.load(ids.map((id) => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates: [toLon(P[id].x), toLat(P[id].y)] } })));
      } else index = null; // library did not load: every stay is its own marker
    }
    function clusters() {
      const [x0, y0, w, h] = vb(), pad = 60 / s;
      if (!index) return ids.map((id) => ({ properties: { id }, geometry: { coordinates: [toLon(P[id].x), toLat(P[id].y)] } }));
      return index.getClusters([toLon(x0 - pad), toLat(y0 + h + pad), toLon(x0 + w + pad), toLat(y0 - pad)], Math.max(0, Math.min(ZMAX + 1, Math.floor(zOf(s)))));
    }
    function marker(f) {
      const p = f.properties;
      const key = p.cluster ? `c${p.cluster_id}` : `p${p.id}`;
      let el = els.get(key);
      if (!el) {
        el = document.createElement('button');
        el.type = 'button';
        if (p.cluster) {
          el.className = 'mp__c';
          el._ids = index.getLeaves(p.cluster_id, Infinity).map((l) => l.properties.id);
          el.textContent = p.point_count;
          el.style.setProperty('--d', `${Math.round(30 + 7 * Math.log2(p.point_count))}px`);
          el.setAttribute('aria-label', S('cluster').replace('{n}', p.point_count));
          el.addEventListener('click', (e) => { e.stopPropagation(); clusterClick(p.cluster_id, f.geometry.coordinates, el); });
        } else {
          el.className = 'mp__p';
          el._ids = [p.id];
          el.addEventListener('click', (e) => { e.stopPropagation(); api.onPick(p.id); });
        }
        el._new = true;
        els.set(key, el);
      }
      if (!p.cluster) {
        const label = pillLabel(p.id);
        el.innerHTML = nights ? label : `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="2.6" fill="currentColor"/><path d="M3 14c.4-3 2.4-4.6 5-4.6S12.6 11 13 14" fill="currentColor"/></svg>${label}`;
        el.setAttribute('aria-label', `${$('.sr-card__name', cardOf(p.id)).textContent}, ${nights ? label : S('sleeps').replace('{n}', label)}`);
      }
      return [key, el];
    }
    function draw() {
      if (!cw) return;
      const v = vb();
      svg.setAttribute('viewBox', v.join(' '));
      const keep = new Set();
      for (const f of clusters()) {
        const [key, el] = marker(f);
        keep.add(key);
        const [lon, lat] = f.geometry.coordinates;
        el.style.transform = `translate(${((fromLon(lon) - v[0]) * s).toFixed(1)}px, ${((fromLat(lat) - v[1]) * s).toFixed(1)}px) translate(-50%, -50%)`;
        el.classList.toggle('is-on', !!onId && el._ids.includes(onId));
        if (el._new) { layer.appendChild(el); el._new = false; }
      }
      for (const [key, el] of els) if (!keep.has(key)) { if (document.activeElement === el) box.focus({ preventScroll: true }); el.remove(); els.delete(key); }
    }
    function view(ncx, ncy, ns, animate) {
      cancelAnimationFrame(anim);
      const from = [cx, cy, Math.log(s)], to = [ncx, ncy, Math.log(ns)];
      const done = () => { cx = ncx; cy = ncy; s = ns; clampView(); draw(); };
      if (!animate || reduce) { done(); return; }
      const t0 = performance.now(), dur = 340;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
        cx = from[0] + (to[0] - from[0]) * e; cy = from[1] + (to[1] - from[1]) * e; s = Math.exp(from[2] + (to[2] - from[2]) * e);
        draw();
        if (k < 1) anim = requestAnimationFrame(step); else done();
      };
      anim = requestAnimationFrame(step);
    }
    function zoomAt(px, py, f, animate) {
      touched = true;
      const ns = Math.max(sMin(), Math.min(sOf(ZMAX), s * f));
      const wx = cx - cw / 2 / s + px / s, wy = cy - ch / 2 / s + py / s;
      view(wx - (px - cw / 2) / ns, wy - (py - ch / 2) / ns, ns, animate);
    }
    function fit(animate) {
      if (!cw) { needFit = true; return; }
      needFit = false; touched = false;
      if (!ids.length) { view(W / 2, H / 2, sMin(), animate); return; }
      const xs = ids.map((id) => P[id].x), ys = ids.map((id) => P[id].y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const pad = 56;
      const ns = Math.max(sMin(), Math.min(sOf(9.5), (cw - 2 * pad) / Math.max(1, x1 - x0), (ch - 2 * pad) / Math.max(1, y1 - y0)));
      view((x0 + x1) / 2, (y0 + y1) / 2, ns, animate);
    }
    function closePop() { pop.hidden = true; }
    function clusterClick(cid, [lon, lat], el) {
      const ez = index.getClusterExpansionZoom(cid);
      if (ez <= ZMAX) { closePop(); touched = true; view(fromLon(lon), fromLat(lat), sOf(ez + 0.15), true); return; }
      // too close to split on this map: list them instead
      const leaves = index.getLeaves(cid, Infinity).map((l) => l.properties.id);
      $('.mp__pop-h', pop).textContent = S('cluster').replace('{n}', leaves.length);
      $('.mp__pop-list', pop).innerHTML = '';
      leaves.forEach((id) => {
        const c = cardOf(id), li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'mp__pop-b';
        b.innerHTML = `<span class="mp__pop-n" translate="no"></span><span class="mp__pop-p"></span>`;
        $('.mp__pop-n', b).textContent = $('.sr-card__name', c).textContent;
        $('.mp__pop-p', b).textContent = nights ? money.format(priceOf(c).total) : S('sleeps').replace('{n}', c.dataset.cap);
        b.addEventListener('click', () => { closePop(); api.onPick(id); });
        b.addEventListener('mouseenter', () => hi(id));
        li.appendChild(b); $('.mp__pop-list', pop).appendChild(li);
      });
      const r = el.getBoundingClientRect(), br = box.getBoundingClientRect();
      pop.style.left = `${Math.min(cw - 250, Math.max(10, r.left - br.left - 110))}px`;
      pop.style.top = `${Math.min(ch - 40, r.bottom - br.top + 8)}px`;
      pop.hidden = false;
      $('.mp__pop-b', pop).focus();
    }
    function size() {
      const r = box.getBoundingClientRect();
      const was = cw;
      cw = r.width; ch = r.height;
      if (!cw) return;
      // until someone moves the map, a new size re-fits the results; after that, their view is kept
      if (needFit || !was || !touched) fit(false); else { clampView(); draw(); }
    }
    // pan with a finger or the mouse, pinch to zoom, wheel to zoom where the pointer is
    const ptrs = new Map();
    let moved = false, last = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.mp__ctl, .mp__pop') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = false; last = null;
      cancelAnimationFrame(anim);
    });
    window.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const prev = ptrs.get(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const br = box.getBoundingClientRect();
      if (ptrs.size === 1) {
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        if (!moved && Math.hypot(dx, dy) < 2) return;
        if (!moved) { moved = true; box.classList.add('is-drag'); try { box.setPointerCapture(e.pointerId); } catch (_) {} closePop(); }
        touched = true; cx -= dx / s; cy -= dy / s; clampView(); draw();
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2 - br.left, my = (a.y + b.y) / 2 - br.top;
        if (last) { zoomAt(mx, my, d / last.d, false); cx -= (mx - last.mx) / s; cy -= (my - last.my) / s; clampView(); draw(); }
        last = { d, mx, my }; moved = true;
      }
    });
    const up = (e) => { ptrs.delete(e.pointerId); last = null; if (!ptrs.size) box.classList.remove('is-drag'); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    box.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; return; } if (!e.target.closest('.mp__pop')) closePop(); }, true);
    box.addEventListener('wheel', (e) => { e.preventDefault(); closePop(); const br = box.getBoundingClientRect(); zoomAt(e.clientX - br.left, e.clientY - br.top, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), false); }, { passive: false });
    box.addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; const br = box.getBoundingClientRect(); zoomAt(e.clientX - br.left, e.clientY - br.top, 2, true); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); closePop(); return; }
      if (e.target.closest('.mp__pop')) return;
      if (e.key === '+' || e.key === '=') zoomAt(cw / 2, ch / 2, 2, true);
      if (e.key === '-') zoomAt(cw / 2, ch / 2, 0.5, true);
    });
    $('[data-z="in"]', box).addEventListener('click', () => zoomAt(cw / 2, ch / 2, 2, true));
    $('[data-z="out"]', box).addEventListener('click', () => zoomAt(cw / 2, ch / 2, 0.5, true));
    $('[data-z="fit"]', box).addEventListener('click', () => fit(true));
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(box); else window.addEventListener('resize', size);
    const api = {
      onPick: () => {},
      set(list, refit) { ids = list; els.forEach((el) => el.remove()); els.clear(); build(); closePop(); if (refit || !touched) { needFit = true; size(); } if (cw) { if (needFit) fit(false); else draw(); } },
      highlight(id) { onId = id; els.forEach((el) => el.classList.toggle('is-on', !!id && el._ids.includes(id))); },
      // keep a stay on screen (phone strip): pan to it if it is outside the view
      reveal(id) {
        if (!cw || !P[id]) return;
        const [x0, y0, w, h] = vb(), p = P[id], m = 40 / s;
        if (p.x < x0 + m || p.x > x0 + w - m || p.y < y0 + m || p.y > y0 + h - m) { touched = true; view(p.x, p.y, s, true); }
      },
      refresh: size,
    };
    return api;
  })();

  /* ---------- gallery: native scroll-snap (swipe on phones), arrows, thumbnails, arrow keys ---------- */
  function gallery(g) {
    const track = $('.sg__track', g), slides = $$('.sg__slide', g), thumbs = $$('.sg__thumb', g);
    const idx = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const go = (i) => { const n = Math.max(0, Math.min(slides.length - 1, i)); track.scrollTo({ left: n * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' }); };
    const sync = () => { const i = idx(); $('[data-i]', g).textContent = i + 1; thumbs.forEach((t, k) => t.toggleAttribute('aria-current', k === i)); $('.sg__prev', g).disabled = i === 0; $('.sg__next', g).disabled = i === slides.length - 1; };
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    $('.sg__prev', g).addEventListener('click', () => go(idx() - 1));
    $('.sg__next', g).addEventListener('click', () => go(idx() + 1));
    thumbs.forEach((t) => t.addEventListener('click', () => go(+t.dataset.to)));
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(idx() + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx() - 1); } });
    g._reset = () => { track.scrollLeft = 0; sync(); };
    sync();
  }
  $$('[data-g]', sec).forEach(gallery);

  /* ---------- a stay: right column on desktop, full-screen sheet on phones ---------- */
  function openStay(id, card, fromHistory = false) {
    open = id;
    $$('.sr-facts', panel).forEach((f) => (f.hidden = f.dataset.for !== id));
    const f = $(`.sr-facts[data-for="${id}"]`, panel);
    const p = priceOf(card);
    $('[data-basis]', f).textContent = nights
      ? S(p.from ? 'basisFrom' : 'basis').replace('{t}', money.format(p.total)).replace('{n}', nights)
      : S('basisNoDates');
    $$('[data-unit-night]', f).forEach((li) => ($('[data-up]', li).textContent = nights ? money.format(+li.dataset.unitNight * nights) : ''));
    const name = $('.sr-p__name', f).textContent;
    const hold = $('[data-hold]', panel);
    hold.href = '/inquire?' + new URLSearchParams({ source: 'stay', brief: `${S('brief')}: ${name}, ${$('[data-sum]', sec).textContent}`, party: guests.value || '' });
    panel.hidden = false;
    side.classList.add('is-stay');
    hi(id);
    $$('.sr-card__btn', sec).forEach((b) => b.setAttribute('aria-expanded', String(b.closest('.sr-card') === card)));
    $('[data-g]', f)._reset();
    if (narrow()) {
      panel.setAttribute('aria-modal', 'true');
      panel.classList.add('is-sheet');
      document.body.appendChild(panel); // above the site's fixed menu: out of the results' stacking context
      document.documentElement.classList.add('sr-sheet-open');
      panel.scrollTop = 0;
      if (!fromHistory) history.pushState({ stays: 1, sheet: id }, '', location.href);
    } else {
      panel.setAttribute('aria-modal', 'false');
      side.scrollTop = 0;
    }
    $('.sr-p__name', f).focus({ preventScroll: true });
  }
  function closeStay(refocus = true) {
    const was = open; open = null;
    panel.hidden = true; hi(null);
    panel.classList.remove('is-sheet');
    if (panel.parentElement !== side) side.appendChild(panel);
    side.classList.remove('is-stay');
    document.documentElement.classList.remove('sr-sheet-open');
    $$('.sr-card__btn', sec).forEach((b) => b.setAttribute('aria-expanded', 'false'));
    MAP.refresh();
    if (refocus && was) {
      const target = grid.classList.contains('is-map') ? $(`[data-sc="${was}"]`, sec) : $(`.sr-card[data-id="${was}"] .sr-card__btn`, sec);
      if (target) target.focus({ preventScroll: grid.classList.contains('is-map') });
    }
  }
  const closeFromUI = () => { if (history.state && history.state.sheet) history.back(); else closeStay(); };

  /* ---------- phones: list or map, one floating switch; card strip under the map ---------- */
  function scrollStripTo(id) { const sc = $(`[data-sc="${id}"]`, sec); if (sc) strip.scrollTo({ left: sc.offsetLeft - (strip.clientWidth - sc.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); }
  function setMap(on) {
    grid.classList.toggle('is-map', on);
    sw.setAttribute('aria-pressed', String(on));
    $('[data-sw-map]', sw).hidden = on; $('[data-sw-list]', sw).hidden = !on;
    if (on) {
      const first = $$('.sr-sc', sec).find((x) => !x.hidden);
      if (first) { strip.scrollLeft = 0; hi(first.dataset.sc); }
      requestAnimationFrame(() => { const mw = $('.sr-mapwrap', sec); window.scrollTo({ top: mw.getBoundingClientRect().top + scrollY - 70, behavior: 'auto' }); MAP.refresh(); });
    } else hi(null);
  }
  sw.addEventListener('click', () => setMap(!grid.classList.contains('is-map')));
  const ck = $('aside.cookie');
  const lift = () => document.documentElement.style.setProperty('--ck-h', ck && !ck.hidden ? `${ck.getBoundingClientRect().height}px` : '0px');
  if (ck) { new MutationObserver(lift).observe(ck, { attributes: true, attributeFilter: ['hidden'] }); if ('ResizeObserver' in window) new ResizeObserver(lift).observe(ck); }
  lift();
  let stripT;
  strip.addEventListener('scroll', () => {
    clearTimeout(stripT);
    stripT = setTimeout(() => {
      const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2;
      let best = null, d = 1e9;
      $$('.sr-sc', sec).filter((x) => !x.hidden).forEach((x) => { const r = x.getBoundingClientRect(); const dd = Math.abs(r.left + r.width / 2 - mid); if (dd < d) { d = dd; best = x; } });
      if (best && !open) { hi(best.dataset.sc); MAP.reveal(best.dataset.sc); }
    }, 90);
  }, { passive: true });
  $$('.sr-sc', sec).forEach((x) => x.addEventListener('click', () => openStay(x.dataset.sc, cardOf(x.dataset.sc))));
  MAP.onPick = (id) => {
    const card = cardOf(id);
    if (!card || card.hidden) return;
    if (narrow()) { scrollStripTo(id); hi(id); } else openStay(id, card);
  };

  /* ---------- filters drawer: changes are a draft until "Show n stays" ---------- */
  const fd = $('#sr-filters');
  document.body.appendChild(fd); // fixed layer above the site's menu
  const fdOpenBtn = $('[data-fd-open]', sec), fdGo = $('[data-fd-go]', fd);
  let draft = null;
  const copy = (st) => ({ types: new Set(st.types), f: new Set(st.f), rooms: st.rooms, beach: st.beach });
  function fdSync() {
    $$('[data-f]', fd).forEach((b) => (b.checked = draft.f.has(b.dataset.f)));
    $$('input[name="fd-rooms"]', fd).forEach((r) => (r.checked = +r.value === draft.rooms));
    $$('input[name="fd-beach"]', fd).forEach((r) => (r.checked = +r.value === draft.beach));
    const n = cards.filter((c) => fits(c, draft)).length;
    fdGo.textContent = n === 0 ? S('show0') : n === 1 ? S('show1') : S('show').replace('{n}', n);
    fdGo.disabled = n === 0;
  }
  function fdOpen() {
    draft = copy(F); fdSync();
    fd.hidden = false; document.documentElement.classList.add('sr-sheet-open');
    fdOpenBtn.setAttribute('aria-expanded', 'true');
    $('input', fd).focus();
  }
  function fdClose(apply) {
    if (apply) { F.f = draft.f; F.rooms = draft.rooms; F.beach = draft.beach; render(); pushURL(true); }
    fd.hidden = true; document.documentElement.classList.remove('sr-sheet-open');
    fdOpenBtn.setAttribute('aria-expanded', 'false');
    fdOpenBtn.focus();
  }
  fdOpenBtn.setAttribute('aria-expanded', 'false');
  fdOpenBtn.addEventListener('click', fdOpen);
  $$('[data-f]', fd).forEach((b) => b.addEventListener('change', () => { b.checked ? draft.f.add(b.dataset.f) : draft.f.delete(b.dataset.f); fdSync(); }));
  $$('input[name="fd-rooms"]', fd).forEach((r) => r.addEventListener('change', () => { draft.rooms = +r.value; fdSync(); }));
  $$('input[name="fd-beach"]', fd).forEach((r) => r.addEventListener('change', () => { draft.beach = +r.value; fdSync(); }));
  $('[data-fd-clear]', fd).addEventListener('click', () => { draft.f.clear(); draft.rooms = 0; draft.beach = 0; fdSync(); });
  fdGo.addEventListener('click', () => fdClose(true));
  $('[data-fd-close]', fd).addEventListener('click', () => fdClose(false));
  fd.addEventListener('click', (e) => { if (e.target === fd) fdClose(false); });
  fd.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fdClose(false); return; }
    if (e.key !== 'Tab') return;
    const f = $$('button, input', fd).filter((x) => !x.disabled && x.offsetParent !== null);
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });

  /* ---------- results view and the address ---------- */
  function enterResults() {
    nights = dIn.value && dOut.value ? Math.max(1, Math.round((new Date(dOut.value) - new Date(dIn.value)) / 864e5)) : 0;
    main.classList.add('is-results');
    sec.hidden = false;
    opener.textContent = S('edit');
    setOpen(false);
    summary(); closeStay(false); setMap(false); render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    $('[data-sum]', sec).focus({ preventScroll: true });
  }
  function leaveResults() {
    main.classList.remove('is-results');
    sec.hidden = true; closeStay(false); setMap(false);
    opener.textContent = S('check');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  const params = () => {
    const p = new URLSearchParams();
    if (where.value) p.set('where', where.value);
    if (dIn.value) p.set('in', dIn.value);
    if (dOut.value) p.set('out', dOut.value);
    p.set('guests', guests.value || '1');
    if (F.types.size) p.set('type', [...F.types].join(','));
    if (F.f.size) p.set('f', [...F.f].join(','));
    if (F.rooms) p.set('rooms', F.rooms);
    if (F.beach) p.set('beach', F.beach);
    return p;
  };
  // filter changes replace the entry (Back leaves the search, it does not undo each tick)
  const pushURL = (replace) => history[replace ? 'replaceState' : 'pushState']({ stays: 1 }, '', `${location.pathname}?${params()}`);
  function fromURL() {
    const p = new URLSearchParams(location.search);
    if (!p.has('guests')) return false;
    setWhere(p.get('where') || '');
    dIn.value = p.get('in') || ''; dOut.value = p.get('out') || ''; guests.value = p.get('guests') || '2';
    const known = new Set($$('[data-f]', fd).map((b) => b.dataset.f));
    F.types = new Set((p.get('type') || '').split(',').filter((t) => ['villa', 'house', 'apartment', 'room'].includes(t)));
    F.f = new Set((p.get('f') || '').split(',').filter((k) => known.has(k)));
    F.rooms = [0, 2, 3, 4, 5].includes(+p.get('rooms')) ? +p.get('rooms') : 0;
    F.beach = [0, 100, 300, 1000].includes(+p.get('beach')) ? +p.get('beach') : 0;
    return true;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    cbOpen(false);
    pushURL(false);
    enterResults();
  });
  window.addEventListener('popstate', (e) => {
    if (!fd.hidden) { fd.hidden = true; document.documentElement.classList.remove('sr-sheet-open'); }
    if (open && narrow()) { closeStay(); return; }
    if (e.state && e.state.sheet) { const c = cardOf(e.state.sheet); if (c && !sec.hidden) { openStay(e.state.sheet, c, true); return; } }
    fromURL() ? enterResults() : leaveResults();
  });
  $('[data-backpage]', sec).addEventListener('click', () => { history.pushState({}, '', location.pathname); leaveResults(); });
  $$('.sr-chip', sec).forEach((c) => c.addEventListener('click', () => {
    const k = c.dataset.chip;
    if (k === 'pool') { F.f.has('pool') ? F.f.delete('pool') : F.f.add('pool'); } else { F.types.has(k) ? F.types.delete(k) : F.types.add(k); }
    render(); pushURL(true);
  }));
  cards.forEach((c) => {
    c.addEventListener('mouseenter', () => { if (!open) hi(c.dataset.id); });
    c.addEventListener('mouseleave', () => { if (!open) hi(null); });
    $('.sr-card__btn', c).addEventListener('focus', () => { if (!open) hi(c.dataset.id); });
    $('.sr-card__btn', c).addEventListener('click', () => (open === c.dataset.id ? closeFromUI() : openStay(c.dataset.id, c)));
  });
  $('[data-back]', sec).addEventListener('click', closeFromUI);
  $('[data-close]', sec).addEventListener('click', closeFromUI);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && fd.hidden) closeFromUI(); });
  $$('[data-to-bar]').forEach((b) => b.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (narrow()) setOpen(true);
    setTimeout(() => cbIn.focus({ preventScroll: true }), reduce ? 0 : 450);
  }));
  if (fromURL()) enterResults(); else setWhere('');
})();
