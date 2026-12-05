/* Change 20: accommodation page. Two keys that turn over, and the redesigned stay search
   (samples in the prototype). Built by build/stays.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const lang = document.documentElement.lang || 'en';
  const money = new Intl.NumberFormat(lang === 'en' ? 'en-IE' : lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- two keys ---------- */
  $$('.sk__fob').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
  const pair = $('.sk-pair');
  if (pair && !reduce && 'IntersectionObserver' in window) {
    // turn both tags once when they come into view, so the facts are discovered
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      $$('.sk__fob', pair).forEach((b, i) => setTimeout(() => { if (b.getAttribute('aria-pressed') === 'false') b.setAttribute('aria-pressed', 'true'); }, 700 + i * 260));
    }, { threshold: 0.6 });
    io.observe(pair);
  }

  /* ---------- stay search ---------- */
  const form = $('form[data-stays]');
  const sec = $('#stay-results');
  if (!form || !sec) return;
  const S = (k) => ($(`#sr-strings [data-k="${k}"]`) || {}).textContent || k;
  const where = $('#ac-where', form), type = $('#ac-type', form), guests = $('#ac-adults', form);
  const dIn = $('#ac-in', form), dOut = $('#ac-out', form);
  const poolBox = $$('fieldset input[type="checkbox"]', form)[0];
  const chip = (k) => $(`[data-chip="${k}"]`, sec);
  const panel = $('#sr-panel'), side = $('.sr-side', sec);
  let nights = 7, open = null;
  const slot = document.createElement('li'); slot.className = 'sr-slot';

  const fmtDate = (v) => new Date(v + 'T12:00:00').toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long' });
  const plural = new Intl.PluralRules(lang);
  const guestWord = (n) => ({ one: S('guest'), few: S('guestsFew') })[plural.select(n)] || S('guests');
  function areaMatch(card) {
    const v = where.value;
    if (!v || v === 'country:HR') return !card.dataset.area.startsWith('region:ME');
    if (v.startsWith('region:')) return card.dataset.region === v;
    return card.dataset.area === v;
  }
  function summary() {
    const w = where.value ? where.options[where.selectedIndex].text : S('anywhere');
    const n = +guests.value || 1;
    $('[data-sum]', sec).textContent = `${w}, ${fmtDate(dIn.value)} ${S('to')} ${fmtDate(dOut.value)}, ${n} ${guestWord(n)}`;
  }
  function render() {
    const n = +guests.value || 1;
    const vh = chip('vh').getAttribute('aria-pressed') === 'true';
    const pool = chip('pool').getAttribute('aria-pressed') === 'true';
    let shown = 0;
    $$('.sr-card', sec).forEach((c) => {
      const t = c.dataset.type;
      const ok = areaMatch(c) && +c.dataset.cap >= n
        && (!type.value || type.value === t)
        && (!vh || t === 'villa' || t === 'house')
        && (!pool || c.dataset.pool === '1');
      c.hidden = !ok;
      $(`[data-pin="${c.dataset.id}"]`, sec).classList.toggle('is-off', !ok);
      if (ok) shown++;
      const night = +c.dataset.night;
      $('[data-pn]', c).textContent = `${money.format(night)} ${S('night')}`;
      $('[data-pt]', c).textContent = `${money.format(night * nights)} ${S('for').replace('{n}', nights)}`;
    });
    $('[data-count]', sec).textContent = `${shown === 1 ? S('fit1') : S('fit').replace('{n}', shown)} ${S('sampleNote')}`;
    $('[data-empty]', sec).hidden = shown > 0;
    if (open && $(`.sr-card[data-id="${open}"]`, sec).hidden) close();
  }
  function hi(id) {
    $$('.sr-pin', sec).forEach((p) => p.classList.toggle('is-on', p.dataset.pin === id));
    $$('.sr-card', sec).forEach((c) => c.classList.toggle('is-on', c.dataset.id === id));
  }
  function openStay(id, card) {
    open = id;
    $$('.sr-facts', panel).forEach((f) => (f.hidden = f.dataset.for !== id));
    const night = +card.dataset.night;
    $(`.sr-facts[data-for="${id}"] [data-basis]`, panel).textContent = S('basis').replace('{p}', money.format(night)).replace('{t}', money.format(night * nights)).replace('{n}', nights);
    const name = $(`.sr-facts[data-for="${id}"] .sr-p__name`, panel).textContent;
    const brief = `${S('brief')}: ${name}, ${$('[data-sum]', sec).textContent}`;
    const hold = $('[data-hold]', panel);
    hold.href = hold.getAttribute('href').split('?')[0] + '?' + new URLSearchParams({ source: 'stay', brief, party: guests.value || '' });
    // phones: the panel opens right under the stay; wider screens: beside the map
    if (matchMedia('(max-width: 860px)').matches) { slot.appendChild(panel); card.after(slot); } else { side.appendChild(panel); slot.remove(); }
    panel.hidden = false;
    hi(id);
    $$('.sr-card__btn', sec).forEach((b) => b.setAttribute('aria-expanded', String(b.closest('.sr-card') === card)));
    $(`.sr-facts[data-for="${id}"] .sr-p__name`, panel).focus({ preventScroll: true });
  }
  function close() {
    const was = open; open = null;
    panel.hidden = true; hi(null); side.appendChild(panel); slot.remove();
    $$('.sr-card__btn', sec).forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (was) { const b = $(`.sr-card[data-id="${was}"] .sr-card__btn`, sec); if (b) b.focus(); }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const a = new Date(dIn.value), b = new Date(dOut.value);
    nights = Math.max(1, Math.round((b - a) / 864e5)) || 7;
    // a type or pool chosen in the form wins over the curated chips
    if (type.value === 'apartment' || type.value === 'room') chip('vh').setAttribute('aria-pressed', 'false');
    if (poolBox && poolBox.checked) chip('pool').setAttribute('aria-pressed', 'true');
    sec.hidden = false;
    summary(); render(); close();
    sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });
  // the native date check: departure after arrival
  dOut.addEventListener('input', () => dOut.setCustomValidity(dIn.value && dOut.value && dOut.value <= dIn.value ? 'Departure must be after arrival' : ''));
  dIn.addEventListener('input', () => { if (dIn.value) dOut.min = dIn.value; dOut.dispatchEvent(new Event('input')); });

  $$('.sr-chip', sec).forEach((c) => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); render(); }));
  $$('.sr-card', sec).forEach((c) => {
    c.addEventListener('mouseenter', () => { if (!open) hi(c.dataset.id); });
    c.addEventListener('mouseleave', () => { if (!open) hi(null); });
    $('.sr-card__btn', c).addEventListener('focus', () => { if (!open) hi(c.dataset.id); });
    $('.sr-card__btn', c).addEventListener('click', () => (open === c.dataset.id ? close() : openStay(c.dataset.id, c)));
  });
  $('[data-back]', sec).addEventListener('click', close);
  $('[data-change]', sec).addEventListener('click', () => { form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); where.focus({ preventScroll: true }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });
})();
