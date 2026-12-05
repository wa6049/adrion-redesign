/* Change 20c: accommodation page, two states.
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
  opener.addEventListener('click', () => { setOpen(!form.classList.contains('is-open')); if (form.classList.contains('is-open')) where.focus(); });
  const today = new Date().toISOString().slice(0, 10);
  dIn.min = today; dOut.min = today;
  const checkDates = () => dOut.setCustomValidity(dIn.value && dOut.value && dOut.value <= dIn.value ? S('outAfter') : '');
  dIn.addEventListener('input', () => { if (dIn.value) dOut.min = dIn.value; checkDates(); });
  dOut.addEventListener('input', checkDates);

  /* ---------- results view ---------- */
  const chip = (k) => $(`[data-chip="${k}"]`, sec);
  const panel = $('#sr-panel'), side = $('.sr-side', sec), grid = $('.sr-grid', sec), strip = $('.sr-strip', sec);
  const sw = $('[data-switch]', sec);
  const plural = new Intl.PluralRules(lang);
  const guestWord = (n) => ({ one: S('guest'), few: S('guestsFew') })[plural.select(n)] || S('guests');
  const fmtDate = (v) => new Date(v + 'T12:00:00').toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long' });
  let nights = 0, open = null;

  function areaMatch(card) {
    const v = where.value;
    if (!v || v === 'country:HR') return !card.dataset.area.startsWith('region:ME');
    if (v.startsWith('region:')) return card.dataset.region === v;
    return card.dataset.area === v;
  }
  function render() {
    const n = +guests.value || 1;
    const on = (k) => chip(k).getAttribute('aria-pressed') === 'true';
    let shown = 0;
    $$('.sr-card', sec).forEach((c) => {
      const t = c.dataset.type;
      const ok = areaMatch(c) && +c.dataset.cap >= n
        && (!on('vh') || t === 'villa' || t === 'house')
        && ['pool', 'ac', 'parking', 'pets'].every((k) => !on(k) || c.dataset[k] === '1');
      c.hidden = !ok;
      $(`[data-pin="${c.dataset.id}"]`, sec).classList.toggle('is-off', !ok);
      if (ok) shown++;
      const night = +c.dataset.night;
      $('[data-pn]', c).textContent = nights ? `${money.format(night)} ${S('night')}` : S('addDates');
      $('[data-pt]', c).textContent = nights ? `${money.format(night * nights)} ${S('for').replace('{n}', nights)}` : '';
      const sc = $(`[data-sc="${c.dataset.id}"]`, sec);
      sc.hidden = !ok;
      $('[data-scp]', sc).textContent = nights ? `${money.format(night)} ${S('night')}` : S('addDates');
    });
    $('[data-count]', sec).textContent = `${shown === 1 ? S('fit1') : S('fit').replace('{n}', shown)} ${S('sampleNote')}`;
    $('[data-empty]', sec).hidden = shown > 0;
    if (open && $(`.sr-card[data-id="${open}"]`, sec).hidden) closeStay(false);
  }
  function summary() {
    const w = where.value ? where.options[where.selectedIndex].text : S('anywhere');
    const n = +guests.value || 1;
    const d = dIn.value && dOut.value ? `${fmtDate(dIn.value)} ${S('to')} ${fmtDate(dOut.value)}` : S('anydates');
    $('[data-sum]', sec).textContent = `${w}, ${d}, ${n} ${guestWord(n)}`;
  }
  function hi(id) {
    $$('.sr-pin', sec).forEach((p) => p.classList.toggle('is-on', p.dataset.pin === id));
    $$('.sr-card', sec).forEach((c) => c.classList.toggle('is-on', c.dataset.id === id));
    $$('.sr-sc', sec).forEach((c) => c.classList.toggle('is-on', c.dataset.sc === id));
  }
  /* ---- gallery: native scroll-snap (swipe on phones), arrows, thumbnails, arrow keys ---- */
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

  /* ---- a stay: right column on desktop, full-screen sheet on phones ---- */
  function openStay(id, card, fromHistory = false) {
    open = id;
    $$('.sr-facts', panel).forEach((f) => (f.hidden = f.dataset.for !== id));
    const night = +card.dataset.night;
    const f = $(`.sr-facts[data-for="${id}"]`, panel);
    $('[data-basis]', f).textContent = nights
      ? S('basis').replace('{p}', money.format(night)).replace('{t}', money.format(night * nights)).replace('{n}', nights)
      : S('basisNoDates');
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
    if (refocus && was) {
      const target = grid.classList.contains('is-map') ? $(`[data-sc="${was}"]`, sec) : $(`.sr-card[data-id="${was}"] .sr-card__btn`, sec);
      if (target) target.focus({ preventScroll: grid.classList.contains('is-map') });
    }
  }
  // close from the sheet's button: go back in history if the sheet added an entry, so Back stays honest
  const closeFromUI = () => { if (history.state && history.state.sheet) history.back(); else closeStay(); };

  /* ---- phones: list or map, one floating switch; card strip under the map ---- */
  function setMap(on) {
    grid.classList.toggle('is-map', on);
    sw.setAttribute('aria-pressed', String(on));
    $('[data-sw-map]', sw).hidden = on; $('[data-sw-list]', sw).hidden = !on;
    if (on) { const first = $$('.sr-sc', sec).find((x) => !x.hidden); if (first) { strip.scrollLeft = 0; hi(first.dataset.sc); } requestAnimationFrame(() => { const mw = $('.sr-mapwrap', sec); window.scrollTo({ top: mw.getBoundingClientRect().top + scrollY - 70, behavior: 'auto' }); }); }
    else hi(null);
  }
  sw.addEventListener('click', () => setMap(!grid.classList.contains('is-map')));
  // while the cookie banner is open, lift the switch above it so it can still be tapped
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
      if (best && !open) hi(best.dataset.sc);
    }, 90);
  }, { passive: true });
  $$('.sr-sc', sec).forEach((x) => x.addEventListener('click', () => openStay(x.dataset.sc, $(`.sr-card[data-id="${x.dataset.sc}"]`, sec))));
  $$('.sr-pin', sec).forEach((pin) => pin.addEventListener('click', () => {
    const id = pin.dataset.pin, card = $(`.sr-card[data-id="${id}"]`, sec);
    if (card.hidden) return;
    if (narrow()) { const sc = $(`[data-sc="${id}"]`, sec); strip.scrollTo({ left: sc.offsetLeft - (strip.clientWidth - sc.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); hi(id); }
    else openStay(id, card);
  }));

  function enterResults() {
    nights = dIn.value && dOut.value ? Math.max(1, Math.round((new Date(dOut.value) - new Date(dIn.value)) / 864e5)) : 0;
    main.classList.add('is-results');
    sec.hidden = false;
    opener.textContent = S('edit');
    setOpen(false);
    summary(); render(); closeStay(false); setMap(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    $('[data-sum]', sec).focus({ preventScroll: true });
  }
  function leaveResults() {
    main.classList.remove('is-results');
    sec.hidden = true; closeStay(false); setMap(false);
    opener.textContent = S('check');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  const params = () => { const p = new URLSearchParams(); if (where.value) p.set('where', where.value); if (dIn.value) p.set('in', dIn.value); if (dOut.value) p.set('out', dOut.value); p.set('guests', guests.value || '1'); return p; };
  function fromURL() {
    const p = new URLSearchParams(location.search);
    if (!p.has('guests')) return false;
    if (p.get('where') !== null && [...where.options].some((o) => o.value === p.get('where'))) where.value = p.get('where');
    dIn.value = p.get('in') || ''; dOut.value = p.get('out') || ''; guests.value = p.get('guests') || '2';
    return true;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    history.pushState({ stays: 1 }, '', `${location.pathname}?${params()}`);
    enterResults();
  });
  window.addEventListener('popstate', (e) => {
    if (open && narrow()) { closeStay(); return; }                          // phone Back closes the stay sheet first
    if (e.state && e.state.sheet) { const c = $(`.sr-card[data-id="${e.state.sheet}"]`, sec); if (c && !sec.hidden) { openStay(e.state.sheet, c, true); return; } }
    fromURL() ? enterResults() : leaveResults();
  });
  $('[data-backpage]', sec).addEventListener('click', () => { history.pushState({}, '', location.pathname); leaveResults(); });
  $$('.sr-chip', sec).forEach((c) => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); render(); }));
  $$('.sr-card', sec).forEach((c) => {
    c.addEventListener('mouseenter', () => { if (!open) hi(c.dataset.id); });
    c.addEventListener('mouseleave', () => { if (!open) hi(null); });
    $('.sr-card__btn', c).addEventListener('focus', () => { if (!open) hi(c.dataset.id); });
    $('.sr-card__btn', c).addEventListener('click', () => (open === c.dataset.id ? closeFromUI() : openStay(c.dataset.id, c)));
  });
  $('[data-back]', sec).addEventListener('click', closeFromUI);
  $('[data-close]', sec).addEventListener('click', closeFromUI);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) closeFromUI(); });
  // closing call: back to the bar
  $$('[data-to-bar]').forEach((b) => b.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (narrow()) setOpen(true);
    setTimeout(() => where.focus({ preventScroll: true }), reduce ? 0 : 450);
  }));
  if (fromURL()) enterResults();
})();
